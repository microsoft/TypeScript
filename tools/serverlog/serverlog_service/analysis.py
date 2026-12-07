from __future__ import annotations

import copy
import hashlib
import json
import pathlib
import re
from collections import defaultdict
from typing import Any

from .common import ValidationError, reject_unknown_fields, resolve_inside, sha256_file

FRAME_PREFIXES = (
    "github.com/microsoft/TypeScript/tsc/internal/",
    "github.com/microsoft/typescript-go/internal/",
)
IGNORED_FRAME_PARTS = (
    "lsp.Server.recover",
    "lsp.Server.handleRequestOrNotification",
    "lsp.Server.dispatchLoop",
    "lsp.handlerMap.",
    "debug.Fail",
    "debug.Assert",
    "debug.assert",
    "core.parallelWorkGroup",
)
CATCH_ALL = "Server connection closed prematurely: undefined"
SYMPTOM_CLASSES = {
    "recovered",
    "panic",
    "fatal",
    "race",
    "oom",
    "server-loop",
    "stackless",
    "unknown",
}
TRIAGE_STATUSES = {"classified", "blocked-artifact"}
REPRO_HARNESSES = {"compiler", "fourslash", "white-box", "server-lifecycle"}


def parse_run_stats(body: str) -> dict[str, int]:
    result: dict[str, int] = {}
    for name, count in re.findall(r"^\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|$", body or "", re.M):
        if name.lower() not in {"outcome", "count"}:
            result[name] = int(count)
    return result


def inventory_from_manifest(manifest: dict[str, Any], run_dir: pathlib.Path) -> list[dict[str, Any]]:
    inventory: list[dict[str, Any]] = []
    seen: set[str] = set()
    acquired_artifacts = None
    if "artifacts" in manifest:
        acquired_artifacts = {
            artifact.get("name")
            for artifact in manifest.get("artifacts", [])
            if isinstance(artifact, dict) and isinstance(artifact.get("name"), str)
        }
    for group in manifest.get("groups", []):
        for repo in group.get("repos", []):
            identity = "\n".join([
                json.dumps(run_identity(manifest), sort_keys=True, separators=(",", ":")),
                str(group.get("comment_id", "")),
                str(repo.get("repo", "")),
                str(repo.get("raw_error", "")),
                str(repo.get("replay", "")),
            ])
            row_id = "artifact-" + hashlib.sha256(identity.encode()).hexdigest()[:16]
            if row_id in seen:
                raise ValidationError(f"duplicate inventory row {row_id}")
            seen.add(row_id)
            raw_rel = repo.get("raw_error")
            replay_rel = repo.get("replay")
            row: dict[str, Any] = {
                "id": row_id,
                "group_comment_id": group.get("comment_id"),
                "comment_url": group.get("comment_url"),
                "group_title": group.get("title"),
                "group_stack": group.get("stack"),
                "repo": repo.get("repo"),
                "repo_sha": repo.get("repo_sha"),
                "raw_error": raw_rel,
                "replay": replay_rel,
                "last_requests": repo.get("last_requests", []),
                "reported_method": _last_request_method(repo.get("last_requests", [])),
                "artifact_status": "readable",
                "status": "pending-triage",
            }
            missing: list[str] = []
            if acquired_artifacts is not None:
                artifact_path = raw_rel or replay_rel
                artifact_root = (
                    pathlib.PurePosixPath(artifact_path).parts[0]
                    if isinstance(artifact_path, str)
                    and pathlib.PurePosixPath(artifact_path).parts
                    else None
                )
                if artifact_root not in acquired_artifacts:
                    missing.append("artifact-not-acquired")
            for field, relative in (("raw_error", raw_rel), ("replay", replay_rel)):
                if not relative:
                    missing.append(field)
                    continue
                try:
                    path = resolve_inside(run_dir, relative)
                except ValidationError:
                    missing.append(f"{field}:unsafe-path")
                    continue
                if not path.is_file() or path.stat().st_size == 0:
                    missing.append(field)
                else:
                    row[f"{field}_sha256"] = sha256_file(path)
                    row[f"{field}_bytes"] = path.stat().st_size
            if missing:
                row.update({
                    "artifact_status": "missing-or-empty",
                    "status": "blocked-artifact",
                    "artifact_problems": missing,
                })
            elif raw_rel:
                classified = classify_raw_error(
                    resolve_inside(run_dir, raw_rel),
                    row["reported_method"],
                )
                row.update(classified)
                row["host_evidence"] = {
                    "raw_error_sha256": row["raw_error_sha256"],
                    "message": classified["message"],
                    "symptom_class": classified["symptom_class"],
                    "stack_signature": classified["stack_signature"],
                    "signature_source": classified["signature_source"],
                }
            inventory.append(row)
    return inventory


def run_identity(manifest: dict[str, Any]) -> dict[str, Any]:
    tracking = manifest.get("tracking_issue") or {}
    build = manifest.get("build") or {}
    compiler = manifest.get("compiler") or {}
    return {
        "tracking_repo": tracking.get("repo"),
        "tracking_issue": tracking.get("number"),
        "build_id": build.get("id"),
        "compiler_sha": compiler.get("sha"),
    }


def _last_request_method(requests: list[Any]) -> str:
    for request in reversed(requests):
        if isinstance(request, dict) and isinstance(request.get("method"), str):
            return request["method"]
    return "unknown"


def classify_raw_error(path: pathlib.Path, fallback_method: str) -> dict[str, Any]:
    text = path.read_text(encoding="utf-8", errors="replace")
    lines = text.splitlines()
    first = lines[0].strip() if lines else ""
    has_method = bool(re.fullmatch(r"(?:[A-Za-z_$][\w.$-]*/[\w.$/-]+|unknown)", first))
    method = first if has_method else fallback_method
    message = next((line.strip() for line in lines[1 if has_method else 0:] if line.strip()), "")
    frames = normalize_frames(text)

    if "WARNING: DATA RACE" in text:
        symptom = "race"
    elif "fatal error:" in text:
        symptom = "fatal"
    elif re.search(r"(?m)^panic:", text) and "panic handling request" not in text:
        symptom = "panic"
    elif "panic handling request" in text:
        symptom = "recovered"
    elif CATCH_ALL in text or _is_status_json(text):
        symptom = "stackless"
    elif frames:
        symptom = "recovered"
    else:
        symptom = "unknown"

    if symptom == "stackless":
        status = "needs-replay"
        signature = ""
        signature_source = "none"
    elif frames:
        signature = "\n".join(frames[:8])
        signature_source = "raw-error-stack"
        status = "classified"
    else:
        signature = ""
        signature_source = "none"
        status = "needs-triage"

    return {
        "reported_method": method or fallback_method,
        "message": message,
        "symptom_class": symptom,
        "stack_frames": frames,
        "stack_signature": signature,
        "signature_source": signature_source,
        "status": status,
    }


def _is_status_json(text: str) -> bool:
    try:
        value = json.loads(text)
    except json.JSONDecodeError:
        return False
    return isinstance(value, dict) and ("statusCounts" in value or "lspRequestStats" in value)


def normalize_frames(text: str) -> list[str]:
    frames: list[str] = []
    in_first_goroutine = False
    for raw in text.splitlines():
        line = raw.strip()
        if re.fullmatch(r"goroutine \d+ \[[^\]]+\]:", line):
            if in_first_goroutine:
                break
            in_first_goroutine = True
            continue
        frame = _normalize_frame_line(line)
        if frame is None:
            continue
        if not frames or frames[-1] != frame:
            frames.append(frame)
    return frames


def normalize_failure_stack(text: str) -> tuple[str | None, list[str]]:
    if re.search(r"(?m)^fatal error:", text):
        kind = "fatal"
    elif "panic handling request" in text:
        kind = "recovered"
    elif re.search(r"(?m)^panic:", text):
        kind = "panic"
    elif re.search(r"\bRecoverAndFail\(", text):
        kind = "recovered"
    else:
        return None, []
    lines = text.splitlines()
    stack_start = next(
        (
            index + 1
            for index, line in enumerate(lines)
            if re.fullmatch(r"goroutine \d+ \[[^\]]+\]:", line.strip())
        ),
        None,
    )
    if stack_start is None:
        return None, []
    frames: list[str] = []
    for index in range(stack_start, len(lines)):
        raw = lines[index]
        if (
            index > stack_start
            and re.fullmatch(r"goroutine \d+ \[[^\]]+\]:", raw.strip())
        ):
            break
        frame = _normalize_frame_line(raw.strip())
        if frame is None:
            continue
        following = next(
            (line for line in lines[index + 1:index + 4] if line.strip()),
            "",
        )
        if re.search(r"\.go:\d+(?:\s|$)", following) is None:
            continue
        if not frames or frames[-1] != frame:
            frames.append(frame)
    return kind, frames


def _normalize_frame_line(line: str) -> str | None:
    prefix = next((prefix for prefix in FRAME_PREFIXES if line.startswith(prefix)), None)
    if not prefix:
        return None
    frame = line[len(prefix):]
    receiver_end = frame.find(").")
    args = frame.find("(", receiver_end + 2) if receiver_end >= 0 else frame.find("(")
    if args >= 0:
        frame = frame[:args]
    frame = frame.replace(".(*", ".").replace(").", ".").replace("(", "")
    frame = re.sub(r"\[[^\]]*\]", "", frame)
    if any(part in frame for part in IGNORED_FRAME_PARTS):
        return None
    return frame


def provisional_clusters(inventory: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in inventory:
        if row["status"] == "blocked-artifact":
            continue
        signature = row.get("stack_signature")
        if signature:
            key = f"{row.get('symptom_class')}|{signature}"
        else:
            # Stackless artifacts must stay separate until replay proves equivalence.
            key = f"unresolved|{row['id']}"
        grouped[key].append(row)

    result = []
    for key, rows in sorted(grouped.items()):
        signature = rows[0].get("stack_signature") or key
        result.append({
            "provisional_id": stable_bug_id(signature),
            "identity_material": signature,
            "inventory_ids": [row["id"] for row in rows],
            "symptom_class": rows[0].get("symptom_class", "unknown"),
            "stack_signature": rows[0].get("stack_signature", ""),
            "reported_methods": sorted({row.get("reported_method", "unknown") for row in rows}),
            "repos": sorted({row.get("repo") for row in rows if row.get("repo")}),
            "status": "pending-agent-triage",
        })
    return result


def stable_bug_id(identity_material: str) -> str:
    return "sl-" + hashlib.sha256(identity_material.strip().encode()).hexdigest()[:12]


def validate_triage_result(
    result: dict[str, Any],
    inventory: list[dict[str, Any]],
    *,
    return_inventory: bool = False,
) -> list[dict[str, Any]] | tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    reject_unknown_fields(result, {"schema", "inventory_updates", "bugs"}, "triage result")
    if type(result.get("schema")) is not int or result["schema"] != 1:
        raise ValidationError("triage result schema must be 1")
    candidate_inventory = copy.deepcopy(inventory)
    rows = {row["id"]: row for row in candidate_inventory}
    assigned: set[str] = set()
    bugs: list[dict[str, Any]] = []
    identities: set[str] = set()

    updates = result.get("inventory_updates", [])
    if not isinstance(updates, list):
        raise ValidationError("inventory_updates must be an array")
    for update in updates:
        if not isinstance(update, dict) or update.get("inventory_id") not in rows:
            raise ValidationError("inventory update references an unknown row")
        reject_unknown_fields(update, {
            "inventory_id",
            "symptom_class",
            "reported_method",
            "message",
            "stack_signature",
            "signature_source",
            "status",
        }, "inventory update")
        require_string_value(update.get("inventory_id"), "inventory_id")
        row = rows[update["inventory_id"]]
        for field in ("reported_method", "message", "stack_signature", "signature_source"):
            if field in update:
                row[field] = require_string_value(
                    update[field],
                    f"inventory update {field}",
                    allow_empty=True,
                )
        if "symptom_class" in update:
            symptom = require_string_value(update["symptom_class"], "inventory symptom_class")
            if symptom not in SYMPTOM_CLASSES:
                raise ValidationError(f"unsupported inventory symptom_class: {symptom}")
            row["symptom_class"] = symptom
        if "status" in update:
            status = require_string_value(update["status"], "inventory status")
            if status not in TRIAGE_STATUSES:
                raise ValidationError(f"unsupported inventory status: {status}")
            row["status"] = status

    required = {row_id for row_id, row in rows.items() if row["status"] != "blocked-artifact"}

    raw_bugs = result.get("bugs")
    if not isinstance(raw_bugs, list):
        raise ValidationError("triage result bugs must be an array")
    for index, bug in enumerate(raw_bugs):
        if not isinstance(bug, dict):
            raise ValidationError(f"bugs[{index}] must be an object")
        reject_unknown_fields(bug, {
            "identity_material",
            "inventory_ids",
            "stack_signature",
            "symptom_class",
            "message",
            "trigger_request",
            "needs_race",
            "needs_node_modules",
            "needs_mid_edit",
            "repro_harness",
            "root_cause_hypothesis",
            "status",
            "aliases",
        }, f"bugs[{index}]")
        ids = bug.get("inventory_ids")
        if (
            not isinstance(ids, list)
            or not ids
            or any(not isinstance(row_id, str) or not row_id for row_id in ids)
        ):
            raise ValidationError(f"bugs[{index}].inventory_ids must be non-empty")
        unknown = set(ids) - required
        if unknown:
            raise ValidationError(f"bugs[{index}] references unknown/blocked rows: {sorted(unknown)}")
        duplicates = assigned.intersection(ids)
        if duplicates:
            raise ValidationError(f"inventory rows assigned more than once: {sorted(duplicates)}")
        assigned.update(ids)
        identity_value = bug.get("identity_material")
        if identity_value is None:
            identity_value = bug.get("stack_signature")
        identity = require_string_value(identity_value, f"bugs[{index}].identity_material").strip()
        if not identity:
            raise ValidationError(f"bugs[{index}] has no identity material")
        if identity in identities:
            raise ValidationError(f"duplicate bug identity material: {identity!r}")
        identities.add(identity)
        item = dict(bug)
        symptom = require_string_value(item.get("symptom_class"), f"bugs[{index}].symptom_class")
        if symptom not in SYMPTOM_CLASSES - {"stackless", "unknown"}:
            raise ValidationError(f"unsupported bugs[{index}].symptom_class: {symptom}")
        for field in (
            "stack_signature",
            "message",
            "trigger_request",
            "root_cause_hypothesis",
        ):
            require_string_value(item.get(field), f"bugs[{index}].{field}", allow_empty=True)
        for field in ("needs_race", "needs_node_modules", "needs_mid_edit"):
            if not isinstance(item.get(field), bool):
                raise ValidationError(f"bugs[{index}].{field} must be boolean")
        harness = require_string_value(item.get("repro_harness"), f"bugs[{index}].repro_harness")
        if harness not in REPRO_HARNESSES:
            raise ValidationError(f"unsupported bugs[{index}].repro_harness: {harness}")
        status = require_string_value(item.get("status"), f"bugs[{index}].status")
        if status != "pending-worker":
            raise ValidationError(f"bugs[{index}].status must be pending-worker")
        aliases = item.get("aliases", [])
        if not isinstance(aliases, list) or any(not isinstance(alias, str) for alias in aliases):
            raise ValidationError(f"bugs[{index}].aliases must be an array of strings")
        item["bug_id"] = stable_bug_id(identity)
        item["identity_material"] = identity
        item["repos"] = sorted({rows[row_id].get("repo") for row_id in ids if rows[row_id].get("repo")})
        item["comment_links"] = sorted({
            rows[row_id].get("comment_url") for row_id in ids if rows[row_id].get("comment_url")
        })
        item["aliases"] = aliases
        bugs.append(item)
    missing = required - assigned
    if missing:
        raise ValidationError(f"triage omitted inventory rows: {sorted(missing)}")
    validate_reconciliation(candidate_inventory, bugs)
    if return_inventory:
        return candidate_inventory, bugs
    return bugs


def validate_reconciliation(inventory: list[dict[str, Any]], bugs: list[dict[str, Any]]) -> None:
    expected = {row["id"] for row in inventory if row["status"] != "blocked-artifact"}
    actual: list[str] = [row_id for bug in bugs for row_id in bug.get("inventory_ids", [])]
    if len(actual) != len(set(actual)):
        raise ValidationError("bug table assigns an inventory row more than once")
    if set(actual) != expected:
        raise ValidationError(
            f"bug table does not reconcile: missing={sorted(expected - set(actual))}, "
            f"extra={sorted(set(actual) - expected)}"
        )


def require_string_value(value: Any, name: str, *, allow_empty: bool = False) -> str:
    if not isinstance(value, str) or (not allow_empty and not value.strip()):
        raise ValidationError(f"{name} must be a string")
    return value
