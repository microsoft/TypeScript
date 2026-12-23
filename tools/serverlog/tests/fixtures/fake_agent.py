#!/usr/bin/env python3

import json
import pathlib
import sys


def main() -> None:
    role, input_path, result_path = sys.argv[1:]
    payload = json.loads(pathlib.Path(input_path).read_text())
    if role == "triage":
        bugs = []
        for cluster in payload["provisional_bugs"]:
            rows = cluster["inventory_ids"]
            first = next(row for row in payload["inventory"] if row["id"] == rows[0])
            bugs.append({
                "identity_material": cluster["identity_material"],
                "inventory_ids": rows,
                "stack_signature": first.get("stack_signature", ""),
                "symptom_class": first.get("symptom_class", "unknown"),
                "message": first.get("message", ""),
                "trigger_request": first.get("reported_method", "unknown"),
                "needs_race": False,
                "needs_node_modules": False,
                "needs_mid_edit": False,
                "repro_harness": "fourslash",
                "root_cause_hypothesis": "Synthetic parser invariant violation.",
                "status": "pending-worker",
            })
        result = {"schema": 1, "inventory_updates": [], "bugs": bugs}
    elif role == "worker":
        bug_dir = pathlib.Path(payload["workspace"]["outputs"])
        bug_dir.mkdir(parents=True, exist_ok=True)
        (bug_dir / "BUG.md").write_text("Synthetic provenance.\n")
        evidence_dir = bug_dir / "evidence"
        evidence_dir.mkdir(exist_ok=True)
        (evidence_dir / "run-base.log").write_text("Synthetic evidence.\n")
        patch = """diff --git a/internal/astnav/serverlog_regression_test.go b/internal/astnav/serverlog_regression_test.go
new file mode 100644
index 0000000..1fba6aa
--- /dev/null
+++ b/internal/astnav/serverlog_regression_test.go
@@ -0,0 +1,11 @@
+package astnav
+
+import "testing"
+
+func triggerServerlogPanic() {
+    panic("synthetic serverlog panic")
+}
+
+func TestServerlogRegression(t *testing.T) {
+    triggerServerlogPanic()
+}
"""
        result = {
            "schema": 1,
            "bug_id": payload["bug_id"],
            "root_cause": "A parser invariant is violated by a malformed token.",
            "minimal_trigger": "const value = <div;",
            "test_path": "internal/astnav/serverlog_regression_test.go",
            "run_base_result": {
                "revision": payload.get("run_base_sha") or "base",
                "command": "go test ./internal",
                "outcome": "fails",
                "signature": "parser invariant",
            },
            "current_result": {
                "revision": "HEAD",
                "command": "go test ./internal",
                "outcome": "fails",
                "signature": "parser invariant",
            },
            "fix_status": "live",
            "fixed_by_pr": None,
            "worktree": payload["worktree"],
            "provenance_doc": str(bug_dir / "BUG.md"),
            "test_patch": patch,
            "evidence_dir": str(evidence_dir),
            "cleanup": True,
            "status": "live-repro",
        }
    elif role == "verify":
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
            "run_base_result": {"command": "go test ./internal", "outcome": "fails"},
            "current_result": {"command": "go test ./internal", "outcome": "fails"},
            "commands": {
                "run_base": [
                    "go", "-C", ".", "test", "./internal/astnav",
                    "-run", "^TestServerlogRegression$",
                ],
                "current": [
                    "go", "-C", ".", "test", "./internal/astnav",
                    "-run", "^TestServerlogRegression$",
                ],
            },
            "notes": "Synthetic verifier completed.",
        }
    else:
        raise SystemExit(f"unknown role: {role}")
    path = pathlib.Path(result_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result))


if __name__ == "__main__":
    main()
