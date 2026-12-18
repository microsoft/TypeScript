from __future__ import annotations

import pathlib
import re
import shlex
from typing import Any

from .common import atomic_write_json, atomic_write_text


def write_reports(state: dict[str, Any], run_dir: pathlib.Path) -> None:
    atomic_write_json(run_dir / "bugs.json", state.get("bugs", []))
    atomic_write_text(run_dir / "summary.md", render_summary(state))


def render_summary(state: dict[str, Any]) -> str:
    manifest = state.get("manifest", {})
    inventory = state.get("inventory", [])
    bugs = state.get("bugs", [])
    blocked = [row for row in inventory if row.get("status") == "blocked-artifact"]
    actionable = [
        bug for bug in bugs
        if (
            bug.get("status") == "budget-exhausted"
            or str(bug.get("status", "")).startswith("blocked-")
            or str(bug.get("verification_status", "")).startswith("blocked-")
            or str(bug.get("publication_status", "")).startswith("blocked-")
        )
    ]
    triage_complete = state.get("phases", {}).get("triage", {}).get("status") == "complete"
    if triage_complete:
        bug_count = f"**{len(bugs)}**"
    else:
        bug_count = (
            f"**pending** ({len(state.get('provisional_bugs', []))} provisional clusters)"
        )
    lines = [
        f"# ServerErrors triage: {manifest.get('tracking_issue', {}).get('title', state.get('issue', 'unknown'))}",
        "",
        f"- Tracking report: {manifest.get('tracking_issue', {}).get('html_url', state.get('issue'))}",
        f"- Build: {manifest.get('build', {}).get('id', 'unknown')}",
        f"- Compiler: `{manifest.get('compiler', {}).get('sha') or 'unknown'}` "
        f"({manifest.get('compiler', {}).get('resolution', 'unknown')})",
        f"- Artifact rows: **{len(inventory)}** ({len(blocked)} blocked)",
        f"- Distinct bugs: {bug_count}",
    ]
    stats = manifest.get("run_stats", {})
    if stats:
        lines.extend([
            f"- Timeouts (not triaged as crashes): **{stats.get('Timeout', 0)}**",
            f"- Unknown failures (not triaged as crashes): **{stats.get('Unknown failure', 0)}**",
        ])
    lines.extend([
        "",
        "| Bug | Status | Class | Request | Repositories | Test / fix |",
        "|---|---|---|---|---|---|",
    ])
    for bug in bugs:
        result = bug.get("worker_result") or {}
        target = result.get("test_path") or _fixed_by(result.get("fixed_by_pr")) or "—"
        repos = "<br>".join(bug.get("repos", [])) or "—"
        status = bug.get("status", "unknown")
        if bug.get("publication_status"):
            status = f"{status} ({bug['publication_status']})"
        lines.append(
            f"| `{bug.get('bug_id')}` | {status} | "
            f"{bug.get('symptom_class', 'unknown')} | `{bug.get('trigger_request', 'unknown')}` | "
            f"{repos} | {target} |"
        )
    if not bugs and not triage_complete:
        lines.append("| — | pending triage | — | — | — | — |")
    if blocked:
        lines.extend(["", "## Blocked artifacts", ""])
        for row in blocked:
            lines.append(f"- `{row['id']}` {row.get('repo')}: {', '.join(row.get('artifact_problems', []))}")
    if actionable:
        lines.extend(["", "## Actionable", ""])
        for bug in actionable:
            reason = (
                bug.get("publication_status")
                if str(bug.get("publication_status", "")).startswith("blocked-")
                else (
                    bug.get("verification_status")
                    if str(bug.get("verification_status", "")).startswith("blocked-")
                    else bug.get("status")
                )
            )
            reason_detail = bug.get("publication_block_reason")
            if reason_detail and reason == bug.get("publication_status"):
                reason = f"{reason}: {reason_detail}"
            lines.append(f"- `{bug['bug_id']}`: {reason}")
    warnings = state.get("fetch_warnings", [])
    if warnings:
        lines.extend(["", "## Acquisition warnings", "", "```text", *warnings, "```"])
    lines.append("")
    return "\n".join(lines)


def _fixed_by(value: Any) -> str | None:
    if isinstance(value, dict):
        return value.get("url") or value.get("number")
    return value if isinstance(value, str) else None


def issue_title(bug: dict[str, Any]) -> str:
    result = bug.get("worker_result") or {}
    root = str(result.get("root_cause") or bug.get("root_cause_hypothesis") or bug.get("message") or "server crash")
    first = re.split(r"(?<=[.!?])\s+", root.strip(), maxsplit=1)[0].rstrip(".")
    prefix = {
        "fourslash": "Language service crash",
        "compiler": "Compiler crash",
        "white-box": "Language service resource blow-up",
        "server-lifecycle": "Language server termination",
    }.get(bug.get("repro_harness"), "Server crash")
    title = f"{prefix}: {first}"
    return title[:240].rstrip()


def render_issue(bug: dict[str, Any], manifest: dict[str, Any], patch: str) -> str:
    result = bug["worker_result"]
    command, revision, fixed_signature = _host_reproduction_details(bug)
    links = ", ".join(f"[comment]({url})" for url in bug.get("comment_links", []))
    return f"""<!-- serverlog-bug: {bug['bug_id']} -->
### Summary
{result['root_cause']}

### Minimal repro
```ts
{result['minimal_trigger']}
```

Request: `{bug.get('trigger_request', 'unknown')}`.

### Regression test
`{result['test_path']}`

Command: `{command}`

Fails on `main` @ `{revision}` with:
```text
{fixed_signature}
```

<details><summary>Patch</summary>

```diff
{patch.rstrip()}
```
</details>

### Observed in
[ServerErrors]({manifest['tracking_issue']['html_url']}) build {manifest['build']['id']},
compiler `{manifest['compiler'].get('sha') or 'unknown'}`; {len(bug.get('repos', []))} repositories:
{links}.

<sub>serverlog-bug: {bug['bug_id']}</sub>
"""


def _host_reproduction_details(bug: dict[str, Any]) -> tuple[str, str, str]:
    verifier = bug.get("verifier_result") or {}
    host = verifier.get("host_verification") or {}
    current = host.get("current") if isinstance(host, dict) else None
    if not (
        verifier.get("status") == "verified"
        and verifier.get("verification_mode") == "patch"
        and verifier.get("current_verified") is True
        and verifier.get("failure_signature_matches") is True
        and verifier.get("cleanup") is True
        and isinstance(host, dict)
        and host.get("authority") == "host"
        and isinstance(host.get("patch_sha256"), str)
        and re.fullmatch(r"[0-9a-f]{64}", host["patch_sha256"]) is not None
        and isinstance(current, dict)
        and current.get("verified") is True
        and current.get("signature_matches") is True
    ):
        return "not recorded", "unknown", "not recorded"

    raw_command = current.get("command")
    command = (
        shlex.join(raw_command)
        if isinstance(raw_command, list)
        and raw_command
        and all(isinstance(part, str) for part in raw_command)
        else "not recorded"
    )
    revision = current.get("revision")
    if not isinstance(revision, str) or re.fullmatch(r"[0-9a-f]{40}", revision) is None:
        revision = "unknown"
    signature = current.get("signature")
    if not isinstance(signature, str) or not signature.strip():
        failure_kind = current.get("failure_kind")
        frames = current.get("normalized_frames")
        parts = [
            item for item in (
                failure_kind if isinstance(failure_kind, str) else None,
                *(
                    frames
                    if isinstance(frames, list)
                    and all(isinstance(frame, str) for frame in frames)
                    else []
                ),
            )
            if item
        ]
        signature = "\n".join(parts) if parts else "not recorded"
    return command, revision, signature
