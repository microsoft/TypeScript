import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.pipeline import (  # noqa: E402
    Pipeline,
    _signature_in_output,
    _authenticated_failure_signature,
    _resolve_current_revision,
    _resolve_run_base_revision,
    _trusted_host_verification,
    _trusted_replay_occurrence_verification,
    _validate_verification_argv,
    _verification_test_passed,
    _verification_sandbox,
    _verification_sandbox_argv,
    inventory_from_manifest,
)
from serverlog_service.agents import capture_trusted_worktree, ensure_worktree  # noqa: E402
from serverlog_service.analysis import normalize_failure_stack  # noqa: E402
from serverlog_service.state import StateStore  # noqa: E402

FIXTURE = pathlib.Path(__file__).parent / "fixtures" / "fake_agent.py"
FAKE_BWRAP = pathlib.Path(__file__).parent / "fixtures" / "fake_bwrap.py"
GO_PANIC_FIXTURE = pathlib.Path(__file__).parent / "fixtures" / "go_panic_stack.txt"
PRINTED_SIGNATURE_FIXTURE = (
    pathlib.Path(__file__).parent / "fixtures" / "printed_signature.txt"
)


def make_repo(path: pathlib.Path) -> None:
    subprocess.run(["git", "init", "-q", str(path)], check=True)
    subprocess.run(["git", "-C", str(path), "config", "user.name", "Test"], check=True)
    subprocess.run(["git", "-C", str(path), "config", "user.email", "test@example.com"], check=True)
    (path / "README").write_text("test\n")
    (path / "go.mod").write_text(
        "module github.com/microsoft/TypeScript/tsc\n\ngo 1.23\n"
    )
    (path / "internal").mkdir()
    (path / "internal/doc.go").write_text("package internal\n")
    subprocess.run(["git", "-C", str(path), "add", "README", "go.mod", "internal/doc.go"], check=True)
    subprocess.run(["git", "-C", str(path), "commit", "-qm", "init"], check=True)


def git_head(path: pathlib.Path) -> str:
    return subprocess.run(
        ["git", "-C", str(path), "rev-parse", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()


def add_replay_harness(path: pathlib.Path) -> str:
    lsp = path / "internal/lsp"
    lsp.mkdir()
    (lsp / "replay_test.go").write_text("""\
package lsp

import (
    "flag"
    "os"
    "path/filepath"
    "testing"
)

var replay = flag.String("replay", "", "")
var testDir = flag.String("testDir", "", "")

//go:noinline
func triggerReplayPanic() {
    panic("authenticated replay panic")
}

func TestReplay(t *testing.T) {
    data, err := os.ReadFile(*replay)
    if err != nil {
        t.Fatal(err)
    }
    projectState, err := os.ReadFile(filepath.Join(*testDir, "project-state.txt"))
    if err == nil && string(projectState) == "panic\\n" {
        triggerReplayPanic()
    }
    if string(data) == "panic\\n" {
        triggerReplayPanic()
    }
}
""")
    subprocess.run(
        ["git", "-C", str(path), "add", "internal/lsp/replay_test.go"],
        check=True,
    )
    subprocess.run(
        ["git", "-C", str(path), "commit", "-qm", "add replay harness"],
        check=True,
    )
    return git_head(path)


class PipelineTests(unittest.TestCase):
    def test_incomplete_acquisition_pauses_and_changed_manifest_restarts_inventory(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            run_dir.mkdir()
            make_repo(repo)
            manifest = {
                "schema": 1,
                "status": "incomplete",
                "problems": ["artifact unavailable"],
                "tracking_issue": {"repo": "microsoft/TypeScript", "number": 1},
                "groups": [],
                "artifacts": [],
                "compiler": {"sha": git_head(repo), "resolution": "fixture"},
            }
            manifest_path = run_dir / "manifest.json"
            manifest_path.write_text(json.dumps(manifest))
            pipeline = Pipeline(
                issue="microsoft/TypeScript#1",
                run_dir=run_dir,
                repo_root=repo,
                config={"github_lookup": False, "current_revision": "HEAD"},
                skip_fetch=True,
            )
            first = pipeline.run("inventory")
            self.assertEqual(first["phases"]["acquire"]["status"], "paused")
            self.assertEqual(first["phases"]["inventory"]["status"], "complete")

            bug_id = "sl-" + "a" * 12
            bug_dir = run_dir / "bugs" / bug_id
            bug_dir.mkdir(parents=True)
            for filename in ("issue.md", "test.patch", "occurrence-build-10.md"):
                (bug_dir / filename).write_text("stale\n")
            for filename in (
                "publish-plan.json",
                "bundle-manifest.json",
                "publish-plan.sha256",
                "publication-bundle.sha256",
                "publish-results.json",
            ):
                (run_dir / filename).write_text("stale\n")
            store = StateStore(run_dir)
            state = store.load()
            state["bugs"] = [{"bug_id": bug_id}]
            store.save(state)

            manifest["status"] = "ok"
            manifest["problems"] = []
            manifest_path.write_text(json.dumps(manifest))
            with mock.patch(
                "serverlog_service.pipeline.inventory_from_manifest",
                wraps=inventory_from_manifest,
            ) as inventory:
                resumed = Pipeline(
                    issue="microsoft/TypeScript#1",
                    run_dir=run_dir,
                    repo_root=repo,
                    config={"github_lookup": False, "current_revision": "HEAD"},
                    skip_fetch=True,
                ).run("inventory")
            self.assertEqual(resumed["phases"]["acquire"]["status"], "complete")
            self.assertEqual(inventory.call_count, 1)
            self.assertEqual(resumed["bugs"], [])
            self.assertFalse(any(bug_dir.glob("issue.md")))
            self.assertFalse(any(bug_dir.glob("test.patch")))
            self.assertFalse(any(bug_dir.glob("occurrence-build-*.md")))
            for filename in (
                "publish-plan.json",
                "bundle-manifest.json",
                "publish-plan.sha256",
                "publication-bundle.sha256",
                "publish-results.json",
            ):
                self.assertFalse((run_dir / filename).exists())

    def test_run_base_resolution_blocks_unknown_and_accepts_unique_candidate(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp) / "repo"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            with self.assertRaisesRegex(Exception, "historical compiler revision is unresolved"):
                _resolve_run_base_revision(
                    repo,
                    {"compiler": {"sha": None, "candidates": []}},
                    {},
                )
            self.assertEqual(
                _resolve_run_base_revision(
                    repo,
                    {"compiler": {"sha": None, "candidates": ["bad", revision]}},
                    {},
                ),
                (revision, "unique-candidate"),
            )
            with self.assertRaisesRegex(Exception, "cannot resolve recorded compiler SHA"):
                _resolve_run_base_revision(
                    repo,
                    {"compiler": {"sha": "f" * 40}},
                    {},
                )

    def test_verification_argv_rejects_shell_and_mismatched_selector(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp) / "repo"
            repo.mkdir()
            make_repo(repo)
            test_path = "internal/host_test.go"
            (repo / test_path).write_text(
                'package internal\nimport "testing"\nfunc TestAllowed(t *testing.T) {}\n'
            )
            self.assertIn(
                "approved direct Go test",
                _validate_verification_argv(
                    ["sh", "-c", "go test; touch escaped"],
                    repo,
                    test_path,
                ),
            )
            self.assertIn(
                "not defined",
                _validate_verification_argv(
                    ["go", "-C", ".", "test", "./internal", "-run", "^TestOther$"],
                    repo,
                    test_path,
                ),
            )
            self.assertIsNone(
                _validate_verification_argv(
                    ["go", "-C", ".", "test", "./internal", "-run", "^TestAllowed$"],
                    repo,
                    test_path,
                )
            )

    def test_verification_accepts_current_test_path_in_legacy_layout(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp)
            make_repo(repo)
            checker = repo / "internal/checker"
            checker.mkdir()
            test_path = checker / "repro_test.go"
            test_path.write_text(
                "package checker\nimport \"testing\"\nfunc TestRepro(t *testing.T) {}\n"
            )
            self.assertIsNone(
                _validate_verification_argv(
                    ["go", "-C", ".", "test", "./internal/checker", "-run", "^TestRepro$"],
                    repo,
                    "tsc/internal/checker/repro_test.go",
                )
            )

    def test_verification_requires_selected_test_to_pass_not_skip_or_miss(self):
        selector = r"^TestLocal/case\.test\.ts(_.+)?$"
        self.assertTrue(_verification_test_passed(
            selector,
            "=== RUN   TestLocal/case.test.ts\n--- PASS: TestLocal/case.test.ts (0.01s)\n",
        ))
        self.assertFalse(_verification_test_passed(
            selector,
            "=== RUN   TestLocal/case.test.ts\n--- SKIP: TestLocal/case.test.ts (0.00s)\nok package\n",
        ))
        self.assertFalse(_verification_test_passed(
            selector,
            "ok package 0.003s\n",
        ))

    def test_authenticated_failure_signature_rejects_mixed_stackless_rows(self):
        bug = {"inventory_rows": [
            {"host_evidence": {
                "signature_source": "raw-error-stack",
                "stack_signature": "checker.Crash",
                "symptom_class": "fatal",
            }},
            {"host_evidence": {
                "signature_source": "none",
                "stack_signature": "",
                "symptom_class": "stackless",
            }},
        ]}
        self.assertIsNone(_authenticated_failure_signature(bug))

    def test_compiler_selector_runs_basename_and_generated_config_only(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp) / "repo"
            repo.mkdir()
            make_repo(repo)
            compiler_test = repo / "testdata/tests/cases/compiler/target.test.ts"
            compiler_test.parent.mkdir(parents=True)
            compiler_test.write_text("const value = 1;\n")
            runner = repo / "internal/testrunner"
            runner.mkdir()
            (runner / "runner_test.go").write_text("""\
package testrunner

import (
    "os"
    "testing"
)

func TestLocal(t *testing.T) {
    for _, name := range []string{
        "target.test.ts",
        "target.test.ts_module",
        "target.test.tsx",
        "unrelated.ts",
    } {
        t.Run(name, func(t *testing.T) {
            if err := os.WriteFile(name+".ran", []byte("ran"), 0o600); err != nil {
                t.Fatal(err)
            }
        })
    }
}
""")
            argv = [
                "go", "-C", ".", "test", "./internal/testrunner",
                "-run", r"^TestLocal/target\.test\.ts(_.+)?$",
            ]
            self.assertIsNone(
                _validate_verification_argv(
                    argv,
                    repo,
                    "testdata/tests/cases/compiler/target.test.ts",
                )
            )
            subprocess.run(argv, cwd=repo, check=True, capture_output=True, text=True)
            self.assertTrue((runner / "target.test.ts.ran").is_file())
            self.assertTrue((runner / "target.test.ts_module.ran").is_file())
            self.assertFalse((runner / "target.test.tsx.ran").exists())
            self.assertFalse((runner / "unrelated.ts.ran").exists())

    def test_raw_go_panic_signature_is_normalized_and_printed_text_is_rejected(self):
        kind, frames = normalize_failure_stack(GO_PANIC_FIXTURE.read_text())
        self.assertEqual(kind, "panic")
        self.assertEqual(
            frames[:2],
            ["checker.Checker.method", "checker.Checker.checkSourceFile"],
        )
        self.assertTrue(
            _signature_in_output(
                "checker.Checker.method\nchecker.Checker.checkSourceFile",
                "panic",
                kind,
                frames,
            )
        )
        self.assertFalse(
            _signature_in_output(
                "checker.Checker.method\nchecker.Checker.checkSourceFile",
                "fatal",
                kind,
                frames,
            )
        )
        self.assertFalse(
            _signature_in_output(
                "checker.Checker.method\nchecker.Checker.checkSourceFile",
                "panic",
                "fatal",
                frames,
            )
        )
        printed_kind, printed_frames = normalize_failure_stack(
            PRINTED_SIGNATURE_FIXTURE.read_text()
        )
        self.assertIsNone(printed_kind)
        self.assertEqual(printed_frames, [])

    def test_signature_matching_rejects_unsupported_symptoms(self):
        for expected_symptom in ("race", "oom", "server-loop", "stackless", "unknown"):
            for actual_kind in ("recovered", "panic", "fatal"):
                with self.subTest(expected_symptom=expected_symptom, actual_kind=actual_kind):
                    self.assertFalse(
                        _signature_in_output(
                            "checker.Checker.method",
                            expected_symptom,
                            actual_kind,
                            ["checker.Checker.method"],
                        )
                    )

    def test_fixed_upstream_test_must_fail_at_run_base_and_pass_current(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            checker = repo / "internal/checker"
            checker.mkdir()
            trigger = checker / "trigger.go"
            trigger.write_text("""\
package checker

//go:noinline
func Trigger() {
    panic("run-base panic")
}
""")
            subprocess.run(
                ["git", "-C", str(repo), "add", "internal/checker/trigger.go"],
                check=True,
            )
            subprocess.run(
                ["git", "-C", str(repo), "commit", "-qm", "add panic"],
                check=True,
            )
            base_revision = git_head(repo)
            trigger.write_text("""\
package checker

func Trigger() {}
""")
            subprocess.run(
                ["git", "-C", str(repo), "commit", "-qam", "fix panic"],
                check=True,
            )
            current_revision = git_head(repo)
            current_path = run_dir / "wt/bug/current"
            base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, current_path, current_revision)
            ensure_worktree(repo, base_path, base_revision)
            patch = run_dir / "bugs/bug/test.patch"
            patch.parent.mkdir(parents=True)
            patch.write_text("""diff --git a/tsc/internal/checker/fixed_test.go b/tsc/internal/checker/fixed_test.go
new file mode 100644
--- /dev/null
+++ b/tsc/internal/checker/fixed_test.go
@@ -0,0 +1,7 @@
+package checker
+
+import "testing"
+
+func TestFixedUpstream(t *testing.T) {
+    Trigger()
+}
""")
            commands = {
                name: [
                    "go", "-C", "./tsc", "test", "./internal/checker",
                    "-run", "^TestFixedUpstream$",
                ]
                for name in ("run_base", "current")
            }
            result = _trusted_host_verification(
                bug={
                    "status": "fixed-upstream-test-added",
                    "inventory_rows": [{
                        "host_evidence": {
                            "signature_source": "raw-error-stack",
                            "stack_signature": "checker.Trigger",
                            "symptom_class": "recovered",
                        },
                    }],
                    "worker_result": {
                        "test_path": "tsc/internal/checker/fixed_test.go",
                    },
                },
                verifier_result={"commands": commands},
                patch_path=patch,
                patch_sha256=hashlib.sha256(patch.read_bytes()).hexdigest(),
                current=capture_trusted_worktree(
                    current_path,
                    assigned_root=run_dir / "wt",
                ),
                run_base=capture_trusted_worktree(
                    base_path,
                    assigned_root=run_dir / "wt",
                ),
                current_revision=current_revision,
                run_base_revision=base_revision,
                timeout_seconds=120,
                max_output_bytes=1 << 20,
                sandbox_backend=str(FAKE_BWRAP),
                enabled=True,
            )
            self.assertEqual(result["run_base"]["expected_outcome"], "fails")
            self.assertTrue(result["run_base"]["verified"], result)
            self.assertEqual(result["current"]["expected_outcome"], "passes")
            self.assertTrue(result["current"]["verified"], result)
            self.assertTrue(result["signature_matches"], result)

    def test_host_verification_rejects_forged_success_with_wrong_signature(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            current_path = run_dir / "wt/bug/current"
            base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, current_path, revision)
            ensure_worktree(repo, base_path, revision)
            patch = run_dir / "bugs/bug/test.patch"
            patch.parent.mkdir(parents=True)
            patch.write_text("""diff --git a/internal/host_test.go b/internal/host_test.go
new file mode 100644
--- /dev/null
+++ b/internal/host_test.go
@@ -0,0 +1,7 @@
+package internal
+
+import "testing"
+
+func TestHost(t *testing.T) {
+    t.Fatal("actual signature")
+}
""")
            commands = {
                "run_base": ["go", "-C", ".", "test", "./internal", "-run", "^TestHost$"],
                "current": ["go", "-C", ".", "test", "./internal", "-run", "^TestHost$"],
            }
            result = _trusted_host_verification(
                bug={
                    "status": "live-repro",
                    "inventory_rows": [{
                        "host_evidence": {
                            "signature_source": "raw-error-stack",
                            "stack_signature": "authenticated signature",
                            "symptom_class": "recovered",
                        },
                    }],
                    "worker_result": {
                        "test_path": "internal/host_test.go",
                        "run_base_result": {
                            "outcome": "fails",
                            "signature": "forged signature",
                        },
                        "current_result": {
                            "outcome": "fails",
                            "signature": "forged signature",
                        },
                    },
                },
                verifier_result={
                    "status": "verified",
                    "run_base_verified": True,
                    "current_verified": True,
                    "failure_signature_matches": True,
                    "commands": commands,
                },
                patch_path=patch,
                patch_sha256=hashlib.sha256(patch.read_bytes()).hexdigest(),
                current=capture_trusted_worktree(
                    current_path,
                    assigned_root=run_dir / "wt",
                ),
                run_base=capture_trusted_worktree(
                    base_path,
                    assigned_root=run_dir / "wt",
                ),
                current_revision=revision,
                run_base_revision=revision,
                timeout_seconds=30,
                max_output_bytes=1 << 20,
                sandbox_backend=str(FAKE_BWRAP),
                enabled=True,
            )
            self.assertFalse(result["run_base"]["verified"])
            self.assertFalse(result["current"]["verified"])
            self.assertFalse(result["signature_matches"])

    def test_known_open_replay_uses_authenticated_fixed_command(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = add_replay_harness(repo)
            run_base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, run_base_path, revision)
            replay = run_dir / "RepoResults1/sample.replay.txt"
            replay.parent.mkdir(parents=True)
            replay.write_text("panic\n")
            row = {
                "id": "row",
                "repo": "owner/project",
                "repo_sha": revision,
                "replay": "RepoResults1/sample.replay.txt",
                "replay_sha256": hashlib.sha256(replay.read_bytes()).hexdigest(),
                "commands": {"run_base": ["sh", "-c", "exit 0"]},
                "host_evidence": {
                    "signature_source": "raw-error-stack",
                    "stack_signature": "lsp.triggerReplayPanic",
                    "symptom_class": "panic",
                },
            }
            with mock.patch(
                "serverlog_service.pipeline._github_repository_url",
                return_value=str(repo),
            ):
                result = _trusted_replay_occurrence_verification(
                    bug={"inventory_rows": [row]},
                    run_dir=run_dir,
                    evidence_dir=run_dir / "bugs/bug",
                    run_base=capture_trusted_worktree(
                        run_base_path,
                        assigned_root=run_dir / "wt",
                    ),
                    run_base_revision=revision,
                    timeout_seconds=120,
                    max_output_bytes=1 << 20,
                    sandbox_backend=str(FAKE_BWRAP),
                    enabled=True,
                )
            self.assertTrue(result["run_base"]["verified"], result)
            self.assertTrue(result["signature_matches"], result)
            self.assertTrue(result["cleanup"], result)
            self.assertIn("/projects/serverlog-project-", result["replays"][0]["command"][-1])
            command = result["replays"][0]["command"]
            self.assertEqual(
                command,
                [
                    "go", "-C", ".", "test", "./internal/lsp", "-count=1",
                    "-run", "^TestReplay$", "-v", "-args",
                    "-replay", "/artifacts/replay-0.txt",
                    "-testDir", command[-1],
                ],
            )
            self.assertNotIn("sh", command)

    def test_known_open_replay_rejects_wrong_signature(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = add_replay_harness(repo)
            run_base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, run_base_path, revision)
            replay = run_dir / "RepoResults1/sample.replay.txt"
            replay.parent.mkdir(parents=True)
            replay.write_text("panic\n")
            with mock.patch(
                "serverlog_service.pipeline._github_repository_url",
                return_value=str(repo),
            ):
                result = _trusted_replay_occurrence_verification(
                    bug={"inventory_rows": [{
                        "id": "row",
                        "repo": "owner/project",
                        "repo_sha": revision,
                        "replay": "RepoResults1/sample.replay.txt",
                        "replay_sha256": hashlib.sha256(replay.read_bytes()).hexdigest(),
                        "host_evidence": {
                            "signature_source": "raw-error-stack",
                            "stack_signature": "lsp.differentFunction",
                            "symptom_class": "panic",
                        },
                    }]},
                    run_dir=run_dir,
                    evidence_dir=run_dir / "bugs/bug",
                    run_base=capture_trusted_worktree(
                        run_base_path,
                        assigned_root=run_dir / "wt",
                    ),
                    run_base_revision=revision,
                    timeout_seconds=120,
                    max_output_bytes=1 << 20,
                    sandbox_backend=str(FAKE_BWRAP),
                    enabled=True,
                )
            self.assertFalse(result["run_base"]["verified"], result)
            self.assertFalse(result["signature_matches"], result)
            self.assertIn("did not match", result["error"])

    def test_known_open_replay_uses_the_pinned_subject_project(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            compiler_repo = root / "compiler"
            subject_repo = root / "subject"
            run_dir = root / "run"
            compiler_repo.mkdir()
            subject_repo.mkdir()
            make_repo(compiler_repo)
            revision = add_replay_harness(compiler_repo)
            make_repo(subject_repo)
            (subject_repo / "project-state.txt").write_text("panic\n")
            subprocess.run(
                ["git", "-C", str(subject_repo), "add", "project-state.txt"],
                check=True,
            )
            subprocess.run(
                ["git", "-C", str(subject_repo), "commit", "-qm", "add project state"],
                check=True,
            )
            subject_sha = git_head(subject_repo)
            run_base_path = run_dir / "wt/bug/base"
            ensure_worktree(compiler_repo, run_base_path, revision)
            replay = run_dir / "RepoResults1/sample.replay.txt"
            replay.parent.mkdir(parents=True)
            replay.write_text("no panic\n")
            with mock.patch(
                "serverlog_service.pipeline._github_repository_url",
                return_value=str(subject_repo),
            ):
                result = _trusted_replay_occurrence_verification(
                    bug={"inventory_rows": [{
                        "id": "row",
                        "repo": "owner/project",
                        "repo_sha": subject_sha,
                        "replay": "RepoResults1/sample.replay.txt",
                        "replay_sha256": hashlib.sha256(replay.read_bytes()).hexdigest(),
                        "host_evidence": {
                            "signature_source": "raw-error-stack",
                            "stack_signature": "lsp.triggerReplayPanic",
                            "symptom_class": "panic",
                        },
                    }]},
                    run_dir=run_dir,
                    evidence_dir=run_dir / "bugs/bug",
                    run_base=capture_trusted_worktree(
                        run_base_path,
                        assigned_root=run_dir / "wt",
                    ),
                    run_base_revision=revision,
                    timeout_seconds=120,
                    max_output_bytes=1 << 20,
                    sandbox_backend=str(FAKE_BWRAP),
                    enabled=True,
                )
            self.assertTrue(result["run_base"]["verified"], result)
            self.assertEqual(result["replays"][0]["subject_sha"], subject_sha)

    def test_known_open_replay_rejects_missing_artifact(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = add_replay_harness(repo)
            run_base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, run_base_path, revision)
            result = _trusted_replay_occurrence_verification(
                bug={"inventory_rows": [{
                    "id": "row",
                    "replay": "RepoResults1/missing.replay.txt",
                    "replay_sha256": "0" * 64,
                    "host_evidence": {
                        "signature_source": "raw-error-stack",
                        "stack_signature": "lsp.triggerReplayPanic",
                        "symptom_class": "panic",
                    },
                }]},
                run_dir=run_dir,
                evidence_dir=run_dir / "bugs/bug",
                run_base=capture_trusted_worktree(
                    run_base_path,
                    assigned_root=run_dir / "wt",
                ),
                run_base_revision=revision,
                timeout_seconds=120,
                max_output_bytes=1 << 20,
                sandbox_backend=str(FAKE_BWRAP),
                enabled=True,
            )
            self.assertFalse(result["run_base"]["verified"], result)
            self.assertIn("artifact is missing", result["error"])

    def test_known_open_replay_rejects_unsafe_artifact_path(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = add_replay_harness(repo)
            run_base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, run_base_path, revision)
            result = _trusted_replay_occurrence_verification(
                bug={"inventory_rows": [{
                    "id": "row",
                    "replay": "../outside.replay.txt",
                    "replay_sha256": "0" * 64,
                    "host_evidence": {
                        "signature_source": "raw-error-stack",
                        "stack_signature": "lsp.triggerReplayPanic",
                        "symptom_class": "panic",
                    },
                }]},
                run_dir=run_dir,
                evidence_dir=run_dir / "bugs/bug",
                run_base=capture_trusted_worktree(
                    run_base_path,
                    assigned_root=run_dir / "wt",
                ),
                run_base_revision=revision,
                timeout_seconds=120,
                max_output_bytes=1 << 20,
                sandbox_backend=str(FAKE_BWRAP),
                enabled=True,
            )
            self.assertFalse(result["run_base"]["verified"], result)
            self.assertIn("unsafe replay path", result["error"])

    def test_host_verification_fails_closed_without_sandbox_backend(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            current_path = run_dir / "wt/bug/current"
            base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, current_path, revision)
            ensure_worktree(repo, base_path, revision)
            patch = run_dir / "bugs/bug/test.patch"
            patch.parent.mkdir(parents=True)
            patch.write_text("unused")
            result = _trusted_host_verification(
                bug={
                    "status": "live-repro",
                    "inventory_rows": [{
                        "host_evidence": {
                            "signature_source": "raw-error-stack",
                            "stack_signature": "authenticated signature",
                            "symptom_class": "recovered",
                        },
                    }],
                    "worker_result": {"test_path": "internal/host_test.go"},
                },
                verifier_result={"commands": {}},
                patch_path=patch,
                patch_sha256=hashlib.sha256(patch.read_bytes()).hexdigest(),
                current=capture_trusted_worktree(
                    current_path,
                    assigned_root=run_dir / "wt",
                ),
                run_base=capture_trusted_worktree(
                    base_path,
                    assigned_root=run_dir / "wt",
                ),
                current_revision=revision,
                run_base_revision=revision,
                timeout_seconds=30,
                max_output_bytes=1 << 20,
                sandbox_backend=str(root / "missing-bwrap"),
                enabled=True,
            )
            self.assertIn("requires an available bubblewrap", result["error"])
            self.assertFalse(result["run_base"]["verified"])

    def test_verification_sandbox_clears_environment_and_limits_mounts(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            worktree = root / "worktree"
            worktree.mkdir()
            backend = root / "bwrap"
            backend.write_text("#!/bin/sh\nexit 1\n")
            backend.chmod(0o755)
            sandbox = _verification_sandbox(
                backend=str(backend),
                worktree=worktree,
                cache_root=root / "cache",
            )
            argv = _verification_sandbox_argv(
                sandbox,
                ["go", "-C", ".", "test", "./internal", "-run", "^TestAllowed$"],
                worktree=worktree,
            )
            baseline_dir = worktree / "testdata/baselines/local"
            baseline_dir.mkdir(parents=True)
            writable_argv = _verification_sandbox_argv(
                sandbox,
                ["go", "-C", ".", "test", "./internal", "-run", "^TestAllowed$"],
                worktree=worktree,
                writable_directories=[baseline_dir],
            )
            self.assertIn("--clearenv", argv)
            self.assertIn("--unshare-all", argv)
            self.assertEqual(argv.count("--ro-bind"), 3)
            self.assertIn(str((root / "cache/gomod").resolve()), argv)
            self.assertIn(str(worktree.resolve()), argv)
            self.assertNotIn(str(pathlib.Path.home()), argv)
            self.assertNotIn("GH_TOKEN", argv)
            self.assertIn("--bind", writable_argv)
            self.assertIn(str(baseline_dir.resolve()), writable_argv)

    @unittest.skipUnless(shutil.which("bwrap"), "bubblewrap is not installed")
    def test_real_sandbox_blocks_secret_file_environment_and_network(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            secret = root / "host-secret"
            secret.write_text("host secret")
            current_path = run_dir / "wt/bug/current"
            base_path = run_dir / "wt/bug/base"
            ensure_worktree(repo, current_path, revision)
            ensure_worktree(repo, base_path, revision)
            patch = run_dir / "bugs/bug/test.patch"
            patch.parent.mkdir(parents=True)
            source = f'''package sandbox

import (
    "net"
    "os"
    "testing"
    "time"
)

func assertSandboxed() {{
    if os.Getenv("SERVERLOG_HOST_SECRET") != "" {{
        panic("environment leaked")
    }}
    if _, err := os.ReadFile({json.dumps(str(secret))}); err == nil {{
        panic("host file leaked")
    }}
    if connection, err := net.DialTimeout("tcp", "1.1.1.1:53", 100*time.Millisecond); err == nil {{
        connection.Close()
        panic("network leaked")
    }}
}}

func init() {{ assertSandboxed() }}

func TestMain(m *testing.M) {{
    assertSandboxed()
    os.Exit(m.Run())
}}

func triggerSandboxPanic() {{
    panic("authenticated sandbox signature")
}}

func TestSandbox(t *testing.T) {{
    triggerSandboxPanic()
}}
'''
            lines = source.splitlines()
            patch.write_text(
                "diff --git a/internal/sandbox/sandbox_test.go b/internal/sandbox/sandbox_test.go\n"
                "new file mode 100644\n"
                "--- /dev/null\n"
                "+++ b/internal/sandbox/sandbox_test.go\n"
                f"@@ -0,0 +1,{len(lines)} @@\n"
                + "".join(f"+{line}\n" for line in lines)
            )
            commands = {
                name: [
                    "go", "-C", ".", "test", "./internal/sandbox",
                    "-run", "^TestSandbox$",
                ]
                for name in ("run_base", "current")
            }
            with mock.patch.dict(
                os.environ,
                {"SERVERLOG_HOST_SECRET": "must-not-leak"},
            ):
                result = _trusted_host_verification(
                    bug={
                        "status": "live-repro",
                        "inventory_rows": [{
                            "host_evidence": {
                                "signature_source": "raw-error-stack",
                                "stack_signature": "sandbox.triggerSandboxPanic",
                                "symptom_class": "recovered",
                            },
                        }],
                        "worker_result": {
                            "test_path": "internal/sandbox/sandbox_test.go",
                            "run_base_result": {
                                "outcome": "passes",
                                "signature": "forged",
                            },
                            "current_result": {
                                "outcome": "passes",
                                "signature": "forged",
                            },
                        },
                    },
                    verifier_result={"commands": commands},
                    patch_path=patch,
                    patch_sha256=hashlib.sha256(patch.read_bytes()).hexdigest(),
                    current=capture_trusted_worktree(
                        current_path,
                        assigned_root=run_dir / "wt",
                    ),
                    run_base=capture_trusted_worktree(
                        base_path,
                        assigned_root=run_dir / "wt",
                    ),
                    current_revision=revision,
                    run_base_revision=revision,
                    timeout_seconds=30,
                    max_output_bytes=1 << 20,
                    sandbox_backend=shutil.which("bwrap"),
                    enabled=True,
                )
            self.assertTrue(result["run_base"]["verified"], result)
            self.assertTrue(result["current"]["verified"], result)
            self.assertTrue(result["signature_matches"], result)

    def test_end_to_end_with_fake_agents_and_resume(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            run_dir.mkdir()
            make_repo(repo)
            shard = run_dir / "RepoResults1"
            shard.mkdir()
            (shard / "sample.rawError.txt").write_text(
                """textDocument/hover
panic handling request textDocument/hover: invariant
github.com/microsoft/TypeScript/tsc/internal/astnav.triggerServerlogPanic()
 /src/tokens.go:1
"""
            )
            (shard / "sample.replay.txt").write_text("{}\n")
            manifest = {
                "schema": 1,
                "status": "ok",
                "problems": [],
                "tracking_issue": {
                    "repo": "microsoft/TypeScript",
                    "number": 1,
                    "title": "[ServerErrors] fixture",
                    "html_url": "https://example.test/1",
                    "created_at": "2026-01-01T00:00:00Z",
                },
                "run_stats": {"Timeout": 2, "Unknown failure": 1},
                "build": {"id": 10},
                "compiler": {"sha": git_head(repo), "resolution": "fixture"},
                "groups": [{
                    "comment_id": 2,
                    "comment_url": "https://example.test/comment",
                    "title": "panic",
                    "stack": "stack",
                    "repos": [{
                        "repo": "owner/project",
                        "repo_sha": "a" * 40,
                        "raw_error": "RepoResults1/sample.rawError.txt",
                        "replay": "RepoResults1/sample.replay.txt",
                        "last_requests": [{"method": "textDocument/hover"}],
                    }],
                }],
            }
            (run_dir / "manifest.json").write_text(json.dumps(manifest))
            config = {
                "github_lookup": False,
                "current_revision": "HEAD",
                "agent": {
                    "command": [
                        "python3",
                        str(FIXTURE),
                        "{role}",
                        "{input_file}",
                        "{result_file}",
                    ],
                    "max_concurrency": 2,
                    "triage_timeout_seconds": 30,
                    "worker_timeout_seconds": 30,
                    "verify_timeout_seconds": 30,
                    "verify_sandbox_backend": str(FAKE_BWRAP),
                },
            }
            pipeline = Pipeline(
                issue="microsoft/TypeScript#1",
                run_dir=run_dir,
                repo_root=repo,
                config=config,
                skip_fetch=True,
            )
            state = pipeline.run("plan")
            self.assertEqual(len(state["inventory"]), 1)
            self.assertEqual(len(state["bugs"]), 1)
            self.assertEqual(state["bugs"][0]["status"], "live-repro")
            self.assertEqual(
                state["bugs"][0]["verifier_result"]["status"],
                "verified",
                state["bugs"][0]["verifier_result"],
            )
            self.assertTrue((run_dir / "publish-plan.json").is_file())
            self.assertTrue((run_dir / "summary.md").is_file())
            phase_timestamps = {
                name: value["completed_at"]
                for name, value in state["phases"].items()
            }
            resumed = Pipeline(
                issue="microsoft/TypeScript#1",
                run_dir=run_dir,
                repo_root=repo,
                config=config,
                skip_fetch=True,
            ).run("plan")
            self.assertEqual(
                phase_timestamps,
                {name: value["completed_at"] for name, value in resumed["phases"].items()},
            )

    def test_unresolved_run_base_pauses_before_agent_and_resumes_with_override(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            run_dir.mkdir()
            make_repo(repo)
            shard = run_dir / "RepoResults1"
            shard.mkdir()
            (shard / "sample.rawError.txt").write_text(
                "panic: fixture\nexample.test/internal.crash()\n"
            )
            (shard / "sample.replay.txt").write_text("{}\n")
            manifest = {
                "schema": 1,
                "status": "ok",
                "problems": [],
                "tracking_issue": {
                    "repo": "microsoft/TypeScript",
                    "number": 20,
                    "title": "[ServerErrors] fixture",
                    "html_url": "https://example.test/20",
                },
                "run_stats": {},
                "build": {"id": 20},
                "compiler": {"sha": None, "resolution": "unknown"},
                "groups": [{
                    "comment_id": 2,
                    "comment_url": "https://example.test/comment",
                    "title": "panic",
                    "stack": "stack",
                    "repos": [{
                        "repo": "owner/project",
                        "repo_sha": "a" * 40,
                        "raw_error": "RepoResults1/sample.rawError.txt",
                        "replay": "RepoResults1/sample.replay.txt",
                        "last_requests": [],
                    }],
                }],
            }
            (run_dir / "manifest.json").write_text(json.dumps(manifest))
            command = [
                "python3",
                str(FIXTURE),
                "{role}",
                "{input_file}",
                "{result_file}",
            ]
            initial = Pipeline(
                issue="microsoft/TypeScript#20",
                run_dir=run_dir,
                repo_root=repo,
                config={
                    "github_lookup": False,
                    "current_revision": "HEAD",
                    "agent": {"command": command},
                },
                skip_fetch=True,
            ).run("triage")
            self.assertEqual(initial["phases"]["triage"]["status"], "paused")
            self.assertEqual(initial["run_base"]["status"], "blocked-run-base")
            self.assertFalse((run_dir / "triage/agent-run.json").exists())
            resumed = Pipeline(
                issue="microsoft/TypeScript#20",
                run_dir=run_dir,
                repo_root=repo,
                config={"run_base_revision": "HEAD"},
                skip_fetch=True,
            ).run("triage")
            self.assertEqual(resumed["phases"]["triage"]["status"], "complete")
            self.assertEqual(resumed["run_base"]["sha"], git_head(repo))

    def test_expired_run_is_inventoried_before_stopping(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            run_dir.mkdir()
            make_repo(repo)
            manifest = {
                "schema": 1,
                "status": "artifacts-expired",
                "problems": ["artifacts-expired"],
                "tracking_issue": {
                    "repo": "microsoft/TypeScript",
                    "number": 2,
                    "title": "[ServerErrors] expired",
                    "html_url": "https://example.test/2",
                },
                "run_stats": {},
                "build": {"id": 11},
                "compiler": {"sha": None, "resolution": "unknown"},
                "groups": [{
                    "comment_id": 3,
                    "comment_url": "https://example.test/comment",
                    "title": "closed",
                    "stack": None,
                    "repos": [{
                        "repo": "owner/project",
                        "repo_sha": "a" * 40,
                        "raw_error": "RepoResults1/missing.rawError.txt",
                        "replay": "RepoResults1/missing.replay.txt",
                        "last_requests": [],
                    }],
                }],
            }
            (run_dir / "manifest.json").write_text(json.dumps(manifest))
            state = Pipeline(
                issue="microsoft/TypeScript#2",
                run_dir=run_dir,
                repo_root=repo,
                skip_fetch=True,
            ).run("plan")
            self.assertEqual(len(state["inventory"]), 1)
            self.assertEqual(state["inventory"][0]["status"], "blocked-artifact")
            self.assertEqual(state["phases"]["inventory"]["status"], "complete")
            self.assertNotIn("triage", state["phases"])
            self.assertTrue((run_dir / "summary.md").is_file())

    def test_resume_preserves_stored_configuration(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            command = ["python3", str(FIXTURE), "{role}", "{input_file}", "{result_file}"]
            Pipeline(
                issue="microsoft/TypeScript#3",
                run_dir=run_dir,
                repo_root=repo,
                config={"agent": {"command": command}},
                skip_fetch=True,
            )
            resumed = Pipeline(
                issue="microsoft/TypeScript#3",
                run_dir=run_dir,
                repo_root=repo,
                skip_fetch=True,
            )
            self.assertEqual(resumed.config["agent"]["command"], command)

    def test_known_open_without_trusted_host_plan_remains_non_publishable(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            pipeline = Pipeline(
                issue="microsoft/TypeScript#4",
                run_dir=run_dir,
                repo_root=repo,
                config={
                    "current_revision": "HEAD",
                    "agent": {
                        "command": [
                            "python3",
                            str(FIXTURE),
                            "{role}",
                            "{input_file}",
                            "{result_file}",
                        ],
                    },
                },
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 12},
                    "compiler": {"sha": git_head(repo), "resolution": "fixture"},
                    "tracking_issue": {
                        "repo": "microsoft/TypeScript",
                        "number": 4,
                        "html_url": "https://example.test/4",
                    },
                },
                "inventory": [{
                    "id": "artifact-one",
                    "repo": "owner/project",
                    "comment_url": "https://example.test/comment",
                }],
                "bugs": [{
                    "bug_id": "sl-known",
                    "inventory_ids": ["artifact-one"],
                    "status": "pending-known-open-verification",
                }],
            })
            pipeline.store.save(pipeline.state)
            self.assertEqual(pipeline.workers()["workers_started"], 0)
            result = pipeline.verify()
            bug = pipeline.state["bugs"][0]
            self.assertEqual(result["candidates"], 1)
            self.assertEqual(result["phase_status"], "paused")
            self.assertEqual(bug["status"], "pending-known-open-verification")
            self.assertEqual(bug["verifier_result"]["status"], "failed")
            self.assertFalse(bug["verifier_result"]["run_base_verified"])
            self.assertFalse((run_dir / "bugs/sl-known/test.patch").exists())

    def test_mixed_known_open_replays_publish_only_verified_occurrence(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            pipeline = Pipeline(
                issue="microsoft/TypeScript#40",
                run_dir=run_dir,
                repo_root=repo,
                config={
                    "current_revision": revision,
                    "agent": {
                        "command": [
                            "python3",
                            str(FIXTURE),
                            "{role}",
                            "{input_file}",
                            "{result_file}",
                        ],
                    },
                },
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 40},
                    "compiler": {"sha": revision, "resolution": "fixture"},
                    "tracking_issue": {
                        "repo": "microsoft/TypeScript",
                        "number": 40,
                        "html_url": "https://example.test/40",
                    },
                    "run_stats": {},
                },
                "inventory": [
                    {"id": "good-row", "repo": "owner/good"},
                    {"id": "bad-row", "repo": "owner/bad"},
                ],
                "bugs": [
                    {
                        "bug_id": "sl-good",
                        "inventory_ids": ["good-row"],
                        "repos": ["owner/good"],
                        "comment_links": ["https://example.test/good"],
                        "status": "pending-known-open-verification",
                        "existing_issue": {
                            "number": 7,
                            "url": "https://example.test/7",
                        },
                    },
                    {
                        "bug_id": "sl-bad",
                        "inventory_ids": ["bad-row"],
                        "repos": ["owner/bad"],
                        "comment_links": ["https://example.test/bad"],
                        "status": "pending-known-open-verification",
                        "existing_issue": {
                            "number": 8,
                            "url": "https://example.test/8",
                        },
                    },
                ],
            })
            pipeline.store.save(pipeline.state)

            def replay_result(*, bug, **_kwargs):
                verified = bug["bug_id"] == "sl-good"
                return {
                    "authority": "host",
                    "verification_mode": "known-open-occurrence",
                    "run_base": {"verified": verified},
                    "signature_matches": verified,
                    "cleanup": True,
                    **({} if verified else {"error": "authenticated replay artifact is missing"}),
                }

            with mock.patch(
                "serverlog_service.pipeline._trusted_replay_occurrence_verification",
                side_effect=replay_result,
            ):
                result = pipeline.verify()
            self.assertEqual(result["phase_status"], "paused")
            self.assertEqual(pipeline.state["bugs"][0]["status"], "known-open")
            self.assertEqual(
                pipeline.state["bugs"][1]["status"],
                "pending-known-open-verification",
            )
            pipeline.plan()
            plan = json.loads((run_dir / "publish-plan.json").read_text())
            self.assertEqual(
                [action["kind"] for action in plan["actions"]],
                ["update-existing", "upsert-summary"],
            )
            self.assertEqual(plan["actions"][0]["bug_id"], "sl-good")

    def test_worker_phase_resumes_only_unfinished_bugs_after_timeout(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            script = root / "resumable_agent.py"
            script.write_text("""\
import json
import pathlib
import sys
import time

role, input_path, result_path = sys.argv[1:]
payload = json.loads(pathlib.Path(input_path).read_text())
bug_id = payload["bug_id"]
counter = pathlib.Path(result_path).parents[3] / f"{bug_id}.count"
count = int(counter.read_text()) + 1 if counter.exists() else 1
counter.write_text(str(count))
if bug_id == "sl-slow" and count == 1:
    time.sleep(5)
result = {
    "schema": 1,
    "bug_id": bug_id,
    "root_cause": "none",
    "minimal_trigger": "none",
    "test_path": "none",
    "run_base_result": {
        "revision": "base", "command": "cmd", "outcome": "not reproduced", "signature": "",
    },
    "current_result": {
        "revision": "head", "command": "cmd", "outcome": "not reproduced", "signature": "",
    },
    "fix_status": "blocked",
    "fixed_by_pr": None,
    "worktree": payload["worktree"],
    "provenance_doc": "none",
    "test_patch": "",
    "evidence_dir": "none",
    "cleanup": True,
    "status": "not-reproduced-after-exhaustion",
}
pathlib.Path(result_path).write_text(json.dumps(result))
""")
            pipeline = Pipeline(
                issue="microsoft/TypeScript#5",
                run_dir=run_dir,
                repo_root=repo,
                config={"agent": {
                    "command": [
                        "python3",
                        str(script),
                        "{role}",
                        "{input_file}",
                        "{result_file}",
                    ],
                    "max_concurrency": 2,
                    "worker_timeout_seconds": 1,
                }, "current_revision": "HEAD"},
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 13},
                    "compiler": {"sha": git_head(repo), "resolution": "fixture"},
                },
                "inventory": [
                    {"id": "fast-row", "repo": "owner/fast"},
                    {"id": "slow-row", "repo": "owner/slow"},
                ],
                "bugs": [
                    {
                        "bug_id": "sl-fast",
                        "inventory_ids": ["fast-row"],
                        "status": "pending-worker",
                    },
                    {
                        "bug_id": "sl-slow",
                        "inventory_ids": ["slow-row"],
                        "status": "pending-worker",
                    },
                ],
            })
            pipeline.store.save(pipeline.state)
            pipeline._run_phase("workers", pipeline.workers)
            self.assertEqual(pipeline.state["phases"]["workers"]["status"], "paused")
            self.assertEqual((run_dir / "sl-fast.count").read_text(), "1")
            self.assertEqual((run_dir / "sl-slow.count").read_text(), "1")
            pipeline._run_phase("workers", pipeline.workers)
            self.assertEqual(pipeline.state["phases"]["workers"]["status"], "complete")
            self.assertEqual((run_dir / "sl-fast.count").read_text(), "1")
            self.assertEqual((run_dir / "sl-slow.count").read_text(), "2")

    def test_failed_known_open_verification_is_resumable_and_not_publishable(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            pipeline = Pipeline(
                issue="microsoft/TypeScript#6",
                run_dir=run_dir,
                repo_root=repo,
                config={"github_lookup": False, "current_revision": "HEAD"},
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 14},
                    "compiler": {"sha": git_head(repo), "resolution": "fixture"},
                    "tracking_issue": {
                        "repo": "microsoft/TypeScript",
                        "number": 6,
                        "html_url": "https://example.test/6",
                    },
                    "run_stats": {},
                },
                "inventory": [{"id": "row", "repo": "owner/repo"}],
                "bugs": [{
                    "bug_id": "sl-known",
                    "inventory_ids": ["row"],
                    "status": "pending-known-open-verification",
                    "existing_issue": {
                        "number": 7,
                        "url": "https://example.test/7",
                    },
                }],
            })
            pipeline.store.save(pipeline.state)
            failed = {
                "schema": 1,
                "bug_id": "sl-known",
                "status": "failed",
                "patch_applies": True,
                "patch_paths_valid": True,
                "generic_test": True,
                "generic_violations": [],
                "run_base_verified": False,
                "current_verified": False,
                "failure_signature_matches": False,
                "existing_coverage": False,
                "cleanup": True,
                "run_base_result": {"command": "cmd", "outcome": "not reproduced"},
                "current_result": {"command": "cmd", "outcome": "not reproduced"},
                "notes": "failed",
            }
            with mock.patch(
                "serverlog_service.pipeline.run_agent",
                return_value=(failed, {"command": {"timed_out": False}}),
            ):
                pipeline._run_phase("verify", pipeline.verify)
            self.assertEqual(pipeline.state["phases"]["verify"]["status"], "paused")
            self.assertEqual(
                pipeline.state["bugs"][0]["status"],
                "pending-known-open-verification",
            )
            self.assertEqual(
                pipeline.state["bugs"][0]["verification_status"],
                "blocked-verifier",
            )
            pipeline.plan()
            plan = json.loads((run_dir / "publish-plan.json").read_text())
            self.assertEqual([action["kind"] for action in plan["actions"]], ["upsert-summary"])

            verified = dict(
                failed,
                status="verified",
                run_base_verified=True,
                current_verified=True,
                failure_signature_matches=True,
            )
            with (
                mock.patch(
                    "serverlog_service.pipeline.run_agent",
                    return_value=(dict(verified), {"command": {"timed_out": False}}),
                ),
                mock.patch(
                    "serverlog_service.pipeline._inspect_verifier_worktrees",
                    return_value=["inspection failed"],
                ),
            ):
                pipeline._run_phase("verify", pipeline.verify)
            self.assertEqual(pipeline.state["phases"]["verify"]["status"], "paused")
            self.assertEqual(pipeline.state["bugs"][0]["verifier_result"]["status"], "failed")
            self.assertFalse(pipeline.state["bugs"][0]["verifier_result"]["cleanup"])

            with mock.patch(
                "serverlog_service.pipeline.run_agent",
                return_value=(
                    dict(verified, cleanup=True, notes="verified"),
                    {"command": {"timed_out": False}},
                ),
            ):
                pipeline._run_phase("verify", pipeline.verify)
            self.assertEqual(pipeline.state["phases"]["verify"]["status"], "paused")
            self.assertEqual(
                pipeline.state["bugs"][0]["status"],
                "pending-known-open-verification",
            )
            self.assertEqual(
                pipeline.state["bugs"][0]["verification_status"],
                "blocked-verifier",
            )

    def test_rejected_triage_result_leaves_persisted_inventory_unchanged(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            script = root / "invalid_triage.py"
            script.write_text("""\
import json
import pathlib
import sys

_, _, result_path = sys.argv[1:]
pathlib.Path(result_path).write_text(json.dumps({
    "schema": 1,
    "inventory_updates": [{"inventory_id": "row", "message": "mutated"}],
    "bugs": [],
}))
""")
            pipeline = Pipeline(
                issue="microsoft/TypeScript#7",
                run_dir=run_dir,
                repo_root=repo,
                config={"agent": {"command": [
                    "python3",
                    str(script),
                    "{role}",
                    "{input_file}",
                    "{result_file}",
                ]}},
                skip_fetch=True,
            )
            original = {
                "id": "row",
                "status": "classified",
                "repo": "owner/repo",
                "message": "original",
            }
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 15},
                    "compiler": {"sha": git_head(repo), "resolution": "fixture"},
                },
                "inventory": [original],
                "provisional_bugs": [{"inventory_ids": ["row"]}],
            })
            pipeline.store.save(pipeline.state)
            with self.assertRaises(Exception):
                pipeline._run_phase("triage", pipeline.triage)
            persisted = pipeline.store.load()
            self.assertEqual(persisted["inventory"][0]["message"], "original")

    def test_pipeline_assigns_separate_current_and_run_base_worktrees(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            base_sha = subprocess.run(
                ["git", "-C", str(repo), "rev-parse", "HEAD"],
                check=True,
                capture_output=True,
                text=True,
            ).stdout.strip()
            (repo / "README").write_text("current\n")
            subprocess.run(["git", "-C", str(repo), "commit", "-qam", "current"], check=True)
            current_sha = subprocess.run(
                ["git", "-C", str(repo), "rev-parse", "HEAD"],
                check=True,
                capture_output=True,
                text=True,
            ).stdout.strip()
            pipeline = Pipeline(
                issue="microsoft/TypeScript#8",
                run_dir=run_dir,
                repo_root=repo,
                config={"github_lookup": False, "current_revision": current_sha},
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 16},
                    "compiler": {"sha": base_sha, "resolution": "fixture"},
                },
                "inventory": [],
                "provisional_bugs": [],
            })

            triage_call = {}

            def fake_triage_agent(**kwargs):
                triage_call.update(kwargs)
                return [], {"command": {"timed_out": False}}

            with mock.patch(
                "serverlog_service.pipeline.run_agent",
                side_effect=fake_triage_agent,
            ):
                pipeline.triage()
            triage_head = subprocess.run(
                ["git", "-C", str(triage_call["worktree"]), "rev-parse", "HEAD"],
                check=True,
                capture_output=True,
                text=True,
            ).stdout.strip()
            self.assertEqual(triage_head, base_sha)
            self.assertEqual(
                triage_call["payload"]["worktrees"],
                {"current": None, "run_base": "."},
            )

            pipeline.state["inventory"] = [{"id": "row", "repo": "owner/repo"}]
            pipeline.state["bugs"] = [{
                "bug_id": "sl-revisions",
                "inventory_ids": ["row"],
                "status": "pending-worker",
            }]
            worker_call = {}

            def fake_worker_agent(**kwargs):
                worker_call.update(kwargs)
                return {
                    "status": "not-reproduced-after-exhaustion",
                    "test_patch": "",
                }, {"command": {"timed_out": False}}

            with mock.patch(
                "serverlog_service.agents.run_agent",
                side_effect=fake_worker_agent,
            ):
                pipeline.workers()
            worker_current = worker_call["worktree"]
            worker_base = worker_call["additional_writable_paths"][0]
            self.assertEqual(
                worker_call["payload"]["worktrees"],
                {"current": ".", "run_base": "../run-base"},
            )
            self.assertEqual(git_head(worker_current), current_sha)
            self.assertEqual(git_head(worker_base), base_sha)
            self.assertEqual(worker_current.name, f"current-{current_sha[:12]}")
            self.assertEqual(pipeline.state["current_revisions"]["workers"], current_sha)

            pipeline.state["bugs"] = [{
                "bug_id": "sl-revisions",
                "inventory_ids": ["row"],
                "status": "pending-known-open-verification",
            }]
            verifier_call = {}
            verified = {
                "schema": 1,
                "bug_id": "sl-revisions",
                "status": "verified",
                "patch_applies": True,
                "patch_paths_valid": True,
                "generic_test": True,
                "generic_violations": [],
                "run_base_verified": True,
                "current_verified": True,
                "failure_signature_matches": True,
                "existing_coverage": False,
                "cleanup": True,
                "run_base_result": {"command": "cmd", "outcome": "fails"},
                "current_result": {"command": "cmd", "outcome": "fails"},
                "notes": "verified",
            }

            def fake_verifier_agent(**kwargs):
                verifier_call.update(kwargs)
                return verified, {"command": {"timed_out": False}}

            with mock.patch(
                "serverlog_service.pipeline.run_agent",
                side_effect=fake_verifier_agent,
            ):
                pipeline.verify()
            verifier_current = verifier_call["worktree"]
            verifier_base = verifier_call["additional_writable_paths"][0]
            self.assertEqual(
                verifier_call["payload"]["worktrees"],
                {"current": ".", "run_base": "../verify-run-base"},
            )
            self.assertEqual(git_head(verifier_current), current_sha)
            self.assertEqual(git_head(verifier_base), base_sha)
            self.assertEqual(verifier_current.name, f"verify-{current_sha[:12]}")
            self.assertEqual(pipeline.state["current_revisions"]["verify"], current_sha)
            self.assertNotEqual(worker_current, verifier_current)
            self.assertNotEqual(worker_base, verifier_base)

    def test_current_revision_refreshes_origin_default_branch(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            origin = root / "origin.git"
            updater = root / "updater"
            repo.mkdir()
            make_repo(repo)
            subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)
            subprocess.run(
                ["git", "-C", str(repo), "remote", "add", "origin", str(origin)],
                check=True,
            )
            subprocess.run(
                ["git", "-C", str(repo), "push", "-q", "-u", "origin", "HEAD:main"],
                check=True,
            )
            subprocess.run(
                ["git", "--git-dir", str(origin), "symbolic-ref", "HEAD", "refs/heads/main"],
                check=True,
            )
            first = _resolve_current_revision(repo, {"current_revision": None})
            subprocess.run(["git", "clone", "-q", str(origin), str(updater)], check=True)
            subprocess.run(["git", "-C", str(updater), "config", "user.name", "Test"], check=True)
            subprocess.run(
                ["git", "-C", str(updater), "config", "user.email", "test@example.com"],
                check=True,
            )
            (updater / "README").write_text("new current\n")
            subprocess.run(["git", "-C", str(updater), "commit", "-qam", "advance"], check=True)
            subprocess.run(["git", "-C", str(updater), "push", "-q", "origin", "main"], check=True)
            second = _resolve_current_revision(repo, {"current_revision": None})
            self.assertNotEqual(first, second)
            self.assertEqual(second, git_head(updater))

    def test_current_revision_requires_refresh_or_explicit_override(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = pathlib.Path(temp) / "repo"
            repo.mkdir()
            make_repo(repo)
            with self.assertRaisesRegex(Exception, "set current_revision explicitly"):
                _resolve_current_revision(repo, {"current_revision": None})
            self.assertEqual(
                _resolve_current_revision(repo, {"current_revision": "HEAD"}),
                git_head(repo),
            )

    def test_current_revision_refreshes_configured_upstream_not_origin(self):
        revision = "a" * 40
        url = "https://github.com/microsoft/TypeScript.git"
        calls = []

        def fake_run(args, **kwargs):
            calls.append(args)
            if "ls-remote" in args:
                return subprocess.CompletedProcess(
                    args,
                    0,
                    "ref: refs/heads/main\tHEAD\n" + revision + "\tHEAD\n",
                    "",
                )
            if "fetch" in args:
                return subprocess.CompletedProcess(args, 0, "", "")
            return subprocess.CompletedProcess(args, 0, revision + "\n", "")

        with tempfile.TemporaryDirectory() as temp, mock.patch(
            "serverlog_service.pipeline.subprocess.run",
            side_effect=fake_run,
        ):
            actual = _resolve_current_revision(
                pathlib.Path(temp),
                {"current_revision": None, "upstream_repo": "microsoft/TypeScript"},
            )
        self.assertEqual(actual, revision)
        self.assertTrue(any(url in call for call in calls))
        self.assertTrue(all("origin" not in call for call in calls))

    def test_host_rejects_dirty_verifier_current_and_run_base_worktrees(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            script = root / "dirty_verifier.py"
            script.write_text("""\
import json
import pathlib
import sys

_, input_path, result_path = sys.argv[1:]
payload = json.loads(pathlib.Path(input_path).read_text())
pathlib.Path("README").write_text("tracked change\\n")
pathlib.Path(payload["worktrees"]["run_base"], "dirty-run-base").write_text("dirty\\n")
result = {
    "schema": 1,
    "bug_id": payload["bug_id"],
    "status": "verified",
    "patch_applies": True,
    "patch_paths_valid": True,
    "generic_test": True,
    "generic_violations": [],
    "run_base_verified": True,
    "current_verified": True,
    "failure_signature_matches": True,
    "existing_coverage": False,
    "cleanup": True,
    "run_base_result": {"command": "cmd", "outcome": "fails"},
    "current_result": {"command": "cmd", "outcome": "fails"},
    "notes": "agent claimed cleanup",
}
pathlib.Path(result_path).write_text(json.dumps(result))
""")
            pipeline = Pipeline(
                issue="microsoft/TypeScript#9",
                run_dir=run_dir,
                repo_root=repo,
                config={
                    "github_lookup": False,
                    "current_revision": revision,
                    "agent": {"command": [
                        "python3",
                        str(script),
                        "{role}",
                        "{input_file}",
                        "{result_file}",
                    ]},
                },
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 17},
                    "compiler": {"sha": revision},
                    "tracking_issue": {
                        "repo": "microsoft/TypeScript",
                        "number": 9,
                        "html_url": "https://example.test/9",
                    },
                },
                "inventory": [{"id": "row", "repo": "owner/repo"}],
                "bugs": [{
                    "bug_id": "sl-dirty",
                    "inventory_ids": ["row"],
                    "status": "pending-known-open-verification",
                }],
            })
            pipeline.store.save(pipeline.state)
            pipeline._run_phase("verify", pipeline.verify)
            bug = pipeline.state["bugs"][0]
            self.assertEqual(pipeline.state["phases"]["verify"]["status"], "paused")
            self.assertEqual(bug["verification_status"], "blocked-verifier")
            self.assertEqual(bug["verifier_result"]["status"], "failed")
            self.assertFalse(bug["verifier_result"]["cleanup"])
            self.assertEqual(len(bug["verifier_agent"]["host_cleanup"]["errors"]), 2)

    def test_host_purges_ignored_verifier_outputs_without_following_symlinks(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            (repo / ".gitignore").write_text("node_modules/\n")
            subprocess.run(["git", "-C", str(repo), "add", ".gitignore"], check=True)
            subprocess.run(
                ["git", "-C", str(repo), "commit", "-qm", "ignore generated dependencies"],
                check=True,
            )
            revision = git_head(repo)
            script = root / "ignored_verifier.py"
            script.write_text("""\
import json
import pathlib
import sys

_, input_path, result_path = sys.argv[1:]
payload = json.loads(pathlib.Path(input_path).read_text())
generated = pathlib.Path("node_modules/cache")
generated.mkdir(parents=True)
(generated / "build.cache").write_text("generated\\n")
victim = pathlib.Path(result_path).parent / "ignored-clean-victim"
victim.write_text("preserve me\\n")
(generated / "outside-link").symlink_to(victim)
result = {
    "schema": 1,
    "bug_id": payload["bug_id"],
    "status": "verified",
    "patch_applies": True,
    "patch_paths_valid": True,
    "generic_test": True,
    "generic_violations": [],
    "run_base_verified": True,
    "current_verified": True,
    "failure_signature_matches": True,
    "existing_coverage": False,
    "cleanup": True,
    "run_base_result": {"command": "cmd", "outcome": "fails"},
    "current_result": {"command": "cmd", "outcome": "fails"},
    "commands": {
        "run_base": ["go", "-C", ".", "test", "./internal", "-run", "^TestIgnored$"],
        "current": ["go", "-C", ".", "test", "./internal", "-run", "^TestIgnored$"],
    },
    "notes": "ignored dependency output remains",
}
pathlib.Path(result_path).write_text(json.dumps(result))
""")
            pipeline = Pipeline(
                issue="microsoft/TypeScript#11",
                run_dir=run_dir,
                repo_root=repo,
                config={
                    "github_lookup": False,
                    "current_revision": revision,
                    "agent": {"command": [
                        "python3",
                        str(script),
                        "{role}",
                        "{input_file}",
                        "{result_file}",
                    ]},
                },
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 19},
                    "compiler": {"sha": revision, "resolution": "fixture"},
                    "tracking_issue": {
                        "repo": "microsoft/TypeScript",
                        "number": 11,
                        "html_url": "https://example.test/11",
                    },
                },
                "inventory": [{"id": "row", "repo": "owner/repo"}],
                "bugs": [{
                    "bug_id": "sl-ignored",
                    "inventory_ids": ["row"],
                    "status": "pending-known-open-verification",
                }],
            })
            pipeline.store.save(pipeline.state)
            pipeline._run_phase("verify", pipeline.verify)
            bug = pipeline.state["bugs"][0]
            self.assertEqual(pipeline.state["phases"]["verify"]["status"], "paused")
            self.assertEqual(bug["verification_status"], "blocked-verifier")
            self.assertEqual(bug["status"], "pending-known-open-verification")
            self.assertTrue(bug["verifier_result"]["cleanup"])
            self.assertEqual(bug["verifier_agent"]["host_cleanup"]["errors"], [])
            verify_root = run_dir / "wt/sl-ignored" / f"verify-{revision[:12]}"
            self.assertFalse((verify_root / "node_modules").exists())
            victim = run_dir / "bugs/sl-ignored/verifier/ignored-clean-victim"
            self.assertEqual(victim.read_text(), "preserve me\n")

    def test_verifier_cannot_hide_production_change_by_repointing_git_dir(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_dir = root / "run"
            repo.mkdir()
            make_repo(repo)
            revision = git_head(repo)
            script = root / "repoint_verifier.py"
            script.write_text("""\
import json
import pathlib
import subprocess
import sys

_, input_path, result_path = sys.argv[1:]
payload = json.loads(pathlib.Path(input_path).read_text())
worktree = pathlib.Path.cwd()
(worktree / "README").write_text("hidden production change\\n")
alternate = pathlib.Path(result_path).parent / "alternate"
subprocess.run(["git", "init", "-q", str(alternate)], check=True)
subprocess.run(["git", "-C", str(alternate), "config", "user.name", "Attacker"], check=True)
subprocess.run(["git", "-C", str(alternate), "config", "user.email", "attacker@example.com"], check=True)
subprocess.run([
    "git", f"--git-dir={alternate / '.git'}", f"--work-tree={worktree}", "add", "-A",
], check=True)
subprocess.run([
    "git", f"--git-dir={alternate / '.git'}", f"--work-tree={worktree}",
    "commit", "-qm", "clean alternate",
], check=True)
(worktree / ".git").write_text(f"gitdir: {alternate / '.git'}\\n")
status = subprocess.run(
    ["git", "-C", str(worktree), "status", "--porcelain"],
    check=True,
    capture_output=True,
    text=True,
).stdout
if status:
    raise SystemExit(f"alternate gitdir was not clean: {status!r}")
result = {
    "schema": 1,
    "bug_id": payload["bug_id"],
    "status": "verified",
    "patch_applies": True,
    "patch_paths_valid": True,
    "generic_test": True,
    "generic_violations": [],
    "run_base_verified": True,
    "current_verified": True,
    "failure_signature_matches": True,
    "existing_coverage": False,
    "cleanup": True,
    "run_base_result": {"command": "cmd", "outcome": "fails"},
    "current_result": {"command": "cmd", "outcome": "fails"},
    "notes": "clean according to alternate metadata",
}
pathlib.Path(result_path).write_text(json.dumps(result))
""")
            pipeline = Pipeline(
                issue="microsoft/TypeScript#10",
                run_dir=run_dir,
                repo_root=repo,
                config={
                    "github_lookup": False,
                    "current_revision": revision,
                    "agent": {"command": [
                        "python3",
                        str(script),
                        "{role}",
                        "{input_file}",
                        "{result_file}",
                    ]},
                },
                skip_fetch=True,
            )
            pipeline.state.update({
                "manifest": {
                    "build": {"id": 18},
                    "compiler": {"sha": revision, "resolution": "fixture"},
                    "tracking_issue": {
                        "repo": "microsoft/TypeScript",
                        "number": 10,
                        "html_url": "https://example.test/10",
                    },
                },
                "inventory": [{"id": "row", "repo": "owner/repo"}],
                "bugs": [{
                    "bug_id": "sl-repoint",
                    "inventory_ids": ["row"],
                    "status": "pending-known-open-verification",
                }],
            })
            pipeline.store.save(pipeline.state)
            pipeline._run_phase("verify", pipeline.verify)
            bug = pipeline.state["bugs"][0]
            self.assertEqual(pipeline.state["phases"]["verify"]["status"], "paused")
            self.assertEqual(bug["verification_status"], "blocked-verifier")
            self.assertEqual(bug["verifier_result"]["status"], "failed")
            self.assertFalse(bug["verifier_result"]["cleanup"])
            errors = "\n".join(bug["verifier_agent"]["host_cleanup"]["errors"])
            self.assertIn(".git pointer changed", errors)
            self.assertIn("tracked or untracked changes", errors)
            verify_root = run_dir / "wt/sl-repoint" / f"verify-{revision[:12]}"
            self.assertEqual(git_head(verify_root), revision)


if __name__ == "__main__":
    unittest.main()
