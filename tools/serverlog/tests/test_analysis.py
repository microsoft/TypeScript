import json
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.analysis import (  # noqa: E402
    classify_raw_error,
    inventory_from_manifest,
    normalize_frames,
    normalize_failure_stack,
    parse_run_stats,
    provisional_clusters,
    stable_bug_id,
    validate_triage_result,
)
from serverlog_service.common import ValidationError  # noqa: E402

STACK = """textDocument/hover
panic handling request textDocument/hover: invariant failed
runtime/debug.Stack()
    /go/src/runtime/debug/stack.go:26
github.com/microsoft/TypeScript/tsc/internal/lsp.(*Server).recover(0x1)
    /src/tsc/internal/lsp/server.go:1
panic({0x1})
    /go/src/runtime/panic.go:1
github.com/microsoft/TypeScript/tsc/internal/debug.Assert(...)
    /src/tsc/internal/debug/debug.go:1
github.com/microsoft/TypeScript/tsc/internal/astnav.getTokenAtPosition(0x1)
    /src/tsc/internal/astnav/tokens.go:316
github.com/microsoft/TypeScript/tsc/internal/ls.(*LanguageService).ProvideHover(0x1)
    /src/tsc/internal/ls/hover.go:10
"""

UNRECOVERED_PANIC = """panic: invariant failed

goroutine 1 [running]:
github.com/microsoft/TypeScript/tsc/internal/checker.(*Checker).checkSourceFile(0x1)
    /src/tsc/internal/checker/checker.go:1
"""

RUNTIME_FATAL = """fatal error: concurrent map read and map write

goroutine 1 [running]:
github.com/microsoft/TypeScript/tsc/internal/checker.(*Checker).checkSourceFile(0x1)
    /src/tsc/internal/checker/checker.go:1
"""


class AnalysisTests(unittest.TestCase):
    @staticmethod
    def triage_bug(ids):
        return {
            "identity_material": "frame",
            "inventory_ids": ids,
            "stack_signature": "frame",
            "symptom_class": "recovered",
            "message": "panic",
            "trigger_request": "textDocument/hover",
            "needs_race": False,
            "needs_node_modules": False,
            "needs_mid_edit": False,
            "repro_harness": "fourslash",
            "root_cause_hypothesis": "hypothesis",
            "status": "pending-worker",
        }

    def test_parse_run_stats(self):
        body = "| Outcome | Count |\n|---|---|\n| Timeout | 117 |\n| Unknown failure | 20 |"
        self.assertEqual(parse_run_stats(body), {"Timeout": 117, "Unknown failure": 20})

    def test_normalize_frames_drops_runtime_scaffolding(self):
        self.assertEqual(
            normalize_frames(STACK),
            ["astnav.getTokenAtPosition", "ls.LanguageService.ProvideHover"],
        )

    def test_normalize_frames_removes_arguments_with_ellipsis(self):
        text = """
github.com/microsoft/TypeScript/tsc/internal/format.(*formatSpanWorker).processChildNode(0x1, 0x2, ...)
github.com/microsoft/TypeScript/tsc/internal/ls.getReferencedSymbolsForSymbol({0x1, 0x2}, ...)
github.com/microsoft/TypeScript/tsc/internal/tspath.ToRootedFilePath(...)
"""
        self.assertEqual(
            normalize_frames(text),
            [
                "format.formatSpanWorker.processChildNode",
                "ls.getReferencedSymbolsForSymbol",
                "tspath.ToRootedFilePath",
            ],
        )

    def test_normalize_frames_preserves_distinct_closure_numbers(self):
        first = (
            "github.com/microsoft/TypeScript/tsc/internal/checker."
            "(*Checker).check.func15(0x1)\n"
            "    /src/tsc/internal/checker/checker.go:15\n"
        )
        second = first.replace("func15", "func18").replace("checker.go:15", "checker.go:18")
        self.assertNotEqual(normalize_frames(first), normalize_frames(second))

    def test_normalize_frames_uses_only_the_first_goroutine(self):
        text = """\
goroutine 12 [running]:
github.com/microsoft/TypeScript/tsc/internal/checker.first(0x1)
    /src/tsc/internal/checker/checker.go:10
goroutine 13 [running]:
github.com/microsoft/TypeScript/tsc/internal/checker.second(0x1)
    /src/tsc/internal/checker/checker.go:20
"""
        self.assertEqual(normalize_frames(text), ["checker.first"])

    def test_normalize_failure_stack_recognizes_recovered_test_panic(self):
        text = """\
goroutine 12 [running]:
runtime/debug.Stack()
    /go/src/runtime/debug/stack.go:26
github.com/microsoft/TypeScript/tsc/internal/testutil.RecoverAndFail(0x1)
    /src/tsc/internal/testutil/testutil.go:35
github.com/microsoft/TypeScript/tsc/internal/checker.(*Checker).checkSourceFile(0x1)
    /src/tsc/internal/checker/checker.go:40
"""
        kind, frames = normalize_failure_stack(text)
        self.assertEqual(kind, "recovered")
        self.assertIn("checker.Checker.checkSourceFile", frames)

    def test_classifies_panic_classes_and_stackless(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            recovered = root / "recovered.txt"
            recovered.write_text(STACK)
            item = classify_raw_error(recovered, "unknown")
            self.assertEqual(item["symptom_class"], "recovered")
            self.assertEqual(item["status"], "classified")
            self.assertEqual(item["reported_method"], "textDocument/hover")
            self.assertEqual(item["message"], "panic handling request textDocument/hover: invariant failed")
            unrecovered = root / "unrecovered.txt"
            unrecovered.write_text(UNRECOVERED_PANIC)
            item = classify_raw_error(unrecovered, "textDocument/completion")
            self.assertEqual(item["symptom_class"], "panic")
            self.assertEqual(item["status"], "classified")
            self.assertEqual(item["reported_method"], "textDocument/completion")
            self.assertEqual(item["message"], "panic: invariant failed")
            fatal = root / "fatal.txt"
            fatal.write_text(RUNTIME_FATAL)
            item = classify_raw_error(fatal, "unknown")
            self.assertEqual(item["symptom_class"], "fatal")
            self.assertEqual(item["status"], "classified")
            self.assertEqual(item["message"], "fatal error: concurrent map read and map write")
            unrecovered.write_text(UNRECOVERED_PANIC.replace("invariant failed", "invalid path /tmp/input"))
            item = classify_raw_error(unrecovered, "textDocument/completion")
            self.assertEqual(item["reported_method"], "textDocument/completion")
            self.assertEqual(item["message"], "panic: invalid path /tmp/input")
            closed = root / "closed.txt"
            closed.write_text("unknown\nServer connection closed prematurely: undefined\n")
            item = classify_raw_error(closed, "textDocument/completion")
            self.assertEqual(item["symptom_class"], "stackless")
            self.assertEqual(item["status"], "needs-replay")
            self.assertEqual(item["stack_signature"], "")
            self.assertEqual(item["message"], "Server connection closed prematurely: undefined")

    def test_inventory_and_provisional_clusters(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            shard = root / "RepoResults1"
            shard.mkdir()
            for name, text in (("a.rawError.txt", STACK), ("b.rawError.txt", STACK)):
                (shard / name).write_text(text)
                (shard / name.replace("rawError", "replay")).write_text("{}\n")
            manifest = {
                "groups": [{
                    "comment_id": 1,
                    "comment_url": "https://example.test/1",
                    "title": "panic",
                    "stack": "stack",
                    "repos": [
                        {
                            "repo": "owner/a",
                            "repo_sha": "a" * 40,
                            "raw_error": "RepoResults1/a.rawError.txt",
                            "replay": "RepoResults1/a.replay.txt",
                            "last_requests": [{"method": "textDocument/hover"}],
                        },
                        {
                            "repo": "owner/b",
                            "repo_sha": "b" * 40,
                            "raw_error": "RepoResults1/b.rawError.txt",
                            "replay": "RepoResults1/b.replay.txt",
                            "last_requests": [{"method": "textDocument/hover"}],
                        },
                    ],
                }],
            }
            inventory = inventory_from_manifest(manifest, root)
            clusters = provisional_clusters(inventory)
            self.assertEqual(len(inventory), 2)
            self.assertEqual(len(clusters), 1)
            self.assertEqual(len(clusters[0]["inventory_ids"]), 2)

    def test_inventory_rejects_artifacts_not_in_successful_acquisition_manifest(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            shard = root / "RepoResults1"
            shard.mkdir()
            (shard / "a.rawError.txt").write_text(STACK)
            (shard / "a.replay.txt").write_text("{}\n")
            manifest = {
                "artifacts": [],
                "groups": [{
                    "comment_id": 1,
                    "repos": [{
                        "repo": "owner/a",
                        "raw_error": "RepoResults1/a.rawError.txt",
                        "replay": "RepoResults1/a.replay.txt",
                    }],
                }],
            }
            row = inventory_from_manifest(manifest, root)[0]
            self.assertEqual(row["status"], "blocked-artifact")
            self.assertIn("artifact-not-acquired", row["artifact_problems"])

    def test_stackless_rows_are_not_merged(self):
        rows = [
            {"id": "a", "status": "needs-replay", "symptom_class": "stackless", "stack_signature": "", "repo": "a"},
            {"id": "b", "status": "needs-replay", "symptom_class": "stackless", "stack_signature": "", "repo": "b"},
        ]
        self.assertEqual(len(provisional_clusters(rows)), 2)

    def test_triage_result_must_reconcile_every_row(self):
        inventory = [
            {"id": "a", "status": "classified", "repo": "owner/a", "comment_url": "u"},
            {"id": "b", "status": "classified", "repo": "owner/b", "comment_url": "v"},
        ]
        result = {
            "schema": 1,
            "inventory_updates": [],
            "bugs": [self.triage_bug(["a"])],
        }
        with self.assertRaisesRegex(ValidationError, "omitted"):
            validate_triage_result(result, inventory)

    def test_triage_can_mark_a_row_blocked_without_reconciling_it_as_a_bug(self):
        inventory = [{"id": "a", "status": "classified", "repo": "owner/a"}]
        result = {
            "schema": 1,
            "inventory_updates": [{
                "inventory_id": "a",
                "status": "blocked-artifact",
            }],
            "bugs": [],
        }
        updated, bugs = validate_triage_result(result, inventory, return_inventory=True)
        self.assertEqual(updated[0]["status"], "blocked-artifact")
        self.assertEqual(bugs, [])

    def test_triage_validation_is_atomic_on_failure_and_success(self):
        inventory = [
            {"id": "a", "status": "classified", "repo": "owner/a", "message": "original"},
        ]
        failed = {
            "schema": 1,
            "inventory_updates": [{"inventory_id": "a", "message": "changed"}],
            "bugs": [],
        }
        with self.assertRaises(ValidationError):
            validate_triage_result(failed, inventory)
        self.assertEqual(inventory[0]["message"], "original")

        success = {
            "schema": 1,
            "inventory_updates": [{"inventory_id": "a", "message": "changed"}],
            "bugs": [self.triage_bug(["a"])],
        }
        updated, bugs = validate_triage_result(success, inventory, return_inventory=True)
        self.assertEqual(inventory[0]["message"], "original")
        self.assertEqual(updated[0]["message"], "changed")
        self.assertEqual(len(bugs), 1)

    def test_stable_bug_id(self):
        self.assertEqual(stable_bug_id("frame"), stable_bug_id("frame"))
        self.assertNotEqual(stable_bug_id("frame"), stable_bug_id("other"))

    def test_inventory_identity_is_bound_to_run(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            shard = root / "RepoResults1"
            shard.mkdir()
            (shard / "a.rawError.txt").write_text(STACK)
            (shard / "a.replay.txt").write_text("{}\n")
            manifest = {
                "tracking_issue": {"repo": "owner/tracker", "number": 1},
                "build": {"id": 10},
                "compiler": {"sha": "a" * 40},
                "groups": [{
                    "comment_id": 1,
                    "repos": [{
                        "repo": "owner/a",
                        "raw_error": "RepoResults1/a.rawError.txt",
                        "replay": "RepoResults1/a.replay.txt",
                    }],
                }],
            }
            first = inventory_from_manifest(manifest, root)[0]["id"]
            manifest["build"]["id"] = 11
            second = inventory_from_manifest(manifest, root)[0]["id"]
            self.assertNotEqual(first, second)

    def test_triage_schema_rejects_wrong_types_missing_fields_and_enums(self):
        inventory = [{"id": "a", "status": "classified", "repo": "owner/a"}]
        valid = {"schema": 1, "inventory_updates": [], "bugs": [self.triage_bug(["a"])]}
        wrong_type = json.loads(json.dumps(valid))
        wrong_type["bugs"][0]["needs_race"] = "false"
        invalid_enum = json.loads(json.dumps(valid))
        invalid_enum["bugs"][0]["repro_harness"] = "magic"
        missing = json.loads(json.dumps(valid))
        del missing["bugs"][0]["trigger_request"]
        unknown_top = json.loads(json.dumps(valid))
        unknown_top["secret"] = {"large": "field"}
        unknown_update = json.loads(json.dumps(valid))
        unknown_update["inventory_updates"] = [{"inventory_id": "a", "extra": "field"}]
        unknown_bug = json.loads(json.dumps(valid))
        unknown_bug["bugs"][0]["extra"] = "field"
        for result in (
            wrong_type,
            invalid_enum,
            missing,
            unknown_top,
            unknown_update,
            unknown_bug,
        ):
            with self.assertRaises(ValidationError):
                validate_triage_result(result, inventory)


if __name__ == "__main__":
    unittest.main()
