import json
import pathlib
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.publishing import (  # noqa: E402
    GitHubClient,
    _publisher_context,
    _host_verified_existing_coverage,
    _verified_occurrence,
    apply_publish_plan,
    build_publish_plan,
    deterministic_gate,
    discover_existing,
    validate_patch,
    validate_publish_plan,
    validate_source_workflow_run,
)
from serverlog_service.common import ServiceError, ValidationError  # noqa: E402
from serverlog_service.analysis import run_identity  # noqa: E402
from serverlog_service.reporting import render_issue  # noqa: E402


MANIFEST = {
    "tracking_issue": {
        "repo": "owner/upstream",
        "number": 65712,
        "html_url": "https://example.test/65712",
    },
    "build": {"id": 1},
    "compiler": {"sha": "a" * 40},
}
RUN_IDENTITY = run_identity(MANIFEST)


class TrustedFakeClient:
    def authenticated_identity(self, **_kwargs):
        return {"id": 100, "login": "serverlog-bot"}

    def repository_metadata(self):
        return {"id": 200, "full_name": getattr(self, "repo", "owner/upstream")}

    def issue(self, number):
        repo = getattr(self, "repo", "owner/upstream")
        return {
            "id": 1000 + number,
            "number": number,
            "url": f"https://example.test/issues/{number}",
            "repository_url": f"https://api.github.com/repos/{repo}",
            "author": {"id": 100, "login": "serverlog-bot"},
        }


class PublishingTests(unittest.TestCase):
    def test_publisher_identity_supports_user_and_installation_tokens(self):
        client = GitHubClient("owner/upstream")
        with mock.patch.object(
            client,
            "_run",
            return_value='{"id":100,"login":"octocat"}',
        ):
            self.assertEqual(
                client.authenticated_identity(),
                {"id": 100, "login": "octocat", "authentication": "user"},
            )

        responses = [
            ServiceError("Resource not accessible by integration"),
            '{"total_count":12}',
            '{"id":500,"login":"serverlog-publisher[bot]"}',
            '{"id":123,"app_slug":"serverlog-publisher"}',
        ]
        with mock.patch.object(client, "_run", side_effect=responses):
            self.assertEqual(
                client.authenticated_identity(
                    expected_login="serverlog-publisher[bot]",
                    expected_id=500,
                ),
                {
                    "id": 500,
                    "login": "serverlog-publisher[bot]",
                    "authentication": "installation",
                    "installation_repository_count": 12,
                    "installation_id": 123,
                    "installation_app_slug": "serverlog-publisher",
                },
            )

    def test_publisher_identity_rejects_malformed_or_mismatched_installation(self):
        client = GitHubClient("owner/upstream")
        with (
            mock.patch.object(
                client,
                "_run",
                side_effect=["not-json", ServiceError("not an installation token")],
            ),
            self.assertRaises(ValidationError),
        ):
            client.authenticated_identity()
        for malformed in (
            "github-actions",
            "github/actions[bot]",
            "-github-actions[bot]",
            "github-actions-[bot]",
        ):
            with (
                mock.patch.object(
                    client,
                    "_run",
                    side_effect=[ServiceError("installation token")],
                ),
                self.assertRaisesRegex(ValidationError, "trusted expected"),
            ):
                client.authenticated_identity(
                    expected_login=malformed,
                    expected_id=41898282,
                )

        for capability, bot, expected_id in (
            ('{"total_count":"12"}', None, 500),
            (
                '{"total_count":12}',
                '{"id":500,"login":"attacker[bot]"}',
                500,
            ),
            (
                '{"total_count":12}',
                '{"id":"500","login":"serverlog-publisher[bot]"}',
                500,
            ),
            (
                '{"total_count":12}',
                '{"id":500,"login":"serverlog-publisher[bot]"}',
                501,
            ),
        ):
            responses = [
                ServiceError("Resource not accessible by integration"),
                capability,
            ]
            if bot is not None:
                responses.append(bot)
            with (
                mock.patch.object(client, "_run", side_effect=responses),
                self.assertRaises(ValidationError),
            ):
                client.authenticated_identity(
                    expected_login="serverlog-publisher[bot]",
                    expected_id=expected_id,
                )
        with (
            mock.patch.object(
                client,
                "_run",
                side_effect=[ServiceError("installation token")],
            ),
            self.assertRaisesRegex(ValidationError, "trusted expected"),
        ):
            client.authenticated_identity()

    def test_installation_token_must_belong_to_expected_app(self):
        client = GitHubClient("owner/upstream")
        responses = [
            ServiceError("Resource not accessible by integration"),
            '{"total_count":12}',
            '{"id":41898282,"login":"github-actions[bot]"}',
            '{"id":123,"app_slug":"another-app","account":{"login":"owner"}}',
        ]
        with (
            mock.patch.object(client, "_run", side_effect=responses) as run,
            self.assertRaisesRegex(ValidationError, "installation identity"),
        ):
            client.authenticated_identity(
                expected_login="github-actions[bot]",
                expected_id=41898282,
            )
        self.assertEqual(run.call_count, 4)

    def test_wrong_app_installation_fails_before_publication_writes(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "issue.md").write_text("<!-- serverlog-bug: sl-one -->\nbody\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "plan",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [{
                    "id": "create-issue:sl-one",
                    "kind": "create-issue",
                    "bug_id": "sl-one",
                    "title": "one",
                    "body_file": "issue.md",
                }],
            }

            class WrongAppClient:
                writes = 0

                def __init__(self, repo):
                    self.github = GitHubClient(repo)

                def authenticated_identity(self, **kwargs):
                    with mock.patch.object(
                        self.github,
                        "_run",
                        side_effect=[
                            ServiceError("Resource not accessible by integration"),
                            '{"total_count":12}',
                            '{"id":41898282,"login":"github-actions[bot]"}',
                            '{"id":123,"app_slug":"another-app"}',
                        ],
                    ):
                        return self.github.authenticated_identity(**kwargs)

                def repository_metadata(self):
                    raise AssertionError("repository lookup must follow App identity check")

                def list_candidate_issues(self, since):
                    type(self).writes += 1
                    return []

                def create_issue(self, *args):
                    type(self).writes += 1
                    raise AssertionError("write attempted")

            with (
                mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}),
                self.assertRaisesRegex(ValidationError, "installation identity"),
            ):
                apply_publish_plan(
                    plan,
                    config={
                        "publisher": {
                            "expected_publisher_login": "github-actions[bot]",
                            "expected_publisher_id": 41898282,
                        },
                    },
                    client_factory=WrongAppClient,
                )
            self.assertEqual(WrongAppClient.writes, 0)

    def test_unverified_publisher_identity_fails_before_remote_writes(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "issue.md").write_text("<!-- serverlog-bug: sl-one -->\nbody\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "plan",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [{
                    "id": "create-issue:sl-one",
                    "kind": "create-issue",
                    "bug_id": "sl-one",
                    "title": "one",
                    "body_file": "issue.md",
                }],
            }

            class RejectingClient:
                writes = 0

                def __init__(self, repo):
                    self.repo = repo

                def authenticated_identity(self, **_kwargs):
                    raise ValidationError("publisher identity mismatch")

                def repository_metadata(self):
                    raise AssertionError("repository lookup must follow identity verification")

                def list_candidate_issues(self, since):
                    type(self).writes += 1
                    return []

                def create_issue(self, *args):
                    type(self).writes += 1
                    raise AssertionError("write attempted")

            with (
                mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}),
                self.assertRaisesRegex(ValidationError, "identity mismatch"),
            ):
                apply_publish_plan(
                    plan,
                    config={"publisher": {}},
                    client_factory=RejectingClient,
                )
            self.assertEqual(RejectingClient.writes, 0)

    def test_publisher_context_preserves_verified_ids_across_token_rotation(self):
        class InstallationClient:
            def authenticated_identity(self, **kwargs):
                self.expected = kwargs
                return {
                    "id": 500,
                    "login": "serverlog-publisher[bot]",
                    "authentication": "installation",
                    "installation_repository_count": 12,
                    "installation_id": 123,
                    "installation_app_slug": "serverlog-publisher",
                }

            def repository_metadata(self):
                return {"id": 200, "full_name": "owner/upstream"}

        publisher = _publisher_context(
            InstallationClient(),
            "owner/upstream",
            {
                "trusted_publisher_ids": [100],
                "expected_publisher_login": "serverlog-publisher[bot]",
                "expected_publisher_id": 500,
            },
        )
        self.assertEqual(publisher["trusted_ids"], [100, 500])
        self.assertEqual(publisher["authentication"], "installation")
        self.assertEqual(
            publisher["installation_repository_count"],
            12,
        )

    def test_source_workflow_accepts_repository_dispatch_and_rejects_mismatch(self):
        run = {
            "repository": {"full_name": "owner/upstream"},
            "id": 123,
            "run_attempt": 2,
            "name": "Serverlog triage",
            "path": ".github/workflows/serverlog-triage.yml",
            "conclusion": "success",
            "event": "repository_dispatch",
            "head_branch": "main",
            "head_sha": "a" * 40,
        }
        validate_source_workflow_run(
            run,
            repository="owner/upstream",
            run_id=123,
            run_attempt=2,
            source_event="repository_dispatch",
            source_ref="main",
            source_head_sha="a" * 40,
            default_branch="main",
        )
        for changes in (
            {"source_event": "workflow_dispatch"},
            {"source_event": "issues"},
            {"source_ref": "feature"},
            {"source_head_sha": "b" * 40},
        ):
            arguments = {
                "repository": "owner/upstream",
                "run_id": 123,
                "run_attempt": 2,
                "source_event": "repository_dispatch",
                "source_ref": "main",
                "source_head_sha": "a" * 40,
                "default_branch": "main",
                **changes,
            }
            with self.assertRaises(ValidationError):
                validate_source_workflow_run(run, **arguments)

    def test_git_applied_diff_rejects_mixed_traditional_production_change(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp) / "repo"
            subprocess.run(["git", "init", "-q", str(repo)], check=True)
            subprocess.run(["git", "-C", str(repo), "config", "user.name", "Test"], check=True)
            subprocess.run(
                ["git", "-C", str(repo), "config", "user.email", "test@example.com"],
                check=True,
            )
            (repo / "README").write_text("safe\n")
            subprocess.run(["git", "-C", str(repo), "add", "README"], check=True)
            subprocess.run(["git", "-C", str(repo), "commit", "-qm", "init"], check=True)
            patch = """diff --git a/internal/example_test.go b/internal/example_test.go
new file mode 100644
--- /dev/null
+++ b/internal/example_test.go
@@ -0,0 +1 @@
+package internal
--- README
+++ README
@@ -1 +1 @@
-safe
+production change
"""
            bug = {
                "repos": [],
                "inventory_rows": [],
                "worker_result": {"test_patch": patch},
            }
            result = deterministic_gate(bug, MANIFEST, repo, repo)
            self.assertTrue(result["patch_applies"])
            self.assertFalse(result["patch_paths_valid"])
            self.assertIn("non-test path: README", result["generic_violations"])
            status = subprocess.run(
                ["git", "-C", str(repo), "status", "--porcelain"],
                check=True,
                capture_output=True,
                text=True,
            ).stdout
            self.assertEqual(status, "")

    def test_git_applied_diff_rejects_patch_that_cannot_apply(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp) / "repo"
            subprocess.run(["git", "init", "-q", str(repo)], check=True)
            subprocess.run(["git", "-C", str(repo), "config", "user.name", "Test"], check=True)
            subprocess.run(
                ["git", "-C", str(repo), "config", "user.email", "test@example.com"],
                check=True,
            )
            (repo / "README").write_text("safe\n")
            subprocess.run(["git", "-C", str(repo), "add", "README"], check=True)
            subprocess.run(["git", "-C", str(repo), "commit", "-qm", "init"], check=True)
            patch = """diff --git a/internal/missing_test.go b/internal/missing_test.go
--- a/internal/missing_test.go
+++ b/internal/missing_test.go
@@ -1 +1 @@
-missing
+changed
"""
            result = deterministic_gate(
                {
                    "repos": [],
                    "inventory_rows": [],
                    "worker_result": {"test_patch": patch},
                },
                MANIFEST,
                repo,
                repo,
            )
            self.assertFalse(result["patch_applies"])
            self.assertTrue(any("git apply failed" in item for item in result["generic_violations"]))

    def test_accepts_generic_test_only_patch(self):
        bug = {"repos": ["owner/repo"], "inventory_rows": []}
        patch = """diff --git a/tsc/internal/ls/example_test.go b/tsc/internal/ls/example_test.go
new file mode 100644
--- /dev/null
+++ b/tsc/internal/ls/example_test.go
@@ -0,0 +1 @@
+package ls
"""
        paths, violations = validate_patch(patch, bug, MANIFEST)
        self.assertEqual(paths, ["tsc/internal/ls/example_test.go"])
        self.assertEqual(violations, [])

    def test_does_not_scan_diff_metadata_for_issue_number(self):
        manifest = dict(MANIFEST)
        manifest["tracking_issue"] = dict(MANIFEST["tracking_issue"], number=1)
        bug = {"repos": ["owner/repo"], "inventory_rows": []}
        patch = """diff --git a/internal/example_test.go b/internal/example_test.go
new file mode 100644
--- /dev/null
+++ b/internal/example_test.go
@@ -0,0 +1 @@
+package internal
"""
        _, violations = validate_patch(patch, bug, manifest)
        self.assertEqual(violations, [])

    def test_rejects_production_and_provenance(self):
        bug = {"repos": ["owner/repo"], "inventory_rows": []}
        patch = """diff --git a/tsc/internal/ls/example.go b/tsc/internal/ls/example.go
--- a/tsc/internal/ls/example.go
+++ b/tsc/internal/ls/example.go
@@ -1 +1 @@
-old
+// owner/repo issue 65712 node_modules
"""
        _, violations = validate_patch(patch, bug, MANIFEST)
        self.assertIn("non-test path: tsc/internal/ls/example.go", violations)
        self.assertTrue(any("provenance term" in item for item in violations))

    def test_rejects_symlink_and_binary_patch(self):
        bug = {"repos": [], "inventory_rows": []}
        patch = """diff --git a/internal/example_test.go b/internal/example_test.go
new file mode 120000
GIT binary patch
--- /dev/null
+++ b/internal/example_test.go
"""
        _, violations = validate_patch(patch, bug, MANIFEST)
        self.assertTrue(any("120000" in item for item in violations))
        self.assertTrue(any("binary" in item.lower() for item in violations))

    def test_rejects_production_deletion_without_deleted_file_mode(self):
        bug = {"repos": [], "inventory_rows": []}
        patch = """diff --git a/tsc/internal/checker/checker.go b/tsc/internal/checker/checker.go
--- a/tsc/internal/checker/checker.go
+++ /dev/null
@@ -1 +0,0 @@
-package checker
"""
        paths, violations = validate_patch(patch, bug, MANIFEST)
        self.assertIn("tsc/internal/checker/checker.go", paths)
        self.assertTrue(any("deletion" in item for item in violations))
        self.assertIn("non-test path: tsc/internal/checker/checker.go", violations)

    def test_comment_parser_accepts_paginated_json_lines(self):
        client = GitHubClient("owner/repo")
        with mock.patch.object(
            client,
            "_run",
            return_value='{"id":1,"body":"a"}\n{"id":2,"body":"b"}\n',
        ):
            self.assertEqual([item["id"] for item in client.issue_comments(1)], [1, 2])

    def test_publish_plan_uses_per_build_occurrence_marker(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            state = {
                "manifest": MANIFEST,
                "bugs": [{
                    "bug_id": "sl-test",
                    "status": "known-open",
                    "repos": ["owner/repo"],
                    "comment_links": ["https://example.test/comment"],
                    "existing_issue": {
                        "number": 7,
                        "url": "https://example.test/issues/7",
                    },
                    "verifier_result": {
                        "status": "verified",
                        "verification_mode": "known-open-occurrence",
                        "run_base_verified": True,
                        "current_verified": True,
                        "failure_signature_matches": True,
                        "cleanup": True,
                        "host_verification": {
                            "authority": "host",
                            "verification_mode": "known-open-occurrence",
                            "patch_sha256": "a" * 64,
                            "signature_matches": True,
                            "cleanup": True,
                            "run_base": {"verified": True},
                        },
                    },
                }],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            action = plan["actions"][0]
            self.assertIn("build-1", action["marker"])
            self.assertIn(
                action["marker"],
                (run_dir / action["body_file"]).read_text(),
            )

    def test_known_open_gate_uses_host_replay_without_patch_claims(self):
        verifier = {
            "status": "verified",
            "verification_mode": "known-open-occurrence",
            "run_base_verified": True,
            "failure_signature_matches": True,
            "cleanup": True,
            "host_verification": {
                "authority": "host",
                "verification_mode": "known-open-occurrence",
                "run_base": {"verified": True},
                "signature_matches": True,
                "cleanup": True,
            },
        }
        self.assertTrue(_verified_occurrence(verifier))
        verifier["host_verification"]["signature_matches"] = False
        self.assertFalse(_verified_occurrence(verifier))

    def test_blocked_verifier_cannot_create_or_update_actions(self):
        for existing_issue in (None, {"number": 7, "url": "https://example.test/issues/7"}):
            with self.subTest(existing_issue=existing_issue), tempfile.TemporaryDirectory() as temp:
                run_dir = pathlib.Path(temp)
                (run_dir / "summary.md").write_text("summary\n")
                (run_dir / "bugs.json").write_text("[]\n")
                bug_dir = run_dir / "bugs/sl-blocked"
                bug_dir.mkdir(parents=True)
                (bug_dir / "test.patch").write_text("patch\n")
                state = {
                    "manifest": MANIFEST,
                    "bugs": [{
                        "bug_id": "sl-blocked",
                        "status": "known-open" if existing_issue else "live-repro",
                        "existing_issue": existing_issue,
                        "worker_result": {
                            "root_cause": "Synthetic issue.",
                            "minimal_trigger": "const x = 1;",
                            "test_path": "tsc/testdata/tests/cases/compiler/issue.ts",
                            "current_result": {
                                "signature": "panic",
                                "command": "go test",
                                "revision": "a" * 40,
                            },
                        },
                        "verifier_result": {
                            "status": "verified",
                            "patch_applies": True,
                            "patch_paths_valid": False,
                            "generic_test": True,
                            "run_base_verified": True,
                            "current_verified": True,
                            "failure_signature_matches": True,
                            "cleanup": True,
                        },
                    }],
                }
                plan = build_publish_plan(state, run_dir, repo="owner/upstream")
                self.assertFalse(any(
                    action["kind"] in {"create-issue", "update-existing"}
                    for action in plan["actions"]
                ))

    def test_downstream_validation_rejects_actions_after_verifier_is_blocked(self):
        for existing_issue in (None, {"number": 7, "url": "https://example.test/issues/7"}):
            with self.subTest(existing_issue=existing_issue), tempfile.TemporaryDirectory() as temp:
                run_dir = pathlib.Path(temp)
                (run_dir / "summary.md").write_text("summary\n")
                (run_dir / "bugs.json").write_text("[]\n")
                bug_dir = run_dir / "bugs/sl-validated"
                bug_dir.mkdir(parents=True)
                (bug_dir / "test.patch").write_text("patch\n")
                verifier = {
                    "status": "verified",
                    "patch_applies": True,
                    "patch_paths_valid": True,
                    "generic_test": True,
                    "verification_mode": (
                        "known-open-occurrence" if existing_issue else "patch"
                    ),
                    "run_base_verified": True,
                    "current_verified": True,
                    "failure_signature_matches": True,
                    "cleanup": True,
                    "host_verification": {
                        "authority": "host",
                        "verification_mode": (
                            "known-open-occurrence" if existing_issue else "patch"
                        ),
                        "patch_sha256": "a" * 64,
                        "signature_matches": True,
                        "cleanup": True,
                        "run_base": {"verified": True},
                        "current": {"verified": True},
                    },
                }
                state = {
                    "config": {"upstream_repo": "owner/upstream"},
                    "manifest": MANIFEST,
                    "bugs": [{
                        "bug_id": "sl-validated",
                        "status": "known-open" if existing_issue else "live-repro",
                        "existing_issue": existing_issue,
                        "worker_result": {
                            "root_cause": "Synthetic issue.",
                            "minimal_trigger": "const x = 1;",
                            "test_path": "tsc/testdata/tests/cases/compiler/issue.ts",
                            "current_result": {
                                "signature": "panic",
                                "command": "go test",
                                "revision": "a" * 40,
                            },
                        },
                        "verifier_result": verifier,
                    }],
                }
                plan = build_publish_plan(state, run_dir, repo="owner/upstream")
                self.assertTrue(any(
                    action["kind"] in {"create-issue", "update-existing"}
                    for action in plan["actions"]
                ))
                verifier["status"] = "failed"
                with self.assertRaisesRegex(ValidationError, "complete verified result"):
                    validate_publish_plan(
                        plan,
                        state,
                        run_dir,
                        confirm_repository="owner/upstream",
                        expected_plan_sha256=state["publish_plan_sha256"],
                        expected_bundle_sha256=state["publication_bundle_sha256"],
                    )

    def test_worker_existing_coverage_claim_does_not_suppress_issue(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            bug_dir = run_dir / "bugs/sl-coverage"
            bug_dir.mkdir(parents=True)
            (bug_dir / "test.patch").write_text("patch\n")
            state = {
                "manifest": MANIFEST,
                "bugs": [{
                    "bug_id": "sl-coverage",
                    "status": "live-repro",
                    "worker_result": {
                        "existing_coverage": True,
                        "root_cause": "Synthetic issue.",
                        "minimal_trigger": "const x = 1;",
                        "test_path": "tsc/testdata/tests/cases/compiler/issue.ts",
                        "current_result": {
                            "signature": "panic",
                            "command": "go test",
                            "revision": "a" * 40,
                        },
                    },
                    "verifier_result": {
                        "status": "verified",
                        "patch_applies": True,
                        "patch_paths_valid": True,
                        "generic_test": True,
                        "run_base_verified": True,
                        "current_verified": True,
                        "failure_signature_matches": True,
                        "cleanup": True,
                        "existing_coverage": True,
                        "patch_sha256": "a" * 64,
                        "host_verification": {
                            "authority": "host",
                            "patch_sha256": "a" * 64,
                            "signature_matches": True,
                            "run_base": {"verified": True},
                            "current": {"verified": True},
                        },
                    },
                }],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            self.assertIn("create-issue", {action["kind"] for action in plan["actions"]})
            state["bugs"][0]["verifier_result"]["host_verification"].update({
                "existing_coverage_verified": True,
                "existing_coverage": True,
            })
            self.assertTrue(_host_verified_existing_coverage(
                state["bugs"][0]["verifier_result"]
            ))
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            self.assertNotIn("create-issue", {action["kind"] for action in plan["actions"]})

    def test_issue_reproduction_details_come_only_from_authenticated_host_result(self):
        worker_revision = "b" * 40
        host_revision = "a" * 40
        bug = {
            "bug_id": "sl-host-details",
            "worker_result": {
                "root_cause": "Synthetic issue.",
                "minimal_trigger": "const x = 1;",
                "test_path": "tsc/testdata/tests/cases/compiler/issue.ts",
                "current_result": {
                    "command": "worker-command",
                    "revision": worker_revision,
                    "signature": "worker-signature",
                },
            },
            "verifier_result": {
                "status": "verified",
                "verification_mode": "patch",
                "current_verified": True,
                "failure_signature_matches": True,
                "cleanup": True,
                "host_verification": {
                    "authority": "host",
                    "patch_sha256": "c" * 64,
                    "current": {
                        "verified": True,
                        "signature_matches": True,
                        "command": ["go", "test", "./internal/lsp", "-run", "TestX"],
                        "revision": host_revision,
                        "failure_kind": "panic",
                        "normalized_frames": ["host-authenticated-frame"],
                    },
                },
            },
        }
        rendered = render_issue(bug, MANIFEST, "patch")
        self.assertIn("go test ./internal/lsp -run TestX", rendered)
        self.assertIn(host_revision, rendered)
        self.assertIn("host-authenticated-frame", rendered)
        self.assertNotIn("worker-command", rendered)
        self.assertNotIn(worker_revision, rendered)
        self.assertNotIn("worker-signature", rendered)

        bug["verifier_result"]["host_verification"]["authority"] = "worker"
        untrusted = render_issue(bug, MANIFEST, "patch")
        self.assertIn("Command: `not recorded`", untrusted)
        self.assertNotIn("worker-command", untrusted)

    def test_discover_existing_requires_open_issue_body_marker_and_rejects_prs(self):
        class SearchClient:
            def search_bug(self, bug_id):
                return [
                    {"number": 1, "state": "open", "isPullRequest": False},
                    {"number": 2, "state": "open", "isPullRequest": True},
                    {"number": 3, "state": "closed", "isPullRequest": False},
                    {"number": 4, "state": "open", "isPullRequest": False},
                ]

            def issue(self, number):
                return {
                    "number": number,
                    "state": "closed" if number == 3 else "open",
                    "isPullRequest": number == 2,
                    "body": (
                        "<!-- serverlog-bug: sl-exact -->"
                        if number == 4 else "marker appears only in a comment"
                    ),
                    "url": f"https://example.test/issues/{number}",
                }

        bugs = [{"bug_id": "sl-exact"}]
        discover_existing(bugs, SearchClient())
        self.assertEqual(bugs[0]["existing_issue"]["number"], 4)

    def test_closed_marked_issue_does_not_suppress_new_issue(self):
        class ClosedClient:
            def search_bug(self, bug_id):
                return [{"number": 5, "state": "closed", "isPullRequest": False}]

            def issue(self, number):
                return {
                    "number": number,
                    "state": "closed",
                    "isPullRequest": False,
                    "body": "<!-- serverlog-bug: sl-closed -->",
                }

        bug = {"bug_id": "sl-closed"}
        discover_existing([bug], ClosedClient())
        self.assertIsNone(bug["existing_issue"])
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            bug_dir = run_dir / "bugs/sl-closed"
            bug_dir.mkdir(parents=True)
            (bug_dir / "test.patch").write_text("patch\n")
            bug.update({
                "status": "regression",
                "worker_result": {
                    "root_cause": "Synthetic issue.",
                    "minimal_trigger": "const x = 1;",
                    "test_path": "tsc/testdata/tests/cases/compiler/issue.ts",
                    "current_result": {
                        "signature": "panic",
                        "command": "go test",
                        "revision": "a" * 40,
                    },
                },
                "verifier_result": {
                    "status": "verified",
                    "patch_applies": True,
                    "patch_paths_valid": True,
                    "generic_test": True,
                    "run_base_verified": True,
                    "current_verified": True,
                    "failure_signature_matches": True,
                    "cleanup": True,
                    "host_verification": {
                        "authority": "host",
                        "patch_sha256": "a" * 64,
                        "signature_matches": True,
                        "run_base": {"verified": True},
                        "current": {"verified": True},
                    },
                },
            })
            plan = build_publish_plan(
                {"manifest": MANIFEST, "bugs": [bug]},
                run_dir,
                repo="owner/upstream",
            )
            self.assertIn("create-issue", {action["kind"] for action in plan["actions"]})

    def test_oversized_issue_is_skipped_without_aborting_later_actions(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            issue_body = run_dir / "issue.md"
            summary = run_dir / "summary.md"
            issue_body.write_text("x" * 65_537)
            summary.write_text("summary\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "digest",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [
                    {
                        "id": "create-issue:sl-large",
                        "kind": "create-issue",
                        "bug_id": "sl-large",
                        "title": "large",
                        "body_file": "issue.md",
                    },
                    {
                        "id": "summary:owner/upstream#1:build-1",
                        "kind": "upsert-summary",
                        "tracking_repo": "owner/upstream",
                        "tracking_issue": 1,
                        "body_file": "summary.md",
                        "marker": "<!-- serverlog-run-summary: build-1 -->",
                    },
                ],
            }

            class ContinuationClient(TrustedFakeClient):
                issue_writes = 0
                summary_writes = 0
                comments = []

                def __init__(self, repo):
                    self.repo = repo

                def list_candidate_issues(self, since):
                    return []

                def create_issue(self, *args):
                    type(self).issue_writes += 1
                    raise AssertionError("oversized issue must not be sent")

                def issue_comments(self, number):
                    return list(type(self).comments)

                def comment(self, number, body_file):
                    type(self).summary_writes += 1
                    type(self).comments.append({
                        "id": 1,
                        "body": body_file.read_text(),
                        "author": {"id": 100, "login": "serverlog-bot"},
                    })

            with mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}):
                results = apply_publish_plan(
                    plan,
                    config={"publisher": {}},
                    client_factory=ContinuationClient,
                )
            self.assertEqual(ContinuationClient.issue_writes, 0)
            self.assertEqual(ContinuationClient.summary_writes, 1)
            self.assertEqual(
                results[0]["result"],
                "blocked-issue-body-too-large",
            )
            self.assertEqual(
                results[0]["status"],
                "blocked-issue-body-too-large",
            )
            self.assertEqual(results[1]["result"], "created")

    def test_build_plan_marks_oversized_issue_before_apply(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            bug_dir = run_dir / "bugs/sl-large"
            bug_dir.mkdir(parents=True)
            (bug_dir / "test.patch").write_text("patch\n")
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [{
                    "bug_id": "sl-large",
                    "status": "live-repro",
                    "worker_result": {
                        "root_cause": "Large issue.",
                        "minimal_trigger": "x" * 66_000,
                        "test_path": "tsc/testdata/tests/cases/compiler/issue.ts",
                        "current_result": {
                            "signature": "panic",
                            "command": "go test",
                            "revision": "a" * 40,
                        },
                    },
                    "verifier_result": {
                        "status": "verified",
                        "patch_applies": True,
                        "patch_paths_valid": True,
                        "generic_test": True,
                        "run_base_verified": True,
                        "current_verified": True,
                        "failure_signature_matches": True,
                        "cleanup": True,
                        "patch_sha256": "a" * 64,
                        "host_verification": {
                            "authority": "host",
                            "patch_sha256": "a" * 64,
                            "signature_matches": True,
                            "run_base": {"verified": True},
                            "current": {"verified": True},
                        },
                    },
                }],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            self.assertEqual(
                [action["kind"] for action in plan["actions"]],
                ["skip-oversized-issue", "upsert-summary"],
            )
            self.assertGreater(
                len((run_dir / plan["actions"][0]["body_file"]).read_text()),
                65_536,
            )
            bug = state["bugs"][0]
            self.assertEqual(
                bug["publication_status"],
                "blocked-issue-body-too-large",
            )
            self.assertIn("blocked-issue-body-too-large", (run_dir / "summary.md").read_text())
            self.assertEqual(
                json.loads((run_dir / "bugs.json").read_text())[0]["publication_status"],
                "blocked-issue-body-too-large",
            )
            validate_publish_plan(
                plan,
                state,
                run_dir,
                confirm_repository="owner/upstream",
                expected_plan_sha256=state["publish_plan_sha256"],
                expected_bundle_sha256=state["publication_bundle_sha256"],
            )

    def test_publisher_is_idempotent_and_journals_each_action(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            issue_body = run_dir / "issue.md"
            occurrence = run_dir / "occurrence.md"
            summary = run_dir / "summary.md"
            issue_body.write_text("<!-- serverlog-bug: sl-new -->\nbody\n")
            occurrence.write_text("<!-- serverlog-occurrence: sl-old build-1 -->\nseen\n")
            summary.write_text("summary\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "digest",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [
                    {
                        "id": "create-issue:sl-new",
                        "kind": "create-issue",
                        "bug_id": "sl-new",
                        "title": "New issue",
                        "body_file": "issue.md",
                    },
                    {
                        "id": "occurrence:sl-old:build-1",
                        "kind": "update-existing",
                        "bug_id": "sl-old",
                        "issue": {"number": 7, "url": "https://example.test/issues/7"},
                        "marker": "<!-- serverlog-occurrence: sl-old build-1 -->",
                        "body_file": "occurrence.md",
                    },
                    {
                        "id": "summary:owner/tracker#9:build-1",
                        "kind": "upsert-summary",
                        "tracking_repo": "owner/tracker",
                        "tracking_issue": 9,
                        "body_file": "summary.md",
                        "marker": "<!-- serverlog-run-summary: build-1 -->",
                    },
                ],
            }
            clients = {}

            class FakeClient(TrustedFakeClient):
                def __init__(self, repo):
                    self.repo = repo
                    self.comments = {}
                    self.created = {}

                def search_bug(self, bug_id):
                    return self.created.get(bug_id, [])

                def list_candidate_issues(self, since):
                    return [
                        issue
                        for issues in self.created.values()
                        for issue in issues
                    ]

                def create_issue(self, title, body_file, labels, assignees):
                    body = body_file.read_text()
                    bug_id = body.split("serverlog-bug: ", 1)[1].split()[0]
                    self.created[bug_id] = [{
                        "number": 10,
                        "url": "https://example.test/issues/10",
                    }]
                    self.created[bug_id][0]["body"] = body
                    return "https://example.test/issues/10"

                def issue_comments(self, number):
                    return self.comments.get(number, [])

                def comment(self, number, body_file):
                    items = self.comments.setdefault(number, [])
                    items.append({
                        "id": len(items) + 1,
                        "body": body_file.read_text(),
                        "author": {"id": 100, "login": "serverlog-bot"},
                    })

                def edit_comment(self, comment_id, body_file):
                    for items in self.comments.values():
                        for item in items:
                            if item["id"] == comment_id:
                                item["body"] = body_file.read_text()
                                return
                    raise AssertionError("comment not found")

            def factory(repo):
                return clients.setdefault(repo, FakeClient(repo))

            config = {"publisher": {"labels": [], "assignees": []}}
            with mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}):
                first = apply_publish_plan(plan, config=config, client_factory=factory)
                second = apply_publish_plan(plan, config=config, client_factory=factory)
            self.assertEqual([item["result"] for item in first], ["created", "commented", "created"])
            self.assertEqual(
                [item["result"] for item in second],
                ["created", "commented", "created"],
            )
            journal = json.loads((run_dir / "publish-results.json").read_text())
            self.assertEqual(journal["schema"], 3)
            self.assertEqual(journal["plan_sha256"], "digest")
            self.assertEqual(journal["bundle_sha256"], "bundle")
            self.assertEqual(journal["run_identity"], RUN_IDENTITY)
            self.assertEqual(len(journal["results"]), 3)

    def test_attacker_markers_do_not_suppress_issue_or_summary_writes(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "issue.md").write_text(
                "<!-- serverlog-bug: sl-spoof -->\nbody\n"
            )
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "occurrence.md").write_text(
                "<!-- serverlog-occurrence: sl-old build-1 -->\nseen\n"
            )
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "plan",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [
                    {
                        "id": "create-issue:sl-spoof",
                        "kind": "create-issue",
                        "bug_id": "sl-spoof",
                        "title": "spoof",
                        "body_file": "issue.md",
                    },
                    {
                        "id": "summary:owner/upstream#9:build-1",
                        "kind": "upsert-summary",
                        "tracking_repo": "owner/upstream",
                        "tracking_issue": 9,
                        "body_file": "summary.md",
                        "marker": "<!-- serverlog-run-summary: build-1 -->",
                    },
                    {
                        "id": "occurrence:sl-old:build-1",
                        "kind": "update-existing",
                        "bug_id": "sl-old",
                        "issue": {"number": 7, "url": "https://example.test/issues/7"},
                        "marker": "<!-- serverlog-occurrence: sl-old build-1 -->",
                        "body_file": "occurrence.md",
                    },
                ],
            }

            class FakeClient(TrustedFakeClient):
                creates = 0
                edits = 0
                comments = {
                    9: [{
                        "id": 1,
                        "body": "<!-- serverlog-run-summary: build-1 -->\nforged",
                        "author": {"id": 999, "login": "attacker"},
                    }],
                    7: [{
                        "id": 2,
                        "body": "<!-- serverlog-occurrence: sl-old build-1 -->\nforged",
                        "author": {"id": 999, "login": "attacker"},
                    }],
                }

                def __init__(self, repo):
                    self.repo = repo

                def list_candidate_issues(self, since):
                    return [{
                        "id": 5,
                        "number": 5,
                        "url": "https://example.test/issues/5",
                        "body": "<!-- serverlog-bug: sl-spoof -->",
                        "repository_url": "https://api.github.com/repos/owner/upstream",
                        "author": {"id": 999, "login": "attacker"},
                    }]

                def create_issue(self, title, body_file, labels, assignees):
                    type(self).creates += 1
                    return "https://example.test/issues/10"

                def issue_comments(self, number):
                    return list(type(self).comments.get(number, []))

                def comment(self, number, body_file):
                    items = type(self).comments.setdefault(number, [])
                    items.append({
                        "id": len(items) + 1,
                        "body": body_file.read_text(),
                        "author": {"id": 100, "login": "serverlog-bot"},
                    })

                def edit_comment(self, comment_id, body_file):
                    type(self).edits += 1

            with mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}):
                results = apply_publish_plan(
                    plan,
                    config={"publisher": {}},
                    client_factory=FakeClient,
                )
            self.assertEqual(FakeClient.creates, 1)
            self.assertEqual(FakeClient.edits, 0)
            self.assertEqual(
                [item["result"] for item in results],
                ["created", "created", "commented"],
            )

    def test_crash_retry_uses_exact_marker_without_search_index(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            body = run_dir / "issue.md"
            body.write_text("<!-- serverlog-bug: sl-new -->\nbody\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "digest",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [{
                    "id": "create-issue:sl-new",
                    "kind": "create-issue",
                    "bug_id": "sl-new",
                    "title": "New issue",
                    "body_file": "issue.md",
                }],
            }

            class FakeClient(TrustedFakeClient):
                created = None

                def __init__(self, repo):
                    pass

                def list_candidate_issues(self, since):
                    return [self.created] if self.created else []

                def create_issue(self, title, body_file, labels, assignees):
                    type(self).created = {
                        "number": 10,
                        "url": "https://example.test/issues/10",
                        "body": body_file.read_text(),
                        "repository_url": "https://api.github.com/repos/owner/upstream",
                        "author": {"id": 100, "login": "serverlog-bot"},
                    }
                    raise RuntimeError("simulated crash after GitHub accepted the create")

            with mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}):
                with self.assertRaises(RuntimeError):
                    apply_publish_plan(plan, config={"publisher": {}}, client_factory=FakeClient)
                results = apply_publish_plan(plan, config={"publisher": {}}, client_factory=FakeClient)
            self.assertEqual(results[0]["result"], "already-exists")

    def test_publish_plan_binding_and_bundle_tamper_detection(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            digest = state["publish_plan_sha256"]
            bundle_digest = state["publication_bundle_sha256"]
            self.assertEqual(
                validate_publish_plan(
                    plan,
                    state,
                    run_dir,
                    confirm_repository="owner/upstream",
                    expected_plan_sha256=digest,
                    expected_bundle_sha256=bundle_digest,
                ),
                (digest, bundle_digest),
            )
            with self.assertRaises(ValidationError):
                validate_publish_plan(
                    plan,
                    state,
                    run_dir,
                    confirm_repository="other/repo",
                    expected_plan_sha256=digest,
                    expected_bundle_sha256=bundle_digest,
                )
            (run_dir / "summary.md").write_text("tampered\n")
            with self.assertRaisesRegex(ValidationError, "digest mismatch"):
                validate_publish_plan(
                    plan,
                    state,
                    run_dir,
                    confirm_repository="owner/upstream",
                    expected_plan_sha256=digest,
                    expected_bundle_sha256=bundle_digest,
                )

    def test_automated_publication_rejects_cross_repository_tracking_issue(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            manifest = json.loads(json.dumps(MANIFEST))
            manifest["tracking_issue"]["repo"] = "owner/legacy-tracker"
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": manifest,
                "bugs": [],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            with self.assertRaisesRegex(
                ValidationError,
                "tracking issue repository",
            ):
                validate_publish_plan(
                    plan,
                    state,
                    run_dir,
                    confirm_repository="owner/upstream",
                    expected_plan_sha256=state["publish_plan_sha256"],
                    expected_bundle_sha256=state["publication_bundle_sha256"],
                )

    def test_bundle_requires_fixed_upstream_patch_and_detects_missing_file(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            bug_dir = run_dir / "bugs/sl-test"
            bug_dir.mkdir(parents=True)
            patch = bug_dir / "test.patch"
            patch.write_text("patch\n")
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [{
                    "bug_id": "sl-test",
                    "status": "fixed-upstream-test-added",
                    "worker_result": {
                        "fixed_by_pr": "#1",
                    },
                    "verifier_result": {
                        "status": "verified",
                        "run_base_verified": True,
                        "current_verified": True,
                        "failure_signature_matches": True,
                        "cleanup": True,
                    },
                }],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            bundle = json.loads((run_dir / "bundle-manifest.json").read_text())
            self.assertIn("bugs/sl-test/test.patch", {entry["path"] for entry in bundle["files"]})
            patch.unlink()
            with self.assertRaisesRegex(ValidationError, "missing|safely read"):
                validate_publish_plan(
                    plan,
                    state,
                    run_dir,
                    confirm_repository="owner/upstream",
                    expected_plan_sha256=state["publish_plan_sha256"],
                    expected_bundle_sha256=state["publication_bundle_sha256"],
                )

    def test_unverified_fixed_upstream_patch_is_not_publishable(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            bug_dir = run_dir / "bugs/sl-test"
            bug_dir.mkdir(parents=True)
            (bug_dir / "test.patch").write_text("patch\n")
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [{
                    "bug_id": "sl-test",
                    "status": "fixed-upstream-test-added",
                    "worker_result": {
                        "fixed_by_pr": "#1",
                    },
                    "verifier_result": {
                        "status": "verified",
                        "run_base_verified": True,
                        "current_verified": True,
                        "failure_signature_matches": False,
                        "cleanup": True,
                    },
                }],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            self.assertFalse(any(
                action["kind"] == "test-only-pr-proposal"
                for action in plan["actions"]
            ))

    def test_mixed_verified_and_blocked_bugs_builds_only_verified_actions(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")

            def bug(bug_id, verified):
                bug_dir = run_dir / "bugs" / bug_id
                bug_dir.mkdir(parents=True)
                (bug_dir / "test.patch").write_text(
                    "diff --git a/internal/test.go b/internal/test.go\n"
                )
                return {
                    "bug_id": bug_id,
                    "status": "live-repro",
                    "repro_harness": "compiler",
                    "trigger_request": "unknown",
                    "worker_result": {
                        "root_cause": "Synthetic invariant violation.",
                        "minimal_trigger": "const value = 1;",
                        "test_path": "internal/test.go",
                        "current_result": {
                            "revision": "a" * 40,
                            "command": "go test",
                            "outcome": "fails",
                            "signature": "panic",
                        },
                    },
                    "verifier_result": {
                        "status": "verified" if verified else "failed",
                        "patch_applies": verified,
                        "patch_paths_valid": verified,
                        "generic_test": verified,
                        "run_base_verified": verified,
                        "current_verified": verified,
                        "failure_signature_matches": verified,
                        "existing_coverage": False,
                        "patch_sha256": "a" * 64,
                        "host_verification": {
                            "authority": "host",
                            "patch_sha256": "a" * 64,
                            "signature_matches": verified,
                            "run_base": {"verified": verified},
                            "current": {"verified": verified},
                        },
                        "cleanup": True,
                    },
                }

            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [bug("sl-verified", True), bug("sl-blocked", False)],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            create_ids = {
                action["bug_id"]
                for action in plan["actions"]
                if action["kind"] == "create-issue"
            }
            self.assertEqual(create_ids, {"sl-verified"})

    def test_unverified_live_repro_is_not_publishable(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            bug_dir = run_dir / "bugs/sl-live"
            bug_dir.mkdir(parents=True)
            (bug_dir / "test.patch").write_text("patch\n")
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [{
                    "bug_id": "sl-live",
                    "status": "live-repro",
                    "verifier_result": {
                        "status": "verified",
                        "run_base_verified": True,
                        "current_verified": False,
                        "failure_signature_matches": True,
                        "existing_coverage": False,
                        "cleanup": True,
                    },
                }],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            self.assertFalse(any(
                action["kind"] == "create-issue"
                for action in plan["actions"]
            ))

    def test_journal_rejects_another_plan_digest(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "publish-results.json").write_text(json.dumps({
                "schema": 2,
                "run_identity": RUN_IDENTITY,
                "plan_sha256": "old",
                "bundle_sha256": "bundle",
                "results": {},
            }))
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "new",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [],
            }
            with (
                mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}),
                self.assertRaisesRegex(ValidationError, "different"),
            ):
                apply_publish_plan(plan, config={"publisher": {}}, client_factory=GitHubClient)

    def test_bundle_digest_binds_run_identity(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            digests = []
            for build_id in (1, 2):
                run_dir = root / str(build_id)
                run_dir.mkdir()
                (run_dir / "summary.md").write_text("summary\n")
                (run_dir / "bugs.json").write_text("[]\n")
                manifest = json.loads(json.dumps(MANIFEST))
                manifest["build"]["id"] = build_id
                state = {
                    "config": {"upstream_repo": "owner/upstream"},
                    "manifest": manifest,
                    "bugs": [],
                }
                build_publish_plan(state, run_dir, repo="owner/upstream")
                digests.append(state["publication_bundle_sha256"])
            self.assertNotEqual(digests[0], digests[1])

    def test_validation_rejects_symlinked_bundle_path(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "summary.md").write_text("summary\n")
            (run_dir / "bugs.json").write_text("[]\n")
            state = {
                "config": {"upstream_repo": "owner/upstream"},
                "manifest": MANIFEST,
                "bugs": [],
            }
            plan = build_publish_plan(state, run_dir, repo="owner/upstream")
            original = run_dir / "summary-original.md"
            (run_dir / "summary.md").replace(original)
            (run_dir / "summary.md").symlink_to(original)
            with self.assertRaisesRegex(ValidationError, "safely read"):
                validate_publish_plan(
                    plan,
                    state,
                    run_dir,
                    confirm_repository="owner/upstream",
                    expected_plan_sha256=state["publish_plan_sha256"],
                    expected_bundle_sha256=state["publication_bundle_sha256"],
                )

    def test_create_markers_are_listed_once_and_original_body_is_not_reused(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            for name, bug_id in (("one.md", "sl-one"), ("two.md", "sl-two")):
                (run_dir / name).write_text(f"<!-- serverlog-bug: {bug_id} -->\noriginal\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "plan",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [
                    {
                        "id": f"create-issue:{bug_id}",
                        "kind": "create-issue",
                        "bug_id": bug_id,
                        "title": bug_id,
                        "body_file": name,
                    }
                    for name, bug_id in (("one.md", "sl-one"), ("two.md", "sl-two"))
                ],
            }

            class FakeClient(TrustedFakeClient):
                listings = 0
                created = []

                def __init__(self, repo):
                    pass

                def list_candidate_issues(self, since):
                    type(self).listings += 1
                    return []

                def create_issue(self, title, body_file, labels, assignees):
                    (run_dir / ("one.md" if title == "sl-one" else "two.md")).write_text("tampered\n")
                    type(self).created.append(body_file.read_text())
                    return (
                        "https://example.test/issues/1"
                        if title == "sl-one"
                        else "https://example.test/issues/2"
                    )

            with mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}):
                apply_publish_plan(plan, config={"publisher": {}}, client_factory=FakeClient)
            self.assertEqual(FakeClient.listings, 1)
            self.assertEqual(len(FakeClient.created), 2)
            self.assertTrue(all("original" in body for body in FakeClient.created))

    def test_concurrent_same_run_apply_creates_once(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "issue.md").write_text("<!-- serverlog-bug: sl-one -->\nbody\n")
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "plan",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [{
                    "id": "create-issue:sl-one",
                    "kind": "create-issue",
                    "bug_id": "sl-one",
                    "title": "one",
                    "body_file": "issue.md",
                }],
            }

            class FakeClient(TrustedFakeClient):
                creates = 0
                lock = threading.Lock()

                def __init__(self, repo):
                    pass

                def list_candidate_issues(self, since):
                    return []

                def create_issue(self, title, body_file, labels, assignees):
                    with type(self).lock:
                        type(self).creates += 1
                    return "https://example.test/issues/1"

            errors = []

            def publish():
                try:
                    apply_publish_plan(plan, config={"publisher": {}}, client_factory=FakeClient)
                except Exception as exc:
                    errors.append(exc)

            with mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}):
                threads = [threading.Thread(target=publish) for _ in range(2)]
                for thread in threads:
                    thread.start()
                for thread in threads:
                    thread.join()
            self.assertEqual(errors, [])
            self.assertEqual(FakeClient.creates, 1)

    def test_transplanted_journal_with_other_run_identity_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            (run_dir / "publish-results.json").write_text(json.dumps({
                "schema": 2,
                "run_identity": {**RUN_IDENTITY, "build_id": 999},
                "plan_sha256": "plan",
                "bundle_sha256": "bundle",
                "results": {},
            }))
            plan = {
                "schema": 3,
                "repo": "owner/upstream",
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": RUN_IDENTITY,
                "_run_dir": str(run_dir),
                "_plan_sha256": "plan",
                "_bundle_sha256": "bundle",
                "_run_identity": RUN_IDENTITY,
                "actions": [],
            }
            with (
                mock.patch.dict("os.environ", {"SERVERLOG_ENABLE_PUBLISH": "1"}),
                self.assertRaisesRegex(ValidationError, "different authenticated run"),
            ):
                apply_publish_plan(plan, config={"publisher": {}}, client_factory=GitHubClient)


if __name__ == "__main__":
    unittest.main()
