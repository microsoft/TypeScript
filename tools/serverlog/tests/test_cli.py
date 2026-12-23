import os
import json
import contextlib
import io
import pathlib
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.agents import default_config  # noqa: E402
from serverlog_service.cli import build_parser, main  # noqa: E402
from serverlog_service.common import atomic_write_json, sha256_file  # noqa: E402
from serverlog_service.analysis import run_identity  # noqa: E402
from serverlog_service.state import StateStore  # noqa: E402


class CliTests(unittest.TestCase):
    def test_issue_key_normalizes_equivalent_tracking_references(self):
        for reference in (
            "microsoft/TypeScript#65712",
            "Microsoft/typescript#065712",
            "https://github.com/Microsoft/TypeScript/issues/65712",
            "https://github.com/microsoft/TypeScript/issues/65712/",
        ):
            with self.subTest(reference=reference), contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(main(["issue-key", reference]), 0)
                self.assertEqual(output.getvalue().strip(), "microsoft/typescript#65712")
        for reference, expected in (
            ("microsoft/TypeScript#65713", "microsoft/typescript#65713"),
            ("microsoft/typescript-go#65712", "microsoft/typescript-go#65712"),
        ):
            with self.subTest(reference=reference), contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(main(["issue-key", reference]), 0)
                self.assertEqual(output.getvalue().strip(), expected)
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(main(["issue-key", "invalid"]), 1)

    def test_out_alias_sets_run_directory(self):
        args = build_parser().parse_args([
            "run",
            "owner/repo#1",
            "--out",
            "/tmp/serverlog-test",
        ])
        self.assertEqual(args.run_dir, pathlib.Path("/tmp/serverlog-test"))

    def test_publish_requires_environment_gate_and_records_phase(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            store = StateStore(run_dir)
            state = store.create("owner/repo#1", default_config())
            state["manifest"] = {
                "tracking_issue": {"repo": "microsoft/TypeScript", "number": 1},
                "build": {"id": 1},
                "compiler": {"sha": "a" * 40},
            }
            state["run_identity"] = run_identity(state["manifest"])
            (run_dir / "test.patch").write_text("patch\n")
            (run_dir / "summary.md").write_text("summary\n")
            plan = {
                "schema": 3,
                "repo": "microsoft/TypeScript",
                "dry_run": True,
                "created_at": "2026-01-01T00:00:00Z",
                "run_identity": state["run_identity"],
                "source_workflow": None,
                "actions": [{
                    "id": "test-only-pr:sl-test",
                    "kind": "test-only-pr-proposal",
                    "bug_id": "sl-test",
                    "patch": "test.patch",
                    "fixed_by_pr": "#1",
                }, {
                    "id": "summary:microsoft/TypeScript#1:build-1",
                    "kind": "upsert-summary",
                    "tracking_repo": "microsoft/TypeScript",
                    "tracking_issue": 1,
                    "body_file": "summary.md",
                    "marker": "<!-- serverlog-run-summary: build-1 -->",
                }],
            }
            atomic_write_json(run_dir / "publish-plan.json", plan)
            digest = sha256_file(run_dir / "publish-plan.json")
            state["publish_plan_sha256"] = digest
            store.save(state)
            atomic_write_json(run_dir / "bugs.json", [])
            atomic_write_json(run_dir / "bundle-manifest.json", {
                "schema": 2,
                "run_identity": state["run_identity"],
                "source_workflow": None,
                "plan_sha256": digest,
                "files": [
                    {"path": "bugs.json", "sha256": sha256_file(run_dir / "bugs.json")},
                    {"path": "summary.md", "sha256": sha256_file(run_dir / "summary.md")},
                    {"path": "test.patch", "sha256": sha256_file(run_dir / "test.patch")},
                ],
            })
            bundle_digest = sha256_file(run_dir / "bundle-manifest.json")
            state["publication_bundle_sha256"] = bundle_digest
            store.save(state)
            atomic_write_json(run_dir / "publish-results.json", {
                "schema": 3,
                "run_identity": state["run_identity"],
                "plan_sha256": digest,
                "bundle_sha256": bundle_digest,
                "publisher": {
                    "id": 100,
                    "login": "serverlog-bot",
                    "repository_id": 200,
                    "repository": "microsoft/TypeScript",
                    "trusted_ids": [100],
                },
                "results": {
                    "summary:microsoft/TypeScript#1:build-1": {
                        "kind": "upsert-summary",
                        "result": "already-complete",
                    },
                },
            })
            argv = [
                "publish",
                "--out",
                str(run_dir),
                "--apply",
                "--confirm-repository",
                "microsoft/TypeScript",
                "--expected-plan-sha256",
                digest,
                "--expected-bundle-sha256",
                bundle_digest,
            ]
            with mock.patch.dict(os.environ, {"SERVERLOG_ENABLE_PUBLISH": ""}):
                self.assertEqual(main(argv), 1)
            self.assertEqual(store.load()["phases"]["publish"]["status"], "failed")
            with (
                mock.patch.dict(os.environ, {"SERVERLOG_ENABLE_PUBLISH": "1"}),
                mock.patch(
                    "serverlog_service.publishing.GitHubClient.authenticated_identity",
                    return_value={"id": 100, "login": "serverlog-bot"},
                ),
                mock.patch(
                    "serverlog_service.publishing.GitHubClient.repository_metadata",
                    return_value={"id": 200, "full_name": "microsoft/TypeScript"},
                ),
            ):
                self.assertEqual(main(argv), 0)
            state = store.load()
            self.assertEqual(state["phases"]["publish"]["status"], "complete")
            self.assertEqual(state["publish_results"][0]["result"], "manual-action-required")

    def test_verify_source_run_uses_exact_attempt_and_tested_validator(self):
        for event in ("issues", "repository_dispatch"):
            with self.subTest(event=event), tempfile.TemporaryDirectory() as temp:
                output = pathlib.Path(temp) / "verified.json"
                run = {
                    "id": 123,
                    "run_attempt": 2,
                    "name": "Serverlog triage",
                    "path": ".github/workflows/serverlog-triage.yml",
                    "conclusion": "success",
                    "event": event,
                    "head_branch": "main",
                    "head_sha": "a" * 40,
                    "repository": {"full_name": "owner/upstream"},
                }

                def response(args):
                    if args[1].endswith("/actions/runs/123/attempts/2"):
                        return json.dumps(run)
                    if args[1] == "repos/owner/upstream":
                        return '{"default_branch":"main"}'
                    raise AssertionError(args)

                with mock.patch(
                    "serverlog_service.publishing.GitHubClient._run",
                    side_effect=response,
                ) as run_api:
                    self.assertEqual(main([
                        "verify-source-run",
                        "--repository", "owner/upstream",
                        "--run-id", "123",
                        "--run-attempt", "2",
                        "--source-event", event,
                        "--source-ref", "main",
                        "--source-head-sha", "a" * 40,
                        "--output", str(output),
                    ]), 0)
                self.assertEqual(json.loads(output.read_text())["run_attempt"], 2)
                self.assertIn(
                    [
                        "api",
                        "repos/owner/upstream/actions/runs/123/attempts/2",
                    ],
                    [call.args[0] for call in run_api.call_args_list],
                )

    def test_verify_source_run_rejects_mismatched_attempt_before_checkout(self):
        run = {
            "id": 123,
            "run_attempt": 3,
            "name": "Serverlog triage",
            "path": ".github/workflows/serverlog-triage.yml",
            "conclusion": "success",
            "event": "issues",
            "head_branch": "main",
            "head_sha": "a" * 40,
            "repository": {"full_name": "owner/upstream"},
        }
        with mock.patch(
            "serverlog_service.publishing.GitHubClient._run",
            side_effect=[json.dumps(run), '{"default_branch":"main"}'],
        ):
            self.assertEqual(main([
                "verify-source-run",
                "--repository", "owner/upstream",
                "--run-id", "123",
                "--run-attempt", "2",
                "--source-event", "issues",
                "--source-ref", "main",
                "--source-head-sha", "a" * 40,
            ]), 1)

    def test_status_handles_missing_and_corrupt_state(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            self.assertEqual(main(["status", "--out", str(run_dir)]), 1)
            (run_dir / "state.json").write_text("{broken")
            self.assertEqual(main(["status", "--out", str(run_dir)]), 1)

    def test_run_fails_when_requested_phase_was_not_completed(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = pathlib.Path(temp)
            with mock.patch(
                "serverlog_service.cli.Pipeline.run",
                return_value={"phase": "inventory", "phases": {"plan": {"status": "paused"}}},
            ):
                self.assertEqual(main([
                    "run",
                    "owner/repo#1",
                    "--out", str(run_dir),
                    "--through", "plan",
                ]), 3)


if __name__ == "__main__":
    unittest.main()
