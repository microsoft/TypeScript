from __future__ import annotations

import copy
import hashlib
import json
import logging
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
from typing import Any

from .acquire import acquire
from .agents import (
    TrustedWorktree,
    capture_trusted_worktree,
    ensure_worktree,
    inspect_trusted_worktree,
    merge_config,
    require_clean_worktree,
    run_agent,
    run_workers,
    validate_verifier_result,
)
from .analysis import (
    inventory_from_manifest,
    normalize_failure_stack,
    provisional_clusters,
    run_identity,
    validate_reconciliation,
    validate_triage_result,
)
from .common import (
    ServiceError,
    ValidationError,
    atomic_write_json,
    exclusive_lock,
    read_json,
    resolve_inside,
    run_command,
    sha256_file,
)
from .publishing import (
    GitHubClient,
    _verified_occurrence,
    build_publish_plan,
    deterministic_gate,
    discover_existing,
)
from .reporting import write_reports
from .state import PHASES, StateStore

log = logging.getLogger("serverlog.pipeline")


class Pipeline:
    def __init__(
        self,
        *,
        issue: str,
        run_dir: pathlib.Path,
        repo_root: pathlib.Path,
        config: dict[str, Any] | None = None,
        skip_fetch: bool = False,
    ):
        self.issue = issue
        self.run_dir = run_dir.resolve()
        self.repo_root = repo_root.resolve()
        self.skip_fetch = skip_fetch
        self.store = StateStore(self.run_dir)
        self.run_dir.mkdir(parents=True, exist_ok=True)
        with exclusive_lock(self.run_dir / ".run.lock"):
            if self.store.path.exists():
                self.state = self.store.load()
                if self.state["issue"] != issue:
                    raise ServiceError(
                        f"run directory belongs to {self.state['issue']}, not {issue}"
                    )
                self.config = merge_config(self.state.get("config"), config)
            else:
                self.config = merge_config(config)
                self.state = self.store.create(issue, self.config)

    def run(self, through: str = "plan") -> dict[str, Any]:
        if through not in PHASES[1:6]:
            raise ValidationError(f"invalid terminal phase: {through}")
        with exclusive_lock(self.run_dir / ".run.lock"):
            self.state = self.store.load()
            if self.state.get("config") != self.config:
                self.state["config"] = self.config
                self.store.save(self.state)
            steps = [
                ("acquire", self.acquire),
                ("inventory", self.inventory),
                ("triage", self.triage),
                ("workers", self.workers),
                ("verify", self.verify),
                ("plan", self.plan),
            ]
            for phase, operation in steps:
                verify_is_resumable = (
                    phase == "plan"
                    and self.state["phases"]["verify"].get("status") == "paused"
                )
                if not self.store.phase_complete(self.state, phase) or verify_is_resumable:
                    self._run_phase(phase, operation)
                if phase == through:
                    break
                if (
                    self.state["phases"][phase].get("stop_pipeline")
                    or self.state["phases"][phase].get("status") == "paused"
                ):
                    if phase == "acquire":
                        continue
                    if not (phase == "verify" and through == "plan"):
                        break
            write_reports(self.state, self.run_dir)
        return self.state

    def _run_phase(self, phase: str, operation: Any) -> None:
        self.store.begin_phase(self.state, phase)
        try:
            details = operation() or {}
        except Exception as exc:
            self.store.fail_phase(self.state, phase, str(exc))
            write_reports(self.state, self.run_dir)
            raise
        phase_status = details.pop("phase_status", "complete")
        if phase_status == "paused":
            self.store.pause_phase(self.state, phase, **details)
        else:
            self.store.complete_phase(self.state, phase, **details)

    def acquire(self) -> dict[str, Any]:
        manifest_path = self.run_dir / "manifest.json"
        if self.skip_fetch:
            if not manifest_path.is_file():
                raise ServiceError("--skip-fetch requires <run-dir>/manifest.json")
            manifest = read_json(manifest_path)
            exit_code = 0 if manifest.get("status") == "ok" else 3
        else:
            manifest, exit_code = acquire(self.issue, self.run_dir)
        if exit_code not in (0, 3):
            raise ServiceError(f"artifact acquisition failed with exit code {exit_code}")
        fingerprint = _acquisition_fingerprint(manifest)
        previous_fingerprint = self.state.get("acquisition_fingerprint")
        if previous_fingerprint is None and self.state.get("manifest"):
            previous_fingerprint = _acquisition_fingerprint(self.state["manifest"])
        if previous_fingerprint is not None and previous_fingerprint != fingerprint:
            self._discard_stale_publication_outputs()
            for phase in ("inventory", "triage", "workers", "verify", "plan"):
                self.state.get("phases", {}).pop(phase, None)
            self.state.update({
                "inventory": [],
                "provisional_bugs": [],
                "bugs": [],
            })
            for key in (
                "publish_plan_sha256",
                "publication_bundle_sha256",
                "publication_created_at",
                "publish_results",
            ):
                self.state.pop(key, None)
            for name in (
                "bugs.json",
                "publish-plan.json",
                "bundle-manifest.json",
                "publish-plan.sha256",
                "publication-bundle.sha256",
                "publish-results.json",
                "test.patch",
            ):
                (self.run_dir / name).unlink(missing_ok=True)
        self.state["acquisition_fingerprint"] = fingerprint
        self.state["manifest"] = manifest
        self.state["run_identity"] = run_identity(manifest)
        source_identity = _source_workflow_identity()
        if source_identity:
            self.state["source_workflow"] = source_identity
        self.state["manifest_path"] = str(manifest_path)
        warnings = _log_warnings(self.run_dir / "fetch.log")
        self.state["fetch_warnings"] = warnings
        self.store.save(self.state)
        return {
            "manifest_status": manifest.get("status"),
            "exit_code": exit_code,
            "phase_status": "paused" if exit_code == 3 else "complete",
        }

    def _discard_stale_publication_outputs(self) -> None:
        bugs_root = self.run_dir / "bugs"
        if bugs_root.is_symlink():
            raise ServiceError(f"bug output root is not a trusted directory: {bugs_root}")
        if not bugs_root.exists():
            return
        if not bugs_root.is_dir():
            raise ServiceError(f"bug output root is not a trusted directory: {bugs_root}")
        for bug in self.state.get("bugs", []):
            bug_id = bug.get("bug_id") if isinstance(bug, dict) else None
            if not isinstance(bug_id, str) or re.fullmatch(r"sl-[0-9a-f]{12}", bug_id) is None:
                continue
            bug_dir = bugs_root / bug_id
            if bug_dir.is_symlink():
                raise ServiceError(f"bug output is not a trusted directory: {bug_dir}")
            if not bug_dir.exists():
                continue
            if not bug_dir.is_dir():
                raise ServiceError(f"bug output is not a trusted directory: {bug_dir}")
            stale = [bug_dir / "issue.md", bug_dir / "test.patch"]
            stale.extend(bug_dir.glob("occurrence-build-*.md"))
            for path in stale:
                if path.exists() or path.is_symlink():
                    if path.is_dir() and not path.is_symlink():
                        raise ServiceError(f"unexpected directory in bug output: {path}")
                    path.unlink()

    def inventory(self) -> dict[str, Any]:
        manifest = self.state.get("manifest") or read_json(self.run_dir / "manifest.json")
        inventory = inventory_from_manifest(manifest, self.run_dir)
        provisional = provisional_clusters(inventory)
        self.state["inventory"] = inventory
        self.state["provisional_bugs"] = provisional
        self.store.save(self.state)
        return {
            "artifact_rows": len(inventory),
            "blocked_rows": sum(row["status"] == "blocked-artifact" for row in inventory),
            "provisional_bugs": len(provisional),
            "stop_pipeline": not provisional,
        }

    def triage(self) -> dict[str, Any]:
        triage_dir = self.run_dir / "triage"
        worktree = self.run_dir / "wt" / "_triage"
        manifest = self.state["manifest"]
        try:
            run_base_sha, resolution = _resolve_run_base_revision(
                self.repo_root,
                manifest,
                self.config,
            )
        except (ServiceError, ValidationError) as exc:
            self.state["run_base"] = {
                "status": "blocked-run-base",
                "error": str(exc),
            }
            self.store.save(self.state)
            return {
                "status": "blocked-run-base",
                "reason": str(exc),
                "phase_status": "paused",
            }
        self.state["run_base"] = {
            "status": "resolved",
            "sha": run_base_sha,
            "resolution": resolution,
        }
        self.store.save(self.state)
        ensure_worktree(self.repo_root, worktree, run_base_sha)
        require_clean_worktree(worktree)
        identity = self.state.get("run_identity") or run_identity(manifest)
        payload = {
            "schema": 1,
            "run_identity": identity,
            "build_id": manifest["build"]["id"],
            "worktree": ".",
            "worktrees": {
                "current": None,
                "run_base": ".",
            },
            "manifest_path": ".serverlog-agent/run-data/manifest.json",
            "compiler": manifest.get("compiler"),
            "inventory": self.state["inventory"],
            "provisional_bugs": self.state["provisional_bugs"],
        }
        candidate_inventory = copy.deepcopy(self.state["inventory"])

        def validate(value: dict[str, Any]) -> list[dict[str, Any]]:
            nonlocal candidate_inventory
            candidate_inventory, bugs = validate_triage_result(
                value,
                self.state["inventory"],
                return_inventory=True,
            )
            return bugs

        result, metadata = run_agent(
            role="triage",
            payload=payload,
            output_dir=triage_dir,
            repo_root=self.repo_root,
            worktree=worktree,
            timeout_seconds=int(self.config["agent"]["triage_timeout_seconds"]),
            config=self.config,
            validator=validate,
            run_root=self.run_dir,
        )
        if result is None:
            if metadata.get("command", {}).get("timed_out"):
                self.state["triage_status"] = "budget-exhausted"
                self.store.save(self.state)
                return {
                    "stop_pipeline": True,
                    "status": "budget-exhausted",
                    "phase_status": "paused",
                }
            raise ServiceError(
                "triage agent failed; see triage/agent-run.json and triage/agent.stderr.log"
            )
        validate_reconciliation(candidate_inventory, result)
        self.state["inventory"] = candidate_inventory
        self.state["bugs"] = result
        self.state["triage_agent"] = metadata
        if self.config.get("github_lookup", True):
            discover_existing(
                self.state["bugs"],
                GitHubClient(self.config["upstream_repo"]),
            )
        for bug in self.state["bugs"]:
            if bug.get("existing_issue"):
                bug["status"] = "pending-known-open-verification"
        self.store.save(self.state)
        return {"distinct_bugs": len(self.state["bugs"])}

    def workers(self) -> dict[str, Any]:
        pending = [
            bug for bug in self.state["bugs"]
            if bug.get("status") in {"pending-worker", "budget-exhausted", "blocked-worker"}
        ]
        if not pending:
            return {"workers_started": 0}
        manifest = self.state["manifest"]
        identity = self.state.get("run_identity") or run_identity(manifest)
        inventory_by_id = {row["id"]: row for row in self.state["inventory"]}

        run_base_sha = self._run_base_sha()
        current_sha = _resolve_current_revision(self.repo_root, self.config)
        self.state.setdefault("current_revisions", {})["workers"] = current_sha
        self.store.save(self.state)

        def payload_factory(
            bug: dict[str, Any],
            worktree: pathlib.Path,
            run_base_worktree: pathlib.Path | None,
        ) -> dict[str, Any]:
            rows = [inventory_by_id[row_id] for row_id in bug["inventory_ids"]]
            return {
                "schema": 1,
                "run_identity": identity,
                "bug_id": bug["bug_id"],
                "worktree": ".",
                "worktrees": {
                    "current": ".",
                    "run_base": (
                        _relative_workspace_path(worktree, run_base_worktree)
                        if run_base_worktree is not None
                        else None
                    ),
                },
                "bug_dir": ".serverlog-agent/outputs",
                "manifest_path": ".serverlog-agent/run-data/manifest.json",
                "run_base_sha": run_base_sha,
                "current_sha": current_sha,
                "run_base_resolution": manifest.get("compiler", {}).get("resolution"),
                "bug": bug,
                "inventory_rows": rows,
            }

        def record_result(
            bug: dict[str, Any],
            result: dict[str, Any] | None,
            metadata: dict[str, Any],
        ) -> None:
            bug["worker_agent"] = metadata
            bug["worker_current_revision"] = current_sha
            if result is None:
                if metadata.get("command", {}).get("timed_out"):
                    bug["status"] = "budget-exhausted"
                else:
                    bug["status"] = "blocked-worker"
            else:
                bug["worker_result"] = result
                bug["status"] = result["status"]
                if result.get("test_patch"):
                    patch_path = self.run_dir / "bugs" / bug["bug_id"] / "test.patch"
                    patch_path.parent.mkdir(parents=True, exist_ok=True)
                    patch_path.write_text(result["test_patch"], encoding="utf-8")
            self.store.save(self.state)

        completed = run_workers(
            pending,
            run_dir=self.run_dir,
            repo_root=self.repo_root,
            config=self.config,
            payload_factory=payload_factory,
            run_base_revision=run_base_sha,
            current_revision=current_sha,
            on_complete=record_result,
        )
        resumable = [
            bug["bug_id"] for bug in self.state["bugs"]
            if bug.get("status") in {"pending-worker", "budget-exhausted", "blocked-worker"}
        ]
        return {
            "workers_started": len(pending),
            "workers_completed": sum(bool(result) for result, _ in completed.values()),
            "budget_exhausted": sum(bug.get("status") == "budget-exhausted" for bug in pending),
            "resumable_bugs": resumable,
            "phase_status": "paused" if resumable else "complete",
        }

    def verify(self) -> dict[str, Any]:
        candidates = [
            bug for bug in self.state["bugs"]
            if bug.get("status") in {
                "pending-known-open-verification",
                "live-repro",
                "fixed-upstream-test-added",
                "algorithmic-resource-repro",
                "regression",
                "known-open",
            }
            and not _verification_complete(bug)
        ]
        manifest = self.state["manifest"]
        identity = self.state.get("run_identity") or run_identity(manifest)
        current_sha = _resolve_current_revision(self.repo_root, self.config)
        self.state.setdefault("current_revisions", {})["verify"] = current_sha
        self.store.save(self.state)
        verified = 0
        for bug in candidates:
            bug_id = bug["bug_id"]
            verify_root = self.run_dir / "wt" / bug_id / f"verify-{current_sha[:12]}"
            ensure_worktree(self.repo_root, verify_root, current_sha)
            require_clean_worktree(verify_root)
            run_base_sha = self._run_base_sha()
            run_base_root: pathlib.Path | None = None
            if run_base_sha:
                run_base_root = self.run_dir / "wt" / bug_id / "verify-run-base"
                ensure_worktree(self.repo_root, run_base_root, run_base_sha)
                require_clean_worktree(run_base_root)
            bug["inventory_rows"] = [
                row for row in self.state["inventory"] if row["id"] in bug["inventory_ids"]
            ]
            known_open_verification = bug.get("status") in {
                "pending-known-open-verification",
                "known-open",
            }
            has_patch = not known_open_verification
            deterministic = (
                deterministic_gate(bug, manifest, self.repo_root, verify_root)
                if has_patch
                else {
                    "patch_applies": True,
                    "patch_paths_valid": True,
                    "generic_test": True,
                    "generic_violations": [],
                }
            )
            bug["deterministic_gate"] = deterministic
            if deterministic["generic_violations"]:
                bug["verification_status"] = "blocked-verifier"
                bug["verifier_result"] = {
                    "schema": 1,
                    "bug_id": bug_id,
                    "status": "failed",
                    **deterministic,
                    "run_base_verified": False,
                    "current_verified": False,
                    "failure_signature_matches": False,
                    "existing_coverage": False,
                    "cleanup": True,
                    "notes": "deterministic gate failed before verifier dispatch",
                }
                self.store.save(self.state)
                continue
            trusted_worktrees = [
                capture_trusted_worktree(
                    verify_root,
                    assigned_root=self.run_dir / "wt",
                ),
                *(
                    [
                        capture_trusted_worktree(
                            run_base_root,
                            assigned_root=self.run_dir / "wt",
                        )
                    ]
                    if run_base_root is not None
                    else []
                ),
            ]
            payload = {
                "schema": 1,
                "run_identity": identity,
                "bug_id": bug_id,
                "worktree": ".",
                "worktrees": {
                    "current": ".",
                    "run_base": (
                        _relative_workspace_path(verify_root, run_base_root)
                        if run_base_root is not None
                        else None
                    ),
                },
                "run_base_sha": run_base_sha,
                "current_sha": current_sha,
                "bug": bug,
                "worker_result": bug.get("worker_result") or {},
                "verification_mode": "patch" if has_patch else "known-open-occurrence",
                "patch_path": (
                    f".serverlog-agent/run-data/bugs/{bug_id}/test.patch"
                    if has_patch
                    else None
                ),
                "deterministic_gate": deterministic,
            }
            result, metadata = run_agent(
                role="verify",
                payload=payload,
                output_dir=self.run_dir / "bugs" / bug_id / "verifier",
                repo_root=self.repo_root,
                worktree=verify_root,
                timeout_seconds=int(self.config["agent"]["verify_timeout_seconds"]),
                config=self.config,
                validator=lambda value, bug_id=bug_id: validate_verifier_result(value, bug_id),
                run_root=self.run_dir,
                additional_writable_paths=((run_base_root,) if run_base_root else ()),
            )
            cleanup_errors = _inspect_verifier_worktrees(
                *trusted_worktrees,
            )
            metadata["host_cleanup"] = {
                "clean": not cleanup_errors,
                "errors": cleanup_errors,
            }
            atomic_write_json(
                self.run_dir / "bugs" / bug_id / "verifier" / "agent-run.json",
                metadata,
            )
            bug["verifier_agent"] = metadata
            bug["verifier_current_revision"] = current_sha
            if result is None:
                bug["verification_status"] = "blocked-verifier"
                bug["verifier_result"] = {
                    "schema": 1,
                    "bug_id": bug_id,
                    "status": "failed",
                    **deterministic,
                    "run_base_verified": False,
                    "current_verified": False,
                    "failure_signature_matches": False,
                    "existing_coverage": False,
                    "cleanup": False,
                    "notes": (
                        "verifier did not return a valid result"
                        + (
                            "; host cleanup failed: " + "; ".join(cleanup_errors)
                            if cleanup_errors
                            else ""
                        )
                    ),
                }
            else:
                # An agent cannot override a deterministic failure.
                for field in ("patch_applies", "patch_paths_valid", "generic_test"):
                    result[field] = bool(result[field] and deterministic[field])
                result["generic_violations"] = sorted(set(
                    result["generic_violations"] + deterministic["generic_violations"]
                ))
                if cleanup_errors:
                    result["status"] = "failed"
                    result["cleanup"] = False
                    result["notes"] = (
                        result["notes"]
                        + "; host cleanup failed: "
                        + "; ".join(cleanup_errors)
                    ).lstrip("; ")
                if known_open_verification:
                    host_verification = _trusted_replay_occurrence_verification(
                        bug=bug,
                        run_dir=self.run_dir,
                        evidence_dir=self.run_dir / "bugs" / bug_id,
                        run_base=(
                            trusted_worktrees[1]
                            if len(trusted_worktrees) > 1
                            else None
                        ),
                        run_base_revision=run_base_sha,
                        timeout_seconds=int(
                            self.config["agent"]["verify_command_timeout_seconds"]
                        ),
                        max_output_bytes=int(
                            self.config["agent"]["verify_command_max_output_bytes"]
                        ),
                        sandbox_backend=self.config["agent"].get(
                            "verify_sandbox_backend",
                            "bwrap",
                        ),
                        enabled=not cleanup_errors,
                    )
                else:
                    host_verification = _trusted_host_verification(
                        bug=bug,
                        verifier_result=result,
                        patch_path=self.run_dir / "bugs" / bug_id / "test.patch",
                        patch_sha256=deterministic.get("patch_sha256"),
                        current=trusted_worktrees[0],
                        run_base=(
                            trusted_worktrees[1]
                            if len(trusted_worktrees) > 1
                            else None
                        ),
                        current_revision=current_sha,
                        run_base_revision=run_base_sha,
                        timeout_seconds=int(
                            self.config["agent"]["verify_command_timeout_seconds"]
                        ),
                        max_output_bytes=int(
                            self.config["agent"]["verify_command_max_output_bytes"]
                        ),
                        sandbox_backend=self.config["agent"].get(
                            "verify_sandbox_backend",
                            "bwrap",
                        ),
                        enabled=not cleanup_errors,
                    )
                result["verification_mode"] = (
                    "known-open-occurrence" if known_open_verification else "patch"
                )
                result["host_verification"] = host_verification
                result["run_base_verified"] = bool(
                    host_verification.get("run_base", {}).get("verified")
                )
                result["current_verified"] = (
                    False
                    if known_open_verification
                    else bool(host_verification.get("current", {}).get("verified"))
                )
                result["failure_signature_matches"] = bool(
                    host_verification.get("signature_matches")
                )
                if known_open_verification:
                    result["cleanup"] = bool(
                        not cleanup_errors and host_verification.get("cleanup")
                    )
                    host_passed = (
                        result["run_base_verified"]
                        and result["failure_signature_matches"]
                        and result["cleanup"]
                    )
                else:
                    host_passed = (
                        result["run_base_verified"]
                        and result["current_verified"]
                        and result["failure_signature_matches"]
                    )
                if not host_passed:
                    result["status"] = "failed"
                    result["notes"] = (
                        result["notes"]
                        + "; trusted host verification failed: "
                        + str(host_verification.get("error") or "outcome/signature mismatch")
                    ).lstrip("; ")
                elif known_open_verification:
                    result["status"] = "verified"
                bug["verifier_result"] = result
                gate_passed = (
                    _verified_occurrence(result)
                    if known_open_verification
                    else _publication_gate_passes(result)
                )
                if gate_passed:
                    bug["verification_status"] = "complete"
                    verified += 1
                    if known_open_verification:
                        bug["status"] = "known-open"
                else:
                    bug["verification_status"] = "blocked-verifier"
            self.store.save(self.state)
        resumable = [
            bug["bug_id"] for bug in self.state["bugs"]
            if bug.get("status") == "pending-known-open-verification"
            or (
                bug.get("status") in {
                    "live-repro",
                    "fixed-upstream-test-added",
                    "algorithmic-resource-repro",
                    "regression",
                    "known-open",
                }
                and not _verification_complete(bug)
            )
        ]
        return {
            "candidates": len(candidates),
            "publication_gate_passed": verified,
            "resumable_bugs": resumable,
            "phase_status": "paused" if resumable else "complete",
        }

    def plan(self) -> dict[str, Any]:
        write_reports(self.state, self.run_dir)
        plan = build_publish_plan(
            self.state,
            self.run_dir,
            repo=self.config["upstream_repo"],
        )
        self.state["publish_plan"] = plan
        self.store.save(self.state)
        return {"actions": len(plan["actions"])}

    def _run_base_sha(self) -> str:
        run_base = self.state.get("run_base")
        if (
            isinstance(run_base, dict)
            and run_base.get("status") == "resolved"
            and isinstance(run_base.get("sha"), str)
        ):
            return run_base["sha"]
        sha, resolution = _resolve_run_base_revision(
            self.repo_root,
            self.state["manifest"],
            self.config,
        )
        self.state["run_base"] = {
            "status": "resolved",
            "sha": sha,
            "resolution": resolution,
        }
        self.store.save(self.state)
        return sha


def _trusted_host_verification(
    *,
    bug: dict[str, Any],
    verifier_result: dict[str, Any],
    patch_path: pathlib.Path,
    patch_sha256: str | None,
    current: TrustedWorktree,
    run_base: TrustedWorktree | None,
    current_revision: str,
    run_base_revision: str,
    timeout_seconds: int,
    max_output_bytes: int,
    sandbox_backend: str | None = "bwrap",
    enabled: bool,
) -> dict[str, Any]:
    result: dict[str, Any] = {
        "authority": "host",
        "patch_sha256": patch_sha256,
        "current_revision": current_revision,
        "run_base_revision": run_base_revision,
        "signature_matches": False,
    }
    if not enabled:
        result["error"] = "host verification was disabled by an earlier validation failure"
        return result
    if run_base is None:
        result["error"] = "an exact run-base worktree is required"
        return result
    try:
        patch = patch_path.read_bytes()
    except OSError as exc:
        result["error"] = f"cannot read authenticated patch: {exc}"
        return result
    actual_digest = hashlib.sha256(patch).hexdigest()
    if patch_sha256 != actual_digest:
        result["error"] = "authenticated patch digest mismatch"
        return result
    worker = bug.get("worker_result") or {}
    test_path = worker.get("test_path")
    if not isinstance(test_path, str) or not test_path:
        result["error"] = "worker test_path is missing"
        return result
    commands = verifier_result.get("commands")
    if not isinstance(commands, dict):
        result["error"] = "verifier did not propose structured commands"
        return result
    expected_failure = _authenticated_failure_signature(bug)
    if expected_failure is None:
        result["error"] = (
            "no unambiguous host-authenticated raw-artifact signature is available"
        )
        return result
    all_signatures_match = True
    cache_base = pathlib.Path(
        tempfile.mkdtemp(prefix=".host-verify-", dir=current.path.parent)
    )
    try:
        for name, trusted, revision in (
            ("run_base", run_base, run_base_revision),
            ("current", current, current_revision),
        ):
            details: dict[str, Any] = {
                "revision": revision,
                "verified": False,
                "patch_applied": False,
            }
            result[name] = details
            preexisting = inspect_trusted_worktree(trusted)
            if preexisting:
                details["error"] = "; ".join(preexisting)
                result["error"] = f"{name} worktree was not clean"
                return result
            preparation_errors = _restore_host_verification_worktree(trusted, revision)
            if preparation_errors:
                details["error"] = "; ".join(preparation_errors)
                result["error"] = f"{name} worktree preparation failed"
                return result
            apply_command = [
                "git",
                f"--git-dir={trusted.git_dir}",
                f"--work-tree={trusted.path}",
                "apply",
                "--index",
                "--binary",
            ]
            has_nested_paths = any(
                line.startswith((
                    "diff --git a/tsc/",
                    "--- a/tsc/",
                    "+++ b/tsc/",
                ))
                for line in patch.decode("utf-8", "replace").splitlines()
            )
            if not (trusted.path / "tsc" / "go.mod").is_file() and has_nested_paths:
                apply_command.append("-p2")
            apply_command.append(str(patch_path))
            try:
                sandbox = _verification_sandbox(
                    backend=sandbox_backend,
                    worktree=trusted.path,
                    cache_root=cache_base / name,
                )
                dependency_error = _prepare_verification_dependencies(
                    sandbox,
                    trusted.path,
                    stdout_path=patch_path.parent / f"host-{name}-dependencies.stdout.log",
                    stderr_path=patch_path.parent / f"host-{name}-dependencies.stderr.log",
                    timeout_seconds=timeout_seconds,
                    max_output_bytes=max_output_bytes,
                )
            except ValidationError as exc:
                details["error"] = str(exc)
                result["error"] = f"{name}: {exc}"
                return result
            if dependency_error:
                details["error"] = dependency_error
                result["error"] = f"{name}: {dependency_error}"
                return result
            argv = commands.get(name)
            apply = subprocess.run(
                apply_command,
                capture_output=True,
                text=True,
                cwd=trusted.path,
            )
            if apply.returncode:
                details["error"] = f"patch apply failed: {apply.stderr.strip()}"
                result["error"] = f"{name}: {details['error']}"
                _restore_host_verification_worktree(trusted, revision)
                return result
            checkout_index = subprocess.run(
                [
                    "git",
                    f"--git-dir={trusted.git_dir}",
                    f"--work-tree={trusted.path}",
                    "checkout-index",
                    "--all",
                    "--force",
                ],
                capture_output=True,
                text=True,
                cwd=trusted.path,
            )
            if checkout_index.returncode:
                details["error"] = (
                    "cannot materialize authenticated patch: "
                    + checkout_index.stderr.strip()
                )
                result["error"] = f"{name}: {details['error']}"
                _restore_host_verification_worktree(trusted, revision)
                return result
            details["patch_applied"] = True
            target_argv = (
                _verification_argv_for_worktree(argv, trusted.path)
                if isinstance(argv, list)
                else argv
            )
            command_error = _validate_verification_argv(
                target_argv,
                trusted.path,
                test_path,
            )
            if command_error:
                details["error"] = command_error
                result["error"] = f"{name}: {command_error}"
                _restore_host_verification_worktree(trusted, revision)
                return result
            try:
                test_argv = [*target_argv, "-v"]
                baseline_dir = (
                    _go_root_directory(trusted.path)
                    / "testdata"
                    / "baselines"
                    / "local"
                )
                baseline_dir.mkdir(parents=True, exist_ok=True)
                sandbox_argv = _verification_sandbox_argv(
                    sandbox,
                    test_argv,
                    worktree=trusted.path,
                    writable_directories=[baseline_dir],
                )
                command = run_command(
                    sandbox_argv,
                    cwd=trusted.path,
                    stdout_path=patch_path.parent / f"host-{name}.stdout.log",
                    stderr_path=patch_path.parent / f"host-{name}.stderr.log",
                    timeout_seconds=timeout_seconds,
                    max_output_bytes=max_output_bytes,
                    env={},
                    inherit_env=False,
                )
                details["command"] = test_argv
                details["sandbox"] = "bubblewrap"
                details["returncode"] = command.returncode
                details["timed_out"] = command.timed_out
                details["output_limited"] = command.output_limited
                stdout = pathlib.Path(command.stdout_path).read_text(
                    encoding="utf-8",
                    errors="replace",
                )
                stderr = pathlib.Path(command.stderr_path).read_text(
                    encoding="utf-8",
                    errors="replace",
                )
                details["stdout"] = stdout[-65536:]
                details["stderr"] = stderr[-65536:]
                output = stdout + "\n" + stderr
                expected_outcome = _expected_revision_outcome(bug.get("status"), name)
                actual_failure_kind, actual_frames = normalize_failure_stack(output)
                if expected_outcome == "passes":
                    outcome_matches = (
                        command.returncode == 0
                        and _verification_test_passed(target_argv[6], output)
                    )
                    signature_matches = True
                else:
                    outcome_matches = command.returncode != 0
                    signature_matches = _signature_in_output(
                        expected_failure["signature"],
                        expected_failure["symptom_class"],
                        actual_failure_kind,
                        actual_frames,
                    )
                if command.timed_out or command.output_limited:
                    outcome_matches = False
                    signature_matches = False
                details["outcome_matches"] = outcome_matches
                details["signature_matches"] = signature_matches
                details["expected_outcome"] = expected_outcome
                details["failure_kind"] = actual_failure_kind
                details["normalized_frames"] = actual_frames[:16]
                details["verified"] = outcome_matches and signature_matches
                all_signatures_match = all_signatures_match and signature_matches
            finally:
                restore_errors = _restore_host_verification_worktree(trusted, revision)
                if restore_errors:
                    details["verified"] = False
                    details["cleanup_errors"] = restore_errors
                    result["error"] = f"{name}: host cleanup failed"
                    return result
    finally:
        try:
            shutil.rmtree(cache_base)
        except OSError as exc:
            result["error"] = f"cannot remove isolated verification cache: {exc}"
            return result
    result["signature_matches"] = all_signatures_match
    return result


def _trusted_replay_occurrence_verification(
    *,
    bug: dict[str, Any],
    run_dir: pathlib.Path,
    evidence_dir: pathlib.Path,
    run_base: TrustedWorktree | None,
    run_base_revision: str,
    timeout_seconds: int,
    max_output_bytes: int,
    sandbox_backend: str | None = "bwrap",
    enabled: bool,
) -> dict[str, Any]:
    result: dict[str, Any] = {
        "authority": "host",
        "verification_mode": "known-open-occurrence",
        "run_base_revision": run_base_revision,
        "signature_matches": False,
        "cleanup": True,
        "replays": [],
    }
    if not enabled:
        result["error"] = "host verification was disabled by an earlier validation failure"
        return result
    if run_base is None:
        result["error"] = "an exact run-base worktree is required"
        return result
    expected_failure = _authenticated_failure_signature(bug)
    if expected_failure is None:
        result["error"] = (
            "no unambiguous host-authenticated raw-artifact signature is available"
        )
        return result
    if expected_failure["symptom_class"] not in {"recovered", "panic", "fatal"}:
        result["error"] = (
            "the authenticated symptom class is not supported by trusted replay"
        )
        return result
    rows = bug.get("inventory_rows")
    if not isinstance(rows, list) or not rows:
        result["error"] = "the known-open bug has no authenticated inventory rows"
        return result
    go_root = "./tsc" if (run_base.path / "tsc" / "go.mod").is_file() else "."
    go_root_path = run_base.path / "tsc" if go_root == "./tsc" else run_base.path
    if not (go_root_path / "internal" / "lsp" / "replay_test.go").is_file():
        result["error"] = "the run-base revision has no supported replay harness"
        return result
    evidence_dir.mkdir(parents=True, exist_ok=True)
    cache_base = pathlib.Path(
        tempfile.mkdtemp(prefix=".host-replay-", dir=run_base.path.parent)
    )
    details: dict[str, Any] = {
        "revision": run_base_revision,
        "verified": False,
    }
    result["run_base"] = details
    try:
        preexisting = inspect_trusted_worktree(run_base)
        if preexisting:
            details["error"] = "; ".join(preexisting)
            result["error"] = "run_base worktree was not clean"
            return result
        preparation_errors = _restore_host_verification_worktree(
            run_base,
            run_base_revision,
        )
        if preparation_errors:
            details["error"] = "; ".join(preparation_errors)
            result["error"] = "run_base worktree preparation failed"
            return result
        try:
            sandbox = _verification_sandbox(
                backend=sandbox_backend,
                worktree=run_base.path,
                cache_root=cache_base,
            )
            dependency_error = _prepare_verification_dependencies(
                sandbox,
                run_base.path,
                stdout_path=evidence_dir / "host-replay-dependencies.stdout.log",
                stderr_path=evidence_dir / "host-replay-dependencies.stderr.log",
                timeout_seconds=timeout_seconds,
                max_output_bytes=max_output_bytes,
            )
        except ValidationError as exc:
            details["error"] = str(exc)
            result["error"] = str(exc)
            return result
        if dependency_error:
            details["error"] = dependency_error
            result["error"] = dependency_error
            return result
        all_signatures_match = True
        for index, row in enumerate(rows):
            replay_details: dict[str, Any] = {
                "inventory_id": row.get("id") if isinstance(row, dict) else None,
                "verified": False,
            }
            result["replays"].append(replay_details)
            if not isinstance(row, dict):
                replay_details["error"] = "inventory row is invalid"
                result["error"] = replay_details["error"]
                return result
            replay_relative = row.get("replay")
            replay_digest = row.get("replay_sha256")
            if not isinstance(replay_relative, str) or not replay_relative:
                replay_details["error"] = "authenticated replay path is missing"
                result["error"] = replay_details["error"]
                return result
            if not isinstance(replay_digest, str) or not re.fullmatch(
                r"[0-9a-f]{64}",
                replay_digest,
            ):
                replay_details["error"] = "authenticated replay digest is missing"
                result["error"] = replay_details["error"]
                return result
            try:
                replay_path = resolve_inside(run_dir, replay_relative)
            except ValidationError as exc:
                replay_details["error"] = f"unsafe replay path: {exc}"
                result["error"] = replay_details["error"]
                return result
            if not replay_path.is_file():
                replay_details["error"] = "authenticated replay artifact is missing"
                result["error"] = replay_details["error"]
                return result
            if sha256_file(replay_path) != replay_digest:
                replay_details["error"] = "authenticated replay digest mismatch"
                result["error"] = replay_details["error"]
                return result
            repo = row.get("repo")
            repo_sha = row.get("repo_sha")
            try:
                project_path = _clone_subject_repository(
                    repo,
                    repo_sha,
                    run_dir=run_dir,
                    evidence_dir=evidence_dir,
                    index=index,
                    timeout_seconds=timeout_seconds,
                    max_output_bytes=max_output_bytes,
                )
            except (ServiceError, ValidationError, OSError) as exc:
                replay_details["error"] = f"cannot prepare pinned subject repository: {exc}"
                result["error"] = replay_details["error"]
                return result
            artifact_target = f"/artifacts/replay-{index}.txt"
            test_dir = f"/projects/serverlog-project-{index}"
            argv = [
                "go",
                "-C",
                go_root,
                "test",
                "./internal/lsp",
                "-count=1",
                "-run",
                "^TestReplay$",
                "-v",
                "-args",
                "-replay",
                artifact_target,
                "-testDir",
                test_dir,
            ]
            sandbox_argv = _verification_sandbox_argv(
                sandbox,
                argv,
                worktree=run_base.path,
                readonly_files=[(replay_path, artifact_target)],
                readonly_directories=[(project_path, test_dir)],
            )
            command = run_command(
                sandbox_argv,
                cwd=run_base.path,
                stdout_path=evidence_dir / f"host-replay-{index}.stdout.log",
                stderr_path=evidence_dir / f"host-replay-{index}.stderr.log",
                timeout_seconds=timeout_seconds,
                max_output_bytes=max_output_bytes,
                env={},
                inherit_env=False,
            )
            stdout = pathlib.Path(command.stdout_path).read_text(
                encoding="utf-8",
                errors="replace",
            )
            stderr = pathlib.Path(command.stderr_path).read_text(
                encoding="utf-8",
                errors="replace",
            )
            actual_kind, actual_frames = normalize_failure_stack(
                stdout + "\n" + stderr
            )
            signature_matches = _signature_in_output(
                expected_failure["signature"],
                expected_failure["symptom_class"],
                actual_kind,
                actual_frames,
            )
            if command.timed_out or command.output_limited:
                signature_matches = False
            replay_details.update({
                "command": argv,
                "subject_repo": repo,
                "subject_sha": repo_sha,
                "returncode": command.returncode,
                "timed_out": command.timed_out,
                "output_limited": command.output_limited,
                "stdout": stdout[-65536:],
                "stderr": stderr[-65536:],
                "failure_kind": actual_kind,
                "normalized_frames": actual_frames[:16],
                "signature_matches": signature_matches,
                "verified": signature_matches,
            })
            if not signature_matches:
                all_signatures_match = False
                result["error"] = "replay output did not match the authenticated signature"
                return result
        details["verified"] = all_signatures_match
        result["signature_matches"] = all_signatures_match
        return result
    finally:
        cleanup_errors = _restore_host_verification_worktree(
            run_base,
            run_base_revision,
        )
        try:
            shutil.rmtree(cache_base)
        except OSError as exc:
            cleanup_errors.append(
                f"cannot remove isolated replay verification cache: {exc}"
            )
        result["cleanup"] = not cleanup_errors
        if cleanup_errors:
            details["verified"] = False
            details["cleanup_errors"] = cleanup_errors
            result["signature_matches"] = False
            result["error"] = "run_base replay verification cleanup failed"


def _github_repository_url(repo: Any) -> str:
    if (
        not isinstance(repo, str)
        or re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo) is None
    ):
        raise ValidationError("subject repository must be owner/repository")
    return f"https://github.com/{repo}.git"


def _clone_subject_repository(
    repo: Any,
    revision: Any,
    *,
    run_dir: pathlib.Path,
    evidence_dir: pathlib.Path,
    index: int,
    timeout_seconds: int,
    max_output_bytes: int,
) -> pathlib.Path:
    if not isinstance(revision, str) or re.fullmatch(r"[0-9a-f]{40}", revision) is None:
        raise ValidationError("subject repository SHA must be a full lowercase commit SHA")
    url = _github_repository_url(repo)
    identity = hashlib.sha256(f"{repo}\n{revision}".encode()).hexdigest()
    project_root = run_dir.resolve() / "replay-projects"
    if project_root.is_symlink():
        raise ValidationError("replay project cache root must not be a symlink")
    project_root.mkdir(parents=True, exist_ok=True)
    if (project_root / identity).is_symlink():
        raise ValidationError("cached subject repository path must not be a symlink")
    destination = resolve_inside(run_dir, f"replay-projects/{identity}")
    if destination.exists():
        if not destination.is_dir():
            raise ValidationError("cached subject repository path is not a directory")
        head = subprocess.run(
            ["git", "-C", str(destination), "rev-parse", "--verify", "HEAD^{commit}"],
            capture_output=True,
            text=True,
            timeout=30,
        )
        status = subprocess.run(
            ["git", "-C", str(destination), "status", "--porcelain", "--untracked-files=all"],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if (
            head.returncode
            or head.stdout.strip() != revision
            or status.returncode
            or status.stdout
        ):
            raise ValidationError("cached subject repository is not the pinned clean checkout")
        return destination

    destination.mkdir()
    commands = [
        ["git", "init", "--quiet", str(destination)],
        ["git", "-C", str(destination), "remote", "add", "origin", url],
        [
            "git", "-C", str(destination), "fetch", "--no-tags",
            "--depth=1", "origin", revision,
        ],
        ["git", "-C", str(destination), "checkout", "--detach", "FETCH_HEAD"],
    ]
    env = {
        "PATH": os.environ.get("PATH", ""),
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_TERMINAL_PROMPT": "0",
    }
    try:
        for step, argv in enumerate(commands):
            command = run_command(
                argv,
                cwd=destination.parent,
                stdout_path=evidence_dir / f"host-subject-{index}-{step}.stdout.log",
                stderr_path=evidence_dir / f"host-subject-{index}-{step}.stderr.log",
                timeout_seconds=timeout_seconds,
                max_output_bytes=max_output_bytes,
                env=env,
                inherit_env=False,
            )
            if command.timed_out:
                raise ServiceError(f"Git command {step + 1} timed out")
            if command.output_limited:
                raise ServiceError(f"Git command {step + 1} exceeded its output limit")
            if command.returncode:
                stderr = pathlib.Path(command.stderr_path).read_text(
                    encoding="utf-8",
                    errors="replace",
                )
                raise ServiceError(
                    f"Git command {step + 1} failed: {stderr[-4096:].strip()}"
                )
        head = subprocess.run(
            ["git", "-C", str(destination), "rev-parse", "--verify", "HEAD^{commit}"],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if head.returncode or head.stdout.strip() != revision:
            raise ServiceError("fetched subject repository does not match the pinned SHA")
    except (OSError, ServiceError, ValidationError, subprocess.SubprocessError):
        shutil.rmtree(destination, ignore_errors=True)
        raise
    return destination


def _authenticated_failure_signature(bug: dict[str, Any]) -> dict[str, str] | None:
    rows = bug.get("inventory_rows")
    if not isinstance(rows, list) or not rows:
        return None
    signatures: set[tuple[str, str]] = set()
    for row in rows:
        if not isinstance(row, dict):
            return None
        evidence = row.get("host_evidence")
        if (
            not isinstance(evidence, dict)
            or evidence.get("signature_source") != "raw-error-stack"
            or not isinstance(evidence.get("stack_signature"), str)
            or not evidence["stack_signature"].strip()
        ):
            return None
        symptom = evidence.get("symptom_class", row.get("symptom_class"))
        if not isinstance(symptom, str) or not symptom:
            return None
        signatures.add((evidence["stack_signature"], symptom))
    if len(signatures) != 1:
        return None
    signature, symptom_class = next(iter(signatures))
    return {"signature": signature, "symptom_class": symptom_class}


def _signature_in_output(
    signature: str,
    expected_symptom: str,
    actual_kind: str | None,
    actual_frames: list[str],
) -> bool:
    compatible_kinds = {
        "recovered": {"recovered", "panic"},
        "panic": {"panic"},
        "fatal": {"fatal"},
    }
    if actual_kind not in compatible_kinds.get(expected_symptom, set()):
        return False
    expected = [line.strip() for line in signature.splitlines() if line.strip()]
    if not expected or not actual_frames:
        return False
    if _ordered_subsequence(expected, actual_frames):
        return True
    expected_cycle = _canonical_recursion_cycle(expected)
    if expected_cycle is None:
        return False
    cycle_length = len(expected_cycle)
    for start in range(len(actual_frames)):
        sample = actual_frames[start:start + cycle_length * 2]
        if (
            len(sample) == cycle_length * 2
            and _canonical_recursion_cycle(sample) == expected_cycle
        ):
            return True
    return False


def _ordered_subsequence(expected: list[str], actual: list[str]) -> bool:
    position = 0
    for frame in actual:
        if frame == expected[position]:
            position += 1
            if position == len(expected):
                return True
    return False


def _canonical_recursion_cycle(frames: list[str]) -> tuple[str, ...] | None:
    for size in range(1, len(frames) // 2 + 1):
        if all(frames[index] == frames[index % size] for index in range(len(frames))):
            cycle = frames[:size]
            rotations = [
                tuple(cycle[index:] + cycle[:index])
                for index in range(size)
            ]
            return min(rotations)
    return None


def _expected_revision_outcome(status: Any, revision: str) -> str:
    if status == "fixed-upstream-test-added":
        return "fails" if revision == "run_base" else "passes"
    if status in {"live-repro", "algorithmic-resource-repro", "regression"}:
        return "fails"
    raise ValidationError(f"status {status!r} has no trusted host verification contract")


def _verification_sandbox(
    *,
    backend: str | None,
    worktree: pathlib.Path,
    cache_root: pathlib.Path,
) -> dict[str, pathlib.Path]:
    if sys.platform != "linux":
        raise ValidationError("host verification requires Linux bubblewrap isolation")
    if not isinstance(backend, str) or not backend:
        raise ValidationError("host verification sandbox backend is not configured")
    executable = (
        pathlib.Path(backend)
        if os.path.sep in backend
        else pathlib.Path(found)
        if (found := shutil.which(backend))
        else None
    )
    if executable is None or not executable.is_file():
        raise ValidationError("host verification requires an available bubblewrap backend")
    go_command = shutil.which("go")
    if not go_command:
        raise ValidationError("host verification requires the Go toolchain")
    go_root = _go_root_directory(worktree)
    selected = subprocess.run(
        [go_command, "-C", str(go_root), "env", "GOROOT"],
        capture_output=True,
        text=True,
        timeout=600,
        env={
            "PATH": os.environ.get("PATH", ""),
            "GOENV": "off",
            "GOTOOLCHAIN": "auto",
        },
    )
    if selected.returncode:
        raise ValidationError(
            "cannot select the module's Go toolchain: "
            f"{selected.stderr.strip() or selected.stdout.strip()}"
        )
    goroot = pathlib.Path(selected.stdout.strip()).resolve()
    go_binary = goroot / "bin/go"
    if (
        not goroot.is_dir()
        or not go_binary.is_file()
        or not (goroot / "pkg/tool").is_dir()
    ):
        raise ValidationError("cannot resolve a trusted Go toolchain for host verification")
    cache_root.mkdir(parents=True, exist_ok=True)
    cache_root.chmod(0o700)
    for relative in ("go-build", "gomod", "gopath"):
        path = cache_root / relative
        path.mkdir(mode=0o700, exist_ok=True)
    return {
        "backend": executable.resolve(),
        "goroot": goroot.resolve(),
        "go": go_binary.resolve(),
        "cache": cache_root.resolve(),
        "worktree": worktree.resolve(),
    }


def _verification_sandbox_argv(
    sandbox: dict[str, pathlib.Path],
    argv: list[str],
    *,
    worktree: pathlib.Path,
    readonly_files: list[tuple[pathlib.Path, str]] | None = None,
    readonly_directories: list[tuple[pathlib.Path, str]] | None = None,
    directories: list[str] | None = None,
    writable_directories: list[pathlib.Path] | None = None,
) -> list[str]:
    worktree = worktree.resolve()
    cache = sandbox["cache"]
    goroot = sandbox["goroot"]
    options = [
        str(sandbox["backend"]),
        "--die-with-parent",
        "--new-session",
        "--unshare-all",
        "--clearenv",
        "--proc", "/proc",
        "--dev", "/dev",
        "--tmpfs", "/tmp",
        "--dir", "/workspace",
        "--ro-bind", str(worktree), "/workspace",
        "--dir", "/projects",
        "--dir", "/cache",
        "--bind", str(cache / "go-build"), "/cache/go-build",
        "--ro-bind", str(cache / "gomod"), "/cache/gomod",
        "--bind", str(cache / "gopath"), "/cache/gopath",
        "--dir", "/home",
        "--dir", "/home/serverlog",
        "--dir", "/usr",
        "--dir", "/usr/local",
        "--ro-bind", str(goroot), str(goroot),
    ]
    for directory in directories or []:
        options.extend(["--dir", directory])
    for source, target in readonly_files or []:
        options.extend(["--ro-bind", str(source.resolve()), target])
    for source, target in readonly_directories or []:
        resolved = source.resolve()
        if not resolved.is_dir():
            raise ValidationError(
                f"verification project directory does not exist: {source}"
            )
        options.extend(["--ro-bind", str(resolved), target])
    for directory in writable_directories or []:
        resolved = directory.resolve()
        try:
            relative = resolved.relative_to(worktree)
        except ValueError as exc:
            raise ValidationError(
                f"verification write directory is outside its worktree: {directory}"
            ) from exc
        if not resolved.is_dir():
            raise ValidationError(
                f"verification write directory does not exist: {directory}"
            )
        options.extend([
            "--bind",
            str(resolved),
            f"/workspace/{relative.as_posix()}",
        ])
    return [
        *options,
        "--setenv", "PATH", str(goroot / "bin"),
        "--setenv", "HOME", "/home/serverlog",
        "--setenv", "TMPDIR", "/tmp",
        "--setenv", "GOCACHE", "/cache/go-build",
        "--setenv", "GOMODCACHE", "/cache/gomod",
        "--setenv", "GOPATH", "/cache/gopath",
        "--setenv", "GOENV", "off",
        "--setenv", "GOTOOLCHAIN", "local",
        "--setenv", "GOPROXY", "off",
        "--setenv", "CGO_ENABLED", "0",
        "--setenv", "GIT_CONFIG_NOSYSTEM", "1",
        "--setenv", "GIT_CONFIG_GLOBAL", "/dev/null",
        "--chdir", "/workspace",
        "--",
        str(sandbox["go"]),
        *argv[1:],
    ]


def _prepare_verification_dependencies(
    sandbox: dict[str, pathlib.Path],
    worktree: pathlib.Path,
    *,
    stdout_path: pathlib.Path,
    stderr_path: pathlib.Path,
    timeout_seconds: int,
    max_output_bytes: int,
) -> str | None:
    go_root = _go_root_directory(worktree)
    if not (go_root / "go.mod").is_file():
        return "verification worktree has no Go module"
    cache = sandbox["cache"]
    for relative in ("home", "tmp"):
        (cache / relative).mkdir(mode=0o700, exist_ok=True)
    command = run_command(
        [
            str(sandbox["go"]),
            "-C",
            str(go_root),
            "mod",
            "download",
            "all",
        ],
        cwd=worktree,
        stdout_path=stdout_path,
        stderr_path=stderr_path,
        timeout_seconds=timeout_seconds,
        max_output_bytes=max_output_bytes,
        env={
            "PATH": str(sandbox["goroot"] / "bin"),
            "HOME": str(cache / "home"),
            "TMPDIR": str(cache / "tmp"),
            "GOCACHE": str(cache / "go-build"),
            "GOMODCACHE": str(cache / "gomod"),
            "GOPATH": str(cache / "gopath"),
            "GOENV": "off",
            "GOTOOLCHAIN": "local",
            "GOPROXY": "https://proxy.golang.org",
            "GOSUMDB": "sum.golang.org",
            "GOPRIVATE": "",
            "GONOPROXY": "none",
            "GONOSUMDB": "",
            "GOVCS": "*:off",
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": os.devnull,
            "CGO_ENABLED": "0",
        },
        inherit_env=False,
    )
    if command.timed_out:
        return "trusted dependency preparation timed out"
    if command.output_limited:
        return "trusted dependency preparation exceeded its output limit"
    if command.returncode:
        return "trusted dependency preparation failed"
    return None


def _validate_verification_argv(
    argv: Any,
    worktree: pathlib.Path,
    test_path: str,
) -> str | None:
    if not isinstance(argv, list) or any(
        not isinstance(item, str) or not item
        for item in argv
    ):
        return "verification command must be a non-empty string array"
    if len(argv) != 7 or argv[:2] != ["go", "-C"] or argv[3] != "test" or argv[5] != "-run":
        return "verification command is not an approved direct Go test invocation"
    go_root = "./tsc" if (worktree / "tsc" / "go.mod").is_file() else "."
    if argv[2] != go_root:
        return f"verification command must use detected Go root {go_root}"
    pure_test = pathlib.PurePosixPath(test_path)
    relative_test = pure_test
    if pure_test.parts and pure_test.parts[0] == "tsc":
        relative_test = pathlib.PurePosixPath(*pure_test.parts[1:])
    package = pathlib.PurePosixPath(*relative_test.parts[:-1])
    selector = argv[6]
    if relative_test.as_posix().startswith("testdata/tests/cases/compiler/"):
        name = pure_test.name
        expected_package = "./internal/testrunner"
        expected_selector = f"^TestLocal/{re.escape(name)}(_.+)?$"
    else:
        if not relative_test.as_posix().startswith("internal/") or not test_path.endswith("_test.go"):
            return "test_path is not an approved compiler, fourslash, or white-box test"
        expected_package = "./" + package.as_posix()
        match = re.fullmatch(r"\^(Test[A-Za-z0-9_]+)\$", selector)
        if match is None:
            return "Go test selector must name exactly one Test function"
        source = worktree / relative_test
        try:
            content = source.read_text(encoding="utf-8")
        except OSError as exc:
            return f"cannot read declared test_path: {exc}"
        if re.search(rf"\bfunc\s+{re.escape(match.group(1))}\s*\(", content) is None:
            return "selected Test function is not defined in test_path"
        expected_selector = selector
    if argv[4] != expected_package or selector != expected_selector:
        return (
            "verification command package/selector does not match the declared test_path; "
            f"expected {expected_package} -run {expected_selector}"
        )
    return None


def _verification_argv_for_worktree(
    argv: list[str],
    worktree: pathlib.Path,
) -> list[str]:
    if len(argv) < 3 or argv[:2] != ["go", "-C"] or argv[2] not in {".", "./tsc"}:
        return argv
    actual_root = "./tsc" if (worktree / "tsc" / "go.mod").is_file() else "."
    return [*argv[:2], actual_root, *argv[3:]]


def _verification_test_passed(selector: str, output: str) -> bool:
    for line in output.splitlines():
        match = re.match(r"^\s*--- PASS:\s+([^\s(]+)", line)
        if match and re.fullmatch(selector, match.group(1)):
            return True
    return False


def _go_root_directory(worktree: pathlib.Path) -> pathlib.Path:
    nested = worktree / "tsc"
    return nested if (nested / "go.mod").is_file() else worktree


def _restore_host_verification_worktree(
    trusted: TrustedWorktree,
    revision: str,
) -> list[str]:
    errors: list[str] = []
    for command in (
        [
            "git",
            f"--git-dir={trusted.git_dir}",
            f"--work-tree={trusted.path}",
            "reset",
            "--hard",
            revision,
        ],
        [
            "git",
            f"--git-dir={trusted.git_dir}",
            f"--work-tree={trusted.path}",
            "clean",
            "-ffd",
        ],
    ):
        process = subprocess.run(
            command,
            capture_output=True,
            text=True,
            cwd=trusted.path,
        )
        if process.returncode:
            errors.append(process.stderr.strip() or "trusted Git cleanup failed")
    if not errors:
        errors.extend(inspect_trusted_worktree(trusted))
    return errors


def _publication_gate_passes(result: dict[str, Any]) -> bool:
    return (
        result.get("status") == "verified"
        and result.get("patch_applies")
        and result.get("patch_paths_valid")
        and result.get("generic_test")
        and result.get("run_base_verified")
        and result.get("current_verified")
        and result.get("failure_signature_matches")
        and not result.get("existing_coverage")
        and result.get("cleanup")
    )


def _inspect_verifier_worktrees(*worktrees: TrustedWorktree) -> list[str]:
    errors: list[str] = []
    for worktree in worktrees:
        try:
            errors.extend(inspect_trusted_worktree(worktree))
        except (OSError, subprocess.SubprocessError, ServiceError) as exc:
            errors.append(f"{worktree.path}: {exc}")
    return errors


def _verification_complete(bug: dict[str, Any]) -> bool:
    result = bug.get("verifier_result") or {}
    if bug.get("status") == "known-open":
        return _verified_occurrence(result)
    return _publication_gate_passes(result)


def _log_warnings(path: pathlib.Path) -> list[str]:
    if not path.is_file():
        return []
    return [
        line.rstrip()
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines()
        if " WARNING " in line or " ERROR " in line
    ][-100:]


def _source_workflow_identity() -> dict[str, Any] | None:
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return None
    return {
        "repository": os.environ.get("GITHUB_REPOSITORY"),
        "workflow_name": os.environ.get("GITHUB_WORKFLOW"),
        "workflow_path": os.environ.get(
            "SERVERLOG_SOURCE_WORKFLOW_PATH",
            ".github/workflows/serverlog-triage.yml",
        ),
        "run_id": os.environ.get("GITHUB_RUN_ID"),
        "run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
        "event": os.environ.get("GITHUB_EVENT_NAME"),
        "branch": os.environ.get("GITHUB_REF_NAME"),
        "default_branch": os.environ.get("SERVERLOG_SOURCE_DEFAULT_BRANCH"),
        "head_sha": os.environ.get("GITHUB_SHA"),
    }


def _acquisition_fingerprint(manifest: dict[str, Any]) -> str:
    relevant = {
        key: manifest.get(key)
        for key in ("status", "problems", "groups", "artifacts", "compiler")
    }
    encoded = json.dumps(relevant, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()


def _resolve_git_commit(repo_root: pathlib.Path, revision: str) -> str | None:
    process = subprocess.run(
        ["git", "-C", str(repo_root), "rev-parse", "--verify", f"{revision}^{{commit}}"],
        capture_output=True,
        text=True,
    )
    return process.stdout.strip() if process.returncode == 0 else None


def _resolve_run_base_revision(
    repo_root: pathlib.Path,
    manifest: dict[str, Any],
    config: dict[str, Any],
) -> tuple[str, str]:
    configured = config.get("run_base_revision")
    if configured is not None:
        if not isinstance(configured, str) or not configured.strip():
            raise ValidationError("run_base_revision must be a non-empty Git revision")
        resolved = _resolve_git_commit(repo_root, configured)
        if resolved is None:
            raise ServiceError(
                f"cannot resolve configured run_base_revision {configured!r}"
            )
        return resolved, "configured"

    compiler = manifest.get("compiler") or {}
    sha = compiler.get("sha")
    if sha is not None:
        if not isinstance(sha, str) or not sha.strip():
            raise ValidationError("compiler.sha must be null or a non-empty Git revision")
        resolved = _resolve_git_commit(repo_root, sha)
        if resolved is None:
            raise ServiceError(f"cannot resolve recorded compiler SHA {sha!r}")
        return resolved, str(compiler.get("resolution") or "manifest")

    candidates_value = compiler.get("candidates") or compiler.get("candidate_shas") or []
    if not isinstance(candidates_value, list) or any(
        not isinstance(candidate, str) or not candidate
        for candidate in candidates_value
    ):
        raise ValidationError("compiler candidates must be an array of non-empty strings")
    resolved_candidates = {
        resolved
        for candidate in candidates_value
        if (resolved := _resolve_git_commit(repo_root, candidate)) is not None
    }
    if len(resolved_candidates) == 1:
        return next(iter(resolved_candidates)), "unique-candidate"
    if len(resolved_candidates) > 1:
        raise ServiceError(
            "multiple historical compiler candidates resolve; an explicit "
            "run_base_revision is required"
        )

    before = compiler.get("clone_time") or compiler.get("clone_timestamp")
    if before is not None:
        if not isinstance(before, str) or not before:
            raise ValidationError("compiler clone timestamp must be a non-empty string")
        process = subprocess.run(
            [
                "git",
                "-C",
                str(repo_root),
                "rev-list",
                "-1",
                f"--before={before}",
                "origin/main",
            ],
            capture_output=True,
            text=True,
        )
        if process.returncode == 0 and process.stdout.strip():
            return process.stdout.strip(), "clone-time-bound"

    raise ServiceError(
        "the exact historical compiler revision is unresolved; set "
        "run_base_revision explicitly after review"
    )


def _resolve_current_revision(
    repo_root: pathlib.Path,
    config: dict[str, Any],
) -> str:
    configured = config.get("current_revision")
    if configured is not None:
        if not isinstance(configured, str) or not configured.strip():
            raise ValidationError("current_revision must be a non-empty Git revision")
        process = subprocess.run(
            ["git", "-C", str(repo_root), "rev-parse", f"{configured}^{{commit}}"],
            capture_output=True,
            text=True,
        )
        if process.returncode:
            raise ServiceError(
                f"cannot resolve configured current_revision {configured!r}: "
                f"{process.stderr.strip()}"
            )
        return process.stdout.strip()

    upstream_repo = config.get("upstream_repo")
    if upstream_repo is not None:
        if (
            not isinstance(upstream_repo, str)
            or re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", upstream_repo) is None
        ):
            raise ValidationError("upstream_repo must be an owner/repository name")
        remote_name = f"https://github.com/{upstream_repo}.git"
    else:
        remote_name = "origin"
    remote = subprocess.run(
        ["git", "-C", str(repo_root), "ls-remote", "--symref", remote_name, "HEAD"],
        capture_output=True,
        text=True,
    )
    if remote.returncode:
        raise ServiceError(
            f"cannot refresh the current default branch from {remote_name}; "
            "set current_revision explicitly for deliberate local/offline operation: "
            f"{remote.stderr.strip()}"
        )
    branch = next(
        (
            line.split()[1]
            for line in remote.stdout.splitlines()
            if line.startswith("ref: refs/heads/") and line.endswith("\tHEAD")
        ),
        None,
    )
    if branch is None:
        raise ServiceError(f"{remote_name} HEAD did not identify a default branch")
    fetch = subprocess.run(
        ["git", "-C", str(repo_root), "fetch", "--no-tags", remote_name, branch],
        capture_output=True,
        text=True,
    )
    if fetch.returncode:
        raise ServiceError(
            f"cannot fetch current default branch {branch} from {remote_name}: "
            f"{fetch.stderr.strip()}"
        )
    resolved = subprocess.run(
        ["git", "-C", str(repo_root), "rev-parse", "FETCH_HEAD^{commit}"],
        capture_output=True,
        text=True,
    )
    if resolved.returncode:
        raise ServiceError(f"cannot resolve fetched default branch: {resolved.stderr.strip()}")
    return resolved.stdout.strip()


def _relative_workspace_path(
    worktree: pathlib.Path,
    assigned: pathlib.Path,
) -> str:
    return pathlib.Path(os.path.relpath(assigned, worktree)).as_posix()
