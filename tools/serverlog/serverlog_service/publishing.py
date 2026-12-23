from __future__ import annotations

import contextlib
import hashlib
import json
import os
import pathlib
import re
import shutil
import stat
import subprocess
import tempfile
import urllib.parse
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from .common import (
    ServiceError,
    ValidationError,
    atomic_write_json,
    atomic_write_text,
    exclusive_lock,
    read_json,
    sha256_file,
    utc_now,
)
from .analysis import run_identity
from .reporting import issue_title, render_issue, write_reports

ISSUE_STATUSES = {"live-repro", "algorithmic-resource-repro", "regression"}
PATCH_STATUSES = ISSUE_STATUSES | {"fixed-upstream-test-added"}
ALLOWED_TEST_PREFIXES = (
    "tsc/testdata/tests/cases/compiler/",
    "tsc/testdata/baselines/reference/",
    "tsc/internal/fourslash/tests/",
    "testdata/tests/cases/compiler/",
    "testdata/baselines/reference/",
    "internal/fourslash/tests/",
)
PUBLISH_PLAN_SCHEMA = 3
BUNDLE_SCHEMA = 2
MAX_ISSUE_BODY_CHARS = 65_536


class GitHubClient:
    def __init__(self, repo: str):
        self.repo = repo

    def _run(self, args: list[str]) -> str:
        process = subprocess.run(["gh", *args], capture_output=True, text=True)
        if process.returncode:
            raise ServiceError(f"gh {' '.join(args)} failed: {process.stderr.strip()}")
        return process.stdout

    def search_bug(self, bug_id: str) -> list[dict[str, Any]]:
        output = self._run([
            "search",
            "issues",
            f"serverlog-bug: {bug_id}",
            "--repo",
            self.repo,
            "--include-prs",
            "--limit",
            "20",
            "--json",
            "number,title,url,state,isPullRequest",
        ])
        return json.loads(output)

    def list_candidate_issues(self, since: str) -> list[dict[str, Any]]:
        query = urllib.parse.urlencode({
            "state": "all",
            "per_page": "100",
            "since": since,
            "sort": "created",
            "direction": "desc",
        })
        output = self._run([
            "api",
            "--paginate",
            f"repos/{self.repo}/issues?{query}",
            "--jq",
            ".[] | select(.pull_request == null) | "
            "{id, number, title, url: .html_url, state, body, repository_url, "
            "author: {id: .user.id, login: .user.login}}",
        ])
        try:
            issues = [json.loads(line) for line in output.splitlines() if line.strip()]
        except json.JSONDecodeError as exc:
            raise ServiceError(f"cannot parse issues for {self.repo}: {exc}") from exc
        return issues

    def issue_comments(self, number: int) -> list[dict[str, Any]]:
        output = self._run([
            "api",
            "--paginate",
            f"repos/{self.repo}/issues/{number}/comments",
            "--jq",
            ".[] | {id, body, html_url, issue_url, "
            "author: {id: .user.id, login: .user.login}}",
        ])
        try:
            return [json.loads(line) for line in output.splitlines() if line.strip()]
        except json.JSONDecodeError as exc:
            raise ServiceError(f"cannot parse comments for {self.repo}#{number}: {exc}") from exc

    def create_issue(self, title: str, body_file: pathlib.Path, labels: list[str], assignees: list[str]) -> str:
        args = ["issue", "create", "--repo", self.repo, "--title", title, "--body-file", str(body_file)]
        for label in labels:
            args.extend(["--label", label])
        for assignee in assignees:
            args.extend(["--assignee", assignee])
        return self._run(args).strip()

    def authenticated_identity(
        self,
        *,
        expected_login: str | None = None,
        expected_id: int | None = None,
    ) -> dict[str, Any]:
        try:
            identity = json.loads(self._run([
                "api",
                "user",
                "--jq",
                "{id, login}",
            ]))
            if (
                type(identity.get("id")) is not int
                or not isinstance(identity.get("login"), str)
            ):
                raise ValidationError("authenticated GitHub user identity is invalid")
            if expected_login is not None or expected_id is not None:
                if (
                    identity["login"].lower() != (expected_login or "").lower()
                    or identity["id"] != expected_id
                ):
                    raise ValidationError(
                        "authenticated GitHub user does not match the expected publisher"
                    )
            identity["authentication"] = "user"
            return identity
        except ValidationError:
            raise
        except (ServiceError, json.JSONDecodeError, TypeError, AttributeError):
            try:
                if (
                    not isinstance(expected_login, str)
                    or re.fullmatch(
                        r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\[bot\]",
                        expected_login,
                    ) is None
                    or type(expected_id) is not int
                    or expected_id <= 0
                ):
                    raise ValidationError(
                        "installation publisher requires a trusted expected login and ID"
                    )
                capability = json.loads(self._run([
                    "api",
                    "installation/repositories",
                    "--jq",
                    "{total_count}",
                ]))
                if (
                    type(capability.get("total_count")) is not int
                    or capability["total_count"] < 0
                ):
                    raise ValidationError(
                        "authenticated GitHub installation capability is invalid"
                    )
                identity = json.loads(self._run([
                    "api",
                    f"users/{expected_login}",
                    "--jq",
                    "{id, login}",
                ]))
                if (
                    type(identity.get("id")) is not int
                    or identity.get("login", "").lower() != expected_login.lower()
                    or identity["id"] != expected_id
                ):
                    raise ValidationError(
                        "GitHub App bot identity does not match the trusted publisher"
                    )
                installation = json.loads(self._run([
                    "api",
                    "installation",
                    "--jq",
                    "{id, app_slug}",
                ]))
                expected_app_slug = expected_login.removesuffix("[bot]")
                if (
                    not isinstance(installation, dict)
                    or type(installation.get("id")) is not int
                    or installation.get("id") <= 0
                    or installation.get("app_slug") != expected_app_slug
                ):
                    raise ValidationError(
                        "GitHub App installation identity does not match the expected publisher"
                    )
                return {
                    **identity,
                    "authentication": "installation",
                    "installation_repository_count": capability["total_count"],
                    "installation_id": installation["id"],
                    "installation_app_slug": installation["app_slug"],
                }
            except ValidationError:
                raise
            except (ServiceError, json.JSONDecodeError, TypeError, AttributeError) as exc:
                raise ValidationError(
                    "cannot authenticate publisher as a user or GitHub App installation"
                ) from exc

    def workflow_run_attempt(self, run_id: int, run_attempt: int) -> dict[str, Any]:
        try:
            result = json.loads(self._run([
                "api",
                f"repos/{self.repo}/actions/runs/{run_id}/attempts/{run_attempt}",
            ]))
        except (json.JSONDecodeError, TypeError) as exc:
            raise ValidationError("source workflow attempt response is invalid") from exc
        if not isinstance(result, dict):
            raise ValidationError("source workflow attempt response is invalid")
        return result

    def repository_default_branch(self) -> str:
        try:
            result = json.loads(self._run([
                "api",
                f"repos/{self.repo}",
                "--jq",
                "{default_branch}",
            ]))
        except (json.JSONDecodeError, TypeError) as exc:
            raise ValidationError("repository metadata response is invalid") from exc
        branch = result.get("default_branch") if isinstance(result, dict) else None
        if not isinstance(branch, str) or not branch:
            raise ValidationError("repository default branch is invalid")
        return branch

    def repository_metadata(self) -> dict[str, Any]:
        return json.loads(self._run([
            "api",
            f"repos/{self.repo}",
            "--jq",
            "{id, full_name}",
        ]))

    def issue(self, number: int) -> dict[str, Any]:
        return json.loads(self._run([
            "api",
            f"repos/{self.repo}/issues/{number}",
            "--jq",
            "{id, number, url: .html_url, repository_url, state, body, "
            "isPullRequest: (.pull_request != null), "
            "author: {id: .user.id, login: .user.login}}",
        ]))

    def comment(self, number: int, body_file: pathlib.Path) -> None:
        self._run(["issue", "comment", str(number), "--repo", self.repo, "--body-file", str(body_file)])

    def edit_comment(self, comment_id: int, body_file: pathlib.Path) -> None:
        self._run([
            "api",
            "--method",
            "PATCH",
            f"repos/{self.repo}/issues/comments/{comment_id}",
            "-F",
            f"body=@{body_file}",
        ])


def validate_patch(
    patch: str,
    bug: dict[str, Any],
    manifest: dict[str, Any],
) -> tuple[list[str], list[str]]:
    paths: list[str] = []
    violations: list[str] = []
    if len(patch.encode("utf-8")) > 2 * 1024 * 1024:
        violations.append("patch exceeds 2 MiB safety limit")
    for forbidden_header in (
        "GIT binary patch",
        "Binary files ",
        "rename from ",
        "rename to ",
        "copy from ",
        "copy to ",
    ):
        if forbidden_header in patch:
            violations.append(f"unsupported patch operation: {forbidden_header.strip()}")
    sections = re.split(r"(?=^diff --git )", patch, flags=re.M)
    for section in sections:
        if not section.startswith("diff --git "):
            continue
        header = section.splitlines()[0]
        match = re.fullmatch(r"diff --git a/(.+) b/(.+)", header)
        if not match:
            violations.append(f"malformed diff header: {header}")
            continue
        header_old, header_new = match.groups()
        old_match = re.search(r"^--- (.+)$", section, re.M)
        new_match = re.search(r"^\+\+\+ (.+)$", section, re.M)
        if not old_match or not new_match:
            violations.append(f"missing path headers for: {header}")
            continue
        old_raw, new_raw = old_match.group(1).strip(), new_match.group(1).strip()
        old_path = _strip_diff_prefix(old_raw, "a/")
        new_path = _strip_diff_prefix(new_raw, "b/")
        effective_paths = [path for path in (old_path, new_path) if path is not None]
        paths.extend(effective_paths)
        if new_raw == "/dev/null":
            violations.append(f"unsupported patch operation: deletion of {old_path or header_old}")
        if old_path is not None and old_path != header_old:
            violations.append(f"diff old path mismatch: {old_path} != {header_old}")
        if new_path is not None and new_path != header_new:
            violations.append(f"diff new path mismatch: {new_path} != {header_new}")
        mode_headers = re.findall(
            r"^(?:old mode|new mode|new file mode|deleted file mode) (\d+)$",
            section,
            re.M,
        )
        if "deleted file mode" in section:
            violations.append("unsupported patch operation: deleted file mode")
        if "old mode " in section or "new mode " in section:
            violations.append("unsupported patch operation: type/mode change")
        for mode in mode_headers:
            if mode not in {"100644", "100755"}:
                violations.append(f"unsupported patch mode: {mode}")
        index_match = re.search(r"^index [0-9a-f]+\.\.[0-9a-f]+(?: (\d+))?$", section, re.M)
        if index_match and index_match.group(1) and index_match.group(1) not in {"100644", "100755"}:
            violations.append(f"unsupported patch mode: {index_match.group(1)}")
    if not paths:
        violations.append("patch contains no added/modified paths")
    for path in sorted(set(paths)):
        pure_path = pathlib.PurePosixPath(path)
        if pure_path.is_absolute() or ".." in pure_path.parts:
            violations.append(f"unsafe patch path: {path}")
            continue
        if path.startswith(ALLOWED_TEST_PREFIXES):
            continue
        if (path.startswith(("tsc/internal/", "internal/")) and path.endswith("_test.go")):
            continue
        violations.append(f"non-test path: {path}")

    added_content = "\n".join(
        line[1:]
        for line in patch.splitlines()
        if line.startswith("+") and not line.startswith("+++")
    )
    forbidden = {"node_modules"}
    for repo in bug.get("repos", []):
        forbidden.add(repo)
        forbidden.update(part for part in repo.split("/") if len(part) >= 4)
    for row in bug.get("inventory_rows", []):
        for field in ("raw_error", "replay"):
            value = row.get(field)
            if value:
                forbidden.add(pathlib.PurePosixPath(value).name)
    lower_added = added_content.lower()
    for term in sorted(forbidden, key=len, reverse=True):
        if term and term.lower() in lower_added:
            violations.append(f"provenance term found: {term}")
    issue_number = str(manifest["tracking_issue"]["number"])
    if re.search(rf"(?<!\d){re.escape(issue_number)}(?!\d)", added_content):
        violations.append(f"provenance term found: {issue_number}")
    return sorted(set(paths)), sorted(set(violations))


def _strip_diff_prefix(value: str, prefix: str) -> str | None:
    if value == "/dev/null":
        return None
    if not value.startswith(prefix):
        return value
    return value[len(prefix):]


def deterministic_gate(
    bug: dict[str, Any],
    manifest: dict[str, Any],
    repo_root: pathlib.Path,
    verifier_worktree: pathlib.Path,
) -> dict[str, Any]:
    result = bug.get("worker_result") or {}
    patch_value = result.get("test_patch")
    if not isinstance(patch_value, str):
        patch = ""
        violations = ["test_patch must be a string"]
    else:
        patch = patch_value
        _, violations = validate_patch(patch, bug, manifest)
    cleanliness = subprocess.run(
        ["git", "-C", str(verifier_worktree), "status", "--porcelain"],
        capture_output=True,
        text=True,
    )
    if cleanliness.returncode:
        violations.append(f"cannot inspect verifier worktree: {cleanliness.stderr.strip()}")
    elif cleanliness.stdout.strip():
        violations.append("verifier worktree is not clean")
    patch_applies = False
    effective_paths: list[str] = []
    if not violations or patch:
        patch_applies, effective_paths, applied_violations = _inspect_applied_patch(
            patch.encode("utf-8"),
            verifier_worktree,
        )
        violations.extend(applied_violations)
    after = subprocess.run(
        ["git", "-C", str(verifier_worktree), "status", "--porcelain"],
        capture_output=True,
        text=True,
    )
    if after.returncode:
        violations.append(f"cannot recheck verifier worktree: {after.stderr.strip()}")
    elif after.stdout.strip():
        violations.append("verifier worktree became dirty during deterministic validation")
    return {
        "patch_applies": patch_applies,
        "patch_paths": effective_paths,
        "patch_sha256": hashlib.sha256(patch.encode("utf-8")).hexdigest(),
        "patch_paths_valid": bool(effective_paths) and not any(
            item.startswith(("non-test path:", "unsafe patch path:", "unsupported effective"))
            for item in violations
        ),
        "generic_test": not any(item.startswith("provenance term found:") for item in violations),
        "generic_violations": sorted(set(violations)),
    }


def _inspect_applied_patch(
    patch: bytes,
    source_worktree: pathlib.Path,
) -> tuple[bool, list[str], list[str]]:
    validation_root = source_worktree.parent / f".patch-validation-{uuid.uuid4().hex}"
    patch_file = source_worktree.parent / f".patch-validation-{uuid.uuid4().hex}.patch"
    violations: list[str] = []
    paths: list[str] = []
    revision = subprocess.run(
        ["git", "-C", str(source_worktree), "rev-parse", "HEAD^{commit}"],
        capture_output=True,
        text=True,
    )
    if revision.returncode:
        return False, [], [f"cannot resolve verifier revision: {revision.stderr.strip()}"]
    try:
        patch_file.write_bytes(patch)
        add = subprocess.run(
            [
                "git",
                "-C",
                str(source_worktree),
                "worktree",
                "add",
                "--quiet",
                "--detach",
                str(validation_root),
                revision.stdout.strip(),
            ],
            capture_output=True,
            text=True,
        )
        if add.returncode:
            return False, [], [f"cannot create patch validation worktree: {add.stderr.strip()}"]
        apply = subprocess.run(
            ["git", "-C", str(validation_root), "apply", "--index", "--binary", str(patch_file)],
            capture_output=True,
            text=True,
        )
        if apply.returncode:
            return False, [], [f"git apply failed: {apply.stderr.strip()}"]
        raw = subprocess.run(
            [
                "git",
                "-C",
                str(validation_root),
                "diff",
                "--cached",
                "--raw",
                "-z",
                "--no-renames",
            ],
            capture_output=True,
        )
        if raw.returncode:
            return False, [], [
                "cannot inspect applied patch: "
                + raw.stderr.decode("utf-8", errors="replace").strip()
            ]
        records = [record for record in raw.stdout.split(b"\0") if record]
        index = 0
        while index < len(records):
            record = records[index]
            try:
                if b"\t" in record:
                    metadata, raw_path = record.split(b"\t", 1)
                    index += 1
                else:
                    metadata = record
                    raw_path = records[index + 1]
                    index += 2
                fields = metadata.decode("ascii").split()
                old_mode, new_mode, status = fields[0][1:], fields[1], fields[4]
                path = raw_path.decode("utf-8")
            except (UnicodeDecodeError, ValueError, IndexError):
                violations.append("cannot parse effective Git diff")
                break
            paths.append(path)
            if status not in {"A", "M"}:
                violations.append(f"unsupported effective patch operation {status}: {path}")
            if new_mode not in {"100644", "100755"}:
                violations.append(f"unsupported effective patch mode {new_mode}: {path}")
            if status == "M" and old_mode != new_mode:
                violations.append(f"unsupported effective mode change {old_mode}->{new_mode}: {path}")
            pure_path = pathlib.PurePosixPath(path)
            if pure_path.is_absolute() or ".." in pure_path.parts:
                violations.append(f"unsafe patch path: {path}")
            elif not (
                path.startswith(ALLOWED_TEST_PREFIXES)
                or (path.startswith(("tsc/internal/", "internal/")) and path.endswith("_test.go"))
            ):
                violations.append(f"non-test path: {path}")
        if not paths:
            violations.append("patch contains no effective added/modified paths")
        return True, sorted(set(paths)), violations
    finally:
        if validation_root.exists():
            subprocess.run(
                ["git", "-C", str(source_worktree), "worktree", "remove", "--force", str(validation_root)],
                capture_output=True,
            )
            shutil.rmtree(validation_root, ignore_errors=True)
        subprocess.run(
            ["git", "-C", str(source_worktree), "worktree", "prune"],
            capture_output=True,
        )
        patch_file.unlink(missing_ok=True)


def discover_existing(bugs: list[dict[str, Any]], client: GitHubClient) -> None:
    for bug in bugs:
        matches = client.search_bug(bug["bug_id"])
        bug["existing_matches"] = matches
        marker = f"<!-- serverlog-bug: {bug['bug_id']} -->"
        selected = None
        for item in matches:
            if not isinstance(item, dict):
                continue
            number = item.get("number")
            if (
                type(number) is not int
                or item.get("state") != "open"
                or item.get("isPullRequest")
            ):
                continue
            issue = client.issue(number)
            if not isinstance(issue, dict):
                continue
            if (
                issue.get("state") == "open"
                and not issue.get("isPullRequest")
                and marker in (issue.get("body") or "")
            ):
                selected = {
                    **item,
                    "number": issue.get("number", number),
                    "url": issue.get("url", item.get("url")),
                    "state": issue["state"],
                    "isPullRequest": False,
                }
                break
        bug["existing_issue"] = selected


def build_publish_plan(
    state: dict[str, Any],
    run_dir: pathlib.Path,
    *,
    repo: str,
) -> dict[str, Any]:
    actions: list[dict[str, Any]] = []
    manifest = state["manifest"]
    publication_report_changed = False
    for bug in state.get("bugs", []):
        if bug.pop("publication_status", None) is not None:
            publication_report_changed = True
        bug.pop("publication_block_reason", None)
        status = bug.get("status")
        if bug.get("existing_issue"):
            verifier = bug.get("verifier_result") or {}
            if status not in {"known-open", "live-repro", "regression"}:
                continue
            if not _verified_occurrence(verifier):
                continue
            occurrence_path = (
                run_dir
                / "bugs"
                / bug["bug_id"]
                / f"occurrence-build-{manifest['build']['id']}.md"
            )
            marker = (
                f"<!-- serverlog-occurrence: {bug['bug_id']} "
                f"build-{manifest['build']['id']} -->"
            )
            compiler_sha = manifest.get("compiler", {}).get("sha") or "unknown"
            repos = ", ".join(f"`{repo_name}`" for repo_name in bug.get("repos", [])) or "unknown"
            comments = ", ".join(
                f"[comment]({url})" for url in bug.get("comment_links", [])
            ) or "none"
            atomic_write_text(
                occurrence_path,
                f"{marker}\n"
                f"Observed again in [ServerErrors]({manifest['tracking_issue']['html_url']}) "
                f"build {manifest['build']['id']} at compiler `{compiler_sha}`.\n\n"
                f"Repositories: {repos}.\n\n"
                f"Report comments: {comments}.\n",
            )
            actions.append({
                "id": f"occurrence:{bug['bug_id']}:build-{manifest['build']['id']}",
                "kind": "update-existing",
                "bug_id": bug["bug_id"],
                "issue": bug["existing_issue"],
                "status": status,
                "marker": marker,
                "body_file": occurrence_path.relative_to(run_dir).as_posix(),
            })
            continue
        if status not in ISSUE_STATUSES:
            if status == "fixed-upstream-test-added":
                verifier = bug.get("verifier_result") or {}
                if not _verified_occurrence(verifier):
                    continue
                actions.append({
                    "id": f"test-only-pr:{bug['bug_id']}",
                    "kind": "test-only-pr-proposal",
                    "bug_id": bug["bug_id"],
                    "patch": (
                        run_dir / "bugs" / bug["bug_id"] / "test.patch"
                    ).relative_to(run_dir).as_posix(),
                    "fixed_by_pr": (bug.get("worker_result") or {}).get("fixed_by_pr"),
                })
            continue
        verifier = bug.get("verifier_result") or {}
        if (
            not _verified_occurrence(verifier)
            or _host_verified_existing_coverage(verifier)
        ):
            continue
        patch_path = run_dir / "bugs" / bug["bug_id"] / "test.patch"
        patch = patch_path.read_text(encoding="utf-8")
        issue_path = run_dir / "bugs" / bug["bug_id"] / "issue.md"
        issue_body = render_issue(bug, manifest, patch)
        atomic_write_text(issue_path, issue_body)
        if len(issue_body) > MAX_ISSUE_BODY_CHARS:
            bug["publication_status"] = "blocked-issue-body-too-large"
            bug["publication_block_reason"] = (
                f"rendered issue body has {len(issue_body)} characters; "
                f"GitHub permits at most {MAX_ISSUE_BODY_CHARS}"
            )
            publication_report_changed = True
            actions.append({
                "id": f"oversized-issue:{bug['bug_id']}",
                "kind": "skip-oversized-issue",
                "bug_id": bug["bug_id"],
                "body_file": issue_path.relative_to(run_dir).as_posix(),
                "status": bug["publication_status"],
                "reason": bug["publication_block_reason"],
            })
            continue
        actions.append({
            "id": f"create-issue:{bug['bug_id']}",
            "kind": "create-issue",
            "bug_id": bug["bug_id"],
            "repo": repo,
            "title": issue_title(bug),
            "body_file": issue_path.relative_to(run_dir).as_posix(),
        })
    if publication_report_changed:
        write_reports(state, run_dir)
    actions.append({
        "id": (
            f"summary:{manifest['tracking_issue']['repo']}#"
            f"{manifest['tracking_issue']['number']}:build-{manifest['build']['id']}"
        ),
        "kind": "upsert-summary",
        "tracking_issue": manifest["tracking_issue"]["number"],
        "tracking_repo": manifest["tracking_issue"]["repo"],
        "body_file": "summary.md",
        "marker": f"<!-- serverlog-run-summary: build-{manifest['build']['id']} -->",
    })
    identity = state.get("run_identity") or run_identity(manifest)
    state["run_identity"] = identity
    plan = {
        "schema": PUBLISH_PLAN_SCHEMA,
        "repo": repo,
        "dry_run": True,
        "created_at": state.setdefault("publication_created_at", utc_now()),
        "run_identity": identity,
        "source_workflow": state.get("source_workflow"),
        "actions": actions,
    }
    plan_path = run_dir / "publish-plan.json"
    atomic_write_json(plan_path, plan)
    plan_sha256 = sha256_file(plan_path)
    state["publish_plan_sha256"] = plan_sha256
    atomic_write_text(run_dir / "publish-plan.sha256", f"{plan_sha256}\n")
    bundle_sha256 = _write_bundle_manifest(run_dir, plan, plan_sha256)
    state["publication_bundle_sha256"] = bundle_sha256
    return plan


def _write_bundle_manifest(
    run_dir: pathlib.Path,
    plan: dict[str, Any],
    plan_sha256: str,
) -> str:
    references = {"bugs.json"}
    for action in plan["actions"]:
        for field in ("body_file", "patch"):
            if action.get(field):
                references.add(action[field])
    bugs_dir = run_dir / "bugs"
    if bugs_dir.is_dir():
        references.update(
            path.relative_to(run_dir).as_posix()
            for path in bugs_dir.glob("*/test.patch")
        )
    files = []
    for relative in sorted(references):
        data = _read_relative_file_no_symlinks(run_dir, relative)
        files.append({"path": relative, "sha256": hashlib.sha256(data).hexdigest()})
    atomic_write_json(
        run_dir / "bundle-manifest.json",
        {
            "schema": BUNDLE_SCHEMA,
            "run_identity": plan["run_identity"],
            "source_workflow": plan.get("source_workflow"),
            "plan_sha256": plan_sha256,
            "files": files,
        },
    )
    bundle_sha256 = sha256_file(run_dir / "bundle-manifest.json")
    atomic_write_text(run_dir / "publication-bundle.sha256", f"{bundle_sha256}\n")
    return bundle_sha256


def validate_publish_plan(
    plan: dict[str, Any],
    state: dict[str, Any],
    run_dir: pathlib.Path,
    *,
    confirm_repository: str,
    expected_plan_sha256: str,
    expected_bundle_sha256: str,
) -> tuple[str, str]:
    validated = _validate_publish_bundle(
        plan,
        state,
        run_dir,
        confirm_repository=confirm_repository,
        expected_plan_sha256=expected_plan_sha256,
        expected_bundle_sha256=expected_bundle_sha256,
    )
    return validated["plan_sha256"], validated["bundle_sha256"]


def _validate_publish_bundle(
    plan: dict[str, Any],
    state: dict[str, Any],
    run_dir: pathlib.Path,
    *,
    confirm_repository: str,
    expected_plan_sha256: str,
    expected_bundle_sha256: str,
) -> dict[str, Any]:
    if plan.get("schema") != PUBLISH_PLAN_SCHEMA:
        raise ValidationError(f"unsupported publish plan schema: {plan.get('schema')!r}")
    if plan.get("dry_run") is not True or not isinstance(plan.get("actions"), list):
        raise ValidationError("publish plan must be a dry-run plan with an actions array")
    identity = state.get("run_identity") or run_identity(state.get("manifest") or {})
    if plan.get("run_identity") != identity:
        raise ValidationError("publish plan belongs to a different run identity")
    if plan.get("source_workflow") != state.get("source_workflow"):
        raise ValidationError("publish plan source workflow does not match state")
    configured_repo = state.get("config", {}).get("upstream_repo")
    if not configured_repo:
        raise ValidationError("state has no configured upstream_repo")
    if plan.get("repo") != configured_repo or confirm_repository != configured_repo:
        raise ValidationError(
            "plan repo, state upstream_repo, and --confirm-repository must exactly match"
        )
    plan_bytes = _read_relative_file_no_symlinks(run_dir, "publish-plan.json")
    try:
        disk_plan = json.loads(plan_bytes)
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ValidationError(f"cannot parse publish plan: {exc}") from exc
    supplied_plan = {key: value for key, value in plan.items() if not key.startswith("_")}
    if disk_plan != supplied_plan:
        raise ValidationError("in-memory publish plan does not match authenticated on-disk plan")
    actual_digest = hashlib.sha256(plan_bytes).hexdigest()
    stored_digest = state.get("publish_plan_sha256")
    if (
        not expected_plan_sha256
        or actual_digest != expected_plan_sha256
        or actual_digest != stored_digest
    ):
        raise ValidationError("publish plan SHA-256 does not match expected and persisted digests")
    bundle_bytes = _read_relative_file_no_symlinks(run_dir, "bundle-manifest.json")
    actual_bundle_digest = hashlib.sha256(bundle_bytes).hexdigest()
    if (
        not expected_bundle_sha256
        or actual_bundle_digest != expected_bundle_sha256
        or actual_bundle_digest != state.get("publication_bundle_sha256")
    ):
        raise ValidationError(
            "publication bundle SHA-256 does not match expected and persisted digests"
        )
    manifest = state.get("manifest") or {}
    tracking = manifest.get("tracking_issue") or {}
    if tracking.get("repo") != configured_repo:
        raise ValidationError(
            "automated publication requires the tracking issue repository to exactly match "
            "the configured publication repository"
        )
    action_ids: set[str] = set()
    required_files = {"bugs.json"}
    summary_actions = 0
    for action in plan.get("actions", []):
        if not isinstance(action, dict):
            raise ValidationError("publish actions must be objects")
        action_id = action.get("id")
        if not isinstance(action_id, str) or not action_id or action_id in action_ids:
            raise ValidationError("publish actions must have unique stable IDs")
        action_ids.add(action_id)
        kind = action.get("kind")
        if kind not in {
            "create-issue",
            "skip-oversized-issue",
            "update-existing",
            "upsert-summary",
            "test-only-pr-proposal",
        }:
            raise ValidationError(f"unknown publish action: {kind!r}")
        if kind == "create-issue" and action.get("repo", configured_repo) != configured_repo:
            raise ValidationError("create-issue action cannot redirect repositories")
        if kind == "upsert-summary":
            summary_actions += 1
            if (
                action.get("tracking_repo") != tracking.get("repo")
                or action.get("tracking_issue") != tracking.get("number")
            ):
                raise ValidationError("summary action does not match the state tracking issue")
        for field in ("body_file", "patch"):
            if action.get(field):
                required_files.add(action[field])
                _validate_relative_path(action[field])
    if summary_actions != 1:
        raise ValidationError("publish plan must contain exactly one summary action")
    for bug in state.get("bugs", []):
        if bug.get("status") in PATCH_STATUSES:
            required_files.add(f"bugs/{bug['bug_id']}/test.patch")
    try:
        bundle = json.loads(bundle_bytes)
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ValidationError(f"cannot parse publication bundle manifest: {exc}") from exc
    if (
        not isinstance(bundle, dict)
        or bundle.get("schema") != BUNDLE_SCHEMA
        or bundle.get("plan_sha256") != actual_digest
        or bundle.get("run_identity") != identity
        or bundle.get("source_workflow") != state.get("source_workflow")
    ):
        raise ValidationError("publication bundle manifest does not match the publish plan")
    bundled_files: set[str] = set()
    verified_files: dict[str, bytes] = {}
    for entry in bundle.get("files", []):
        if not isinstance(entry, dict):
            raise ValidationError("publication bundle manifest contains an invalid entry")
        relative = entry.get("path")
        if not isinstance(relative, str):
            raise ValidationError("publication bundle path must be a string")
        _validate_relative_path(relative)
        data = _read_relative_file_no_symlinks(run_dir, relative)
        if hashlib.sha256(data).hexdigest() != entry.get("sha256"):
            raise ValidationError(f"publication bundle file digest mismatch: {entry.get('path')}")
        if relative in bundled_files:
            raise ValidationError(f"duplicate publication bundle path: {relative}")
        bundled_files.add(relative)
        verified_files[relative] = data
    missing_from_bundle = required_files - bundled_files
    if missing_from_bundle:
        raise ValidationError(
            f"publication bundle manifest omits required files: {sorted(missing_from_bundle)}"
        )
    for action in plan["actions"]:
        if action["kind"] not in {"create-issue", "skip-oversized-issue"}:
            continue
        body = verified_files[action["body_file"]].decode("utf-8")
        if action["kind"] == "create-issue" and len(body) > MAX_ISSUE_BODY_CHARS:
            raise ValidationError("create-issue body exceeds GitHub's 65,536-character limit")
        if action["kind"] == "skip-oversized-issue" and len(body) <= MAX_ISSUE_BODY_CHARS:
            raise ValidationError("skip-oversized-issue body is not oversized")
    bugs_by_id = {bug.get("bug_id"): bug for bug in state.get("bugs", [])}
    for action in plan["actions"]:
        if action["kind"] not in {
            "create-issue",
            "skip-oversized-issue",
            "update-existing",
        }:
            continue
        bug = bugs_by_id.get(action.get("bug_id"))
        if bug is None:
            raise ValidationError("publish action does not match a bug in state")
        verifier = bug.get("verifier_result") or {}
        if not _verified_occurrence(verifier):
            raise ValidationError("publish action is not backed by a complete verified result")
        if action["kind"] in {"create-issue", "skip-oversized-issue"}:
            if (
                bug.get("status") not in ISSUE_STATUSES
                or bug.get("existing_issue")
                or _host_verified_existing_coverage(verifier)
            ):
                raise ValidationError("issue action is not eligible for publication")
        elif action["kind"] == "update-existing":
            existing_issue = bug.get("existing_issue")
            action_issue = action.get("issue")
            if (
                bug.get("status") not in {"known-open", "live-repro", "regression"}
                or not isinstance(existing_issue, dict)
                or not isinstance(action_issue, dict)
                or action_issue.get("number") != existing_issue.get("number")
                or action_issue.get("url") != existing_issue.get("url")
            ):
                raise ValidationError("existing-issue action is not eligible for publication")
    return {
        "plan_sha256": actual_digest,
        "bundle_sha256": actual_bundle_digest,
        "run_identity": identity,
        "files": verified_files,
    }


def _verified_occurrence(verifier: dict[str, Any]) -> bool:
    if verifier.get("verification_mode") == "known-open-occurrence":
        return _verified_known_open_occurrence(verifier)
    host = verifier.get("host_verification")
    run_base = host.get("run_base") if isinstance(host, dict) else None
    current = host.get("current") if isinstance(host, dict) else None
    common_claims = (
        verifier.get("status") == "verified"
        and verifier.get("patch_applies") is True
        and verifier.get("patch_paths_valid") is True
        and verifier.get("generic_test") is True
        and verifier.get("run_base_verified") is True
        and verifier.get("failure_signature_matches") is True
        and verifier.get("cleanup") is True
        and isinstance(host, dict)
        and host.get("authority") == "host"
        and isinstance(host.get("patch_sha256"), str)
        and re.fullmatch(r"[0-9a-f]{64}", host["patch_sha256"]) is not None
        and isinstance(run_base, dict)
        and run_base.get("verified") is True
        and host.get("signature_matches") is True
    )
    if not common_claims:
        return False
    return (
        verifier.get("current_verified") is True
        and isinstance(current, dict)
        and current.get("verified") is True
    )


def _verified_known_open_occurrence(verifier: dict[str, Any]) -> bool:
    host = verifier.get("host_verification")
    run_base = host.get("run_base") if isinstance(host, dict) else None
    return (
        verifier.get("status") == "verified"
        and verifier.get("run_base_verified") is True
        and verifier.get("failure_signature_matches") is True
        and verifier.get("cleanup") is True
        and isinstance(host, dict)
        and host.get("authority") == "host"
        and host.get("verification_mode") == "known-open-occurrence"
        and host.get("signature_matches") is True
        and host.get("cleanup") is True
        and isinstance(run_base, dict)
        and run_base.get("verified") is True
    )


def _host_verified_existing_coverage(verifier: dict[str, Any]) -> bool:
    host = verifier.get("host_verification")
    return (
        isinstance(host, dict)
        and host.get("authority") == "host"
        and host.get("existing_coverage_verified") is True
        and host.get("existing_coverage") is True
        and isinstance(host.get("patch_sha256"), str)
        and host.get("patch_sha256") == verifier.get("patch_sha256")
    )


def apply_publish_plan(
    plan: dict[str, Any],
    *,
    config: dict[str, Any],
    client_factory: type[GitHubClient] = GitHubClient,
    confirm_repository: str | None = None,
    expected_plan_sha256: str | None = None,
    expected_bundle_sha256: str | None = None,
) -> list[dict[str, Any]]:
    repo = plan["repo"]
    if os.environ.get("SERVERLOG_ENABLE_PUBLISH") != "1":
        raise ServiceError("publishing requires SERVERLOG_ENABLE_PUBLISH=1")
    run_dir = pathlib.Path(plan["_run_dir"]).resolve()
    with exclusive_lock(run_dir / ".publish.lock"):
        if expected_plan_sha256 is not None or expected_bundle_sha256 is not None:
            state = read_json(run_dir / "state.json")
            validated = _validate_publish_bundle(
                plan,
                state,
                run_dir,
                confirm_repository=confirm_repository or "",
                expected_plan_sha256=expected_plan_sha256 or "",
                expected_bundle_sha256=expected_bundle_sha256 or "",
            )
        else:
            plan_digest = plan.get("_plan_sha256")
            bundle_digest = plan.get("_bundle_sha256")
            identity = plan.get("_run_identity")
            if not all(isinstance(value, str) for value in (plan_digest, bundle_digest)):
                raise ValidationError("validated publication digests are missing")
            if not isinstance(identity, dict):
                raise ValidationError("validated publication run identity is missing")
            files = {
                action[field]: _read_relative_file_no_symlinks(run_dir, action[field])
                for action in plan["actions"]
                for field in ("body_file", "patch")
                if action.get(field)
            }
            validated = {
                "plan_sha256": plan_digest,
                "bundle_sha256": bundle_digest,
                "run_identity": identity,
                "files": files,
            }
        return _apply_locked(
            plan,
            config=config,
            client_factory=client_factory,
            validated=validated,
            run_dir=run_dir,
        )


def _apply_locked(
    plan: dict[str, Any],
    *,
    config: dict[str, Any],
    client_factory: type[GitHubClient],
    validated: dict[str, Any],
    run_dir: pathlib.Path,
) -> list[dict[str, Any]]:
    journal_path = run_dir / "publish-results.json"
    identity = validated["run_identity"]
    plan_digest = validated["plan_sha256"]
    bundle_digest = validated["bundle_sha256"]
    if journal_path.exists():
        journal = read_json(journal_path)
        if (
            journal.get("schema") != 3
            or journal.get("plan_sha256") != plan_digest
            or journal.get("bundle_sha256") != bundle_digest
            or journal.get("run_identity") != identity
        ):
            raise ValidationError("publication journal belongs to a different authenticated run")
        results = journal.get("results")
        if not isinstance(results, dict):
            raise ValidationError("publication journal results must be an object")
        recorded = dict(results)
    else:
        recorded = {}

    def save() -> None:
        atomic_write_json(
            journal_path,
            {
                "schema": 3,
                "run_identity": identity,
                "plan_sha256": plan_digest,
                "bundle_sha256": bundle_digest,
                "publisher": publisher,
                "results": recorded,
            },
        )

    snapshot_root = pathlib.Path(
        tempfile.mkdtemp(prefix=".publish-snapshot.", dir=run_dir)
    )
    snapshot_root.chmod(0o700)
    try:
        snapshots = _write_publication_snapshots(snapshot_root, validated["files"])
        target_client = client_factory(plan["repo"])
        publisher = _publisher_context(
            target_client,
            plan["repo"],
            config.get("publisher") or {},
        )
        if journal_path.exists():
            prior_publisher = journal.get("publisher")
            if not isinstance(prior_publisher, dict):
                raise ValidationError("publication journal publisher identity is missing")
            prior_id = prior_publisher.get("id")
            if prior_id not in publisher["trusted_ids"]:
                raise ValidationError(
                    "publication journal was written by an untrusted publisher identity"
                )
        save()
        create_actions = [
            action for action in plan["actions"]
            if action["kind"] == "create-issue" and action["id"] not in recorded
        ]
        issues = (
            target_client.list_candidate_issues(_candidate_since(plan))
            if create_actions
            else []
        )
        marker_cache = {
            marker: issue
            for issue in issues
            if _marker_author_trusted(issue, publisher)
            for marker in re.findall(
                r"<!--\s*serverlog-bug:\s*([a-z0-9-]+)\s*-->",
                issue.get("body") or "",
            )
        }
        for action in plan["actions"]:
            action_id = action["id"]
            if action_id in recorded:
                continue
            kind = action["kind"]
            if kind == "skip-oversized-issue":
                recorded[action_id] = {
                    "kind": kind,
                    "bug_id": action["bug_id"],
                    "result": "blocked-issue-body-too-large",
                    "status": action.get("status", "blocked-issue-body-too-large"),
                    "reason": action.get("reason"),
                }
                save()
                continue
            if kind == "create-issue":
                marker_id = action["bug_id"]
                marker = f"<!-- serverlog-bug: {marker_id} -->"
                existing = marker_cache.get(marker_id)
                if existing:
                    recorded[action_id] = {
                        "kind": kind,
                        "bug_id": marker_id,
                        "result": "already-exists",
                        "issue": existing,
                    }
                    save()
                    continue
                body = validated["files"][action["body_file"]].decode("utf-8")
                if len(body) > MAX_ISSUE_BODY_CHARS:
                    recorded[action_id] = {
                        "kind": kind,
                        "bug_id": marker_id,
                        "result": "blocked-issue-body-too-large",
                        "status": "blocked-issue-body-too-large",
                        "reason": (
                            f"rendered issue body has {len(body)} characters; "
                            f"GitHub permits at most {MAX_ISSUE_BODY_CHARS}"
                        ),
                    }
                    save()
                    continue
                url = target_client.create_issue(
                    action["title"],
                    snapshots[action["body_file"]],
                    list(config["publisher"].get("labels", [])),
                    list(config["publisher"].get("assignees", [])),
                )
                created_number = _issue_number_from_url(url)
                created_issue = target_client.issue(created_number)
                _validate_repository_object(created_issue, plan["repo"])
                if not _marker_author_trusted(created_issue, publisher):
                    raise ValidationError("created issue author is not the authenticated publisher")
                marker_cache[marker_id] = created_issue
                recorded[action_id] = {
                    "kind": kind,
                    "bug_id": marker_id,
                    "result": "created",
                    "url": url,
                    "issue_id": created_issue["id"],
                    "issue_number": created_issue["number"],
                    "author_id": created_issue["author"]["id"],
                    "marker": marker,
                }
            elif kind == "update-existing":
                issue = action["issue"]
                marker = action["marker"]
                canonical_issue = target_client.issue(issue["number"])
                _validate_repository_object(canonical_issue, plan["repo"])
                if canonical_issue.get("url") != issue.get("url"):
                    raise ValidationError("existing issue URL does not match the canonical target")
                comments = target_client.issue_comments(issue["number"])
                existing_comment = next(
                    (
                        comment
                        for comment in comments
                        if marker in (comment.get("body") or "")
                        and _marker_author_trusted(comment, publisher)
                    ),
                    None,
                )
                if existing_comment:
                    recorded[action_id] = {
                        "kind": kind,
                        "result": "already-updated",
                        "issue": issue["url"],
                        "comment_id": existing_comment["id"],
                        "author_id": existing_comment["author"]["id"],
                    }
                else:
                    target_client.comment(issue["number"], snapshots[action["body_file"]])
                    refreshed = target_client.issue_comments(issue["number"])
                    created = next(
                        (
                            comment for comment in reversed(refreshed)
                            if marker in (comment.get("body") or "")
                            and _marker_author_trusted(comment, publisher)
                        ),
                        None,
                    )
                    if created is None:
                        raise ValidationError(
                            "cannot authenticate the created occurrence comment"
                        )
                    recorded[action_id] = {
                        "kind": kind,
                        "result": "commented",
                        "issue": issue["url"],
                        "comment_id": created["id"],
                        "author_id": created["author"]["id"],
                    }
            elif kind == "upsert-summary":
                tracking = client_factory(action["tracking_repo"])
                summary = validated["files"][action["body_file"]].decode("utf-8")
                marked_path = snapshot_root / "summary-comment.md"
                marked_path.write_text(f"{action['marker']}\n{summary}", encoding="utf-8")
                marked_path.chmod(0o400)
                comments = tracking.issue_comments(action["tracking_issue"])
                existing = next(
                    (
                        comment for comment in comments
                        if action["marker"] in (comment.get("body") or "")
                        and _marker_author_trusted(comment, publisher)
                    ),
                    None,
                )
                if existing:
                    tracking.edit_comment(existing["id"], marked_path)
                    outcome = "updated"
                    comment_id = existing["id"]
                    author_id = existing["author"]["id"]
                else:
                    tracking.comment(action["tracking_issue"], marked_path)
                    outcome = "created"
                    refreshed = tracking.issue_comments(action["tracking_issue"])
                    created = next(
                        (
                            comment for comment in reversed(refreshed)
                            if action["marker"] in (comment.get("body") or "")
                            and _marker_author_trusted(comment, publisher)
                        ),
                        None,
                    )
                    if created is None:
                        raise ValidationError("cannot authenticate the created summary comment")
                    comment_id = created["id"]
                    author_id = created["author"]["id"]
                recorded[action_id] = {
                    "kind": kind,
                    "result": outcome,
                    "comment_id": comment_id,
                    "author_id": author_id,
                }
            elif kind == "test-only-pr-proposal":
                recorded[action_id] = {"kind": kind, "result": "manual-action-required"}
            else:
                raise ValidationError(f"unknown publish action: {kind}")
            save()
        return [
            recorded[action["id"]]
            for action in plan["actions"]
            if action["id"] in recorded
        ]
    finally:
        for path in snapshot_root.rglob("*"):
            with contextlib.suppress(OSError):
                path.chmod(0o700 if path.is_dir() else 0o600)
        shutil.rmtree(snapshot_root, ignore_errors=True)


def _publisher_context(
    client: GitHubClient,
    expected_repo: str,
    config: dict[str, Any],
) -> dict[str, Any]:
    expected_login = config.get("expected_publisher_login")
    expected_id = config.get("expected_publisher_id")
    if (expected_login is None) != (expected_id is None):
        raise ValidationError(
            "publisher expected_publisher_login and expected_publisher_id must be set together"
        )
    if expected_login is not None and (
        not isinstance(expected_login, str)
        or not expected_login
        or type(expected_id) is not int
    ):
        raise ValidationError("configured expected publisher identity is invalid")
    identity = client.authenticated_identity(
        expected_login=expected_login,
        expected_id=expected_id,
    )
    repository = client.repository_metadata()
    if (
        not isinstance(identity, dict)
        or type(identity.get("id")) is not int
        or not isinstance(identity.get("login"), str)
    ):
        raise ValidationError("authenticated publisher identity is invalid")
    if expected_login is not None and (
        identity["login"].lower() != expected_login.lower()
        or identity["id"] != expected_id
    ):
        raise ValidationError("authenticated publisher does not match configured identity")
    authentication = identity.get("authentication", "user")
    if authentication not in {"user", "installation"}:
        raise ValidationError("authenticated publisher token type is invalid")
    if authentication == "installation" and (
        type(identity.get("installation_repository_count")) is not int
        or type(identity.get("installation_id")) is not int
        or identity.get("installation_app_slug")
        != (expected_login.removesuffix("[bot]") if isinstance(expected_login, str) else None)
    ):
        raise ValidationError("authenticated publisher installation identity is invalid")
    if (
        not isinstance(repository, dict)
        or repository.get("full_name", "").lower() != expected_repo.lower()
        or type(repository.get("id")) is not int
    ):
        raise ValidationError("publication client repository metadata does not match the plan")
    configured = config.get("trusted_publisher_ids", [])
    if not isinstance(configured, list) or any(type(value) is not int for value in configured):
        raise ValidationError("publisher.trusted_publisher_ids must be an array of integer IDs")
    return {
        "id": identity["id"],
        "login": identity["login"],
        "authentication": identity.get("authentication", "user"),
        **(
            {
                "installation_repository_count": identity[
                    "installation_repository_count"
                ],
                "installation_id": identity["installation_id"],
                "installation_app_slug": identity["installation_app_slug"],
            }
            if identity.get("authentication") == "installation"
            else {}
        ),
        "repository_id": repository["id"],
        "repository": repository["full_name"],
        "trusted_ids": sorted(set([identity["id"], *configured])),
    }


def validate_source_workflow_run(
    run: dict[str, Any],
    *,
    repository: str,
    run_id: int,
    run_attempt: int,
    source_event: str,
    source_ref: str,
    source_head_sha: str,
    default_branch: str,
) -> None:
    if (
        not isinstance(repository, str)
        or re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository) is None
        or type(run_id) is not int
        or run_id <= 0
        or type(run_attempt) is not int
        or run_attempt <= 0
        or re.fullmatch(r"[0-9a-f]{40}", source_head_sha) is None
    ):
        raise ValidationError("source workflow identity arguments are invalid")
    if source_event not in {"issues", "repository_dispatch"}:
        raise ValidationError(f"unsupported source workflow event: {source_event!r}")
    if source_ref != default_branch:
        raise ValidationError("source_ref must be the repository default branch")
    expected = {
        "repository": repository,
        "id": run_id,
        "attempt": run_attempt,
        "name": "Serverlog triage",
        "path": ".github/workflows/serverlog-triage.yml",
        "conclusion": "success",
        "event": source_event,
        "branch": default_branch,
        "head_sha": source_head_sha,
    }
    actual = {
        "repository": run.get("repository", {}).get("full_name"),
        "id": run.get("id"),
        "attempt": run.get("run_attempt"),
        "name": run.get("name"),
        "path": run.get("path"),
        "conclusion": run.get("conclusion"),
        "event": run.get("event"),
        "branch": run.get("head_branch"),
        "head_sha": run.get("head_sha"),
    }
    if actual != expected:
        raise ValidationError(
            f"source workflow mismatch: expected {expected}, got {actual}"
        )


def _marker_author_trusted(item: dict[str, Any], publisher: dict[str, Any]) -> bool:
    author = item.get("author")
    return (
        isinstance(author, dict)
        and type(author.get("id")) is int
        and author["id"] in publisher["trusted_ids"]
    )


def _validate_repository_object(item: dict[str, Any], expected_repo: str) -> None:
    repository_url = item.get("repository_url")
    expected_suffix = f"/repos/{expected_repo.lower()}"
    if (
        not isinstance(repository_url, str)
        or not repository_url.lower().endswith(expected_suffix)
    ):
        raise ValidationError("GitHub object does not belong to the publication repository")


def _issue_number_from_url(url: str) -> int:
    if not isinstance(url, str):
        raise ValidationError("created issue URL is invalid")
    match = re.search(r"/issues/(\d+)/?$", url)
    if match is None:
        raise ValidationError("created issue URL is invalid")
    return int(match.group(1))


def _write_publication_snapshots(
    root: pathlib.Path,
    files: dict[str, bytes],
) -> dict[str, pathlib.Path]:
    snapshots: dict[str, pathlib.Path] = {}
    for index, (relative, data) in enumerate(sorted(files.items())):
        path = root / f"{index:04d}-{pathlib.PurePosixPath(relative).name}"
        with path.open("xb") as file:
            file.write(data)
            file.flush()
            os.fsync(file.fileno())
        path.chmod(0o400)
        snapshots[relative] = path
    return snapshots


def _require_plan_timestamp(plan: dict[str, Any]) -> str:
    created_at = plan.get("created_at")
    if not isinstance(created_at, str) or not created_at:
        raise ValidationError("publish plan created_at must be a timestamp string")
    return created_at


def _candidate_since(plan: dict[str, Any]) -> str:
    value = _require_plan_timestamp(plan)
    try:
        created_at = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValidationError("publish plan created_at must be an ISO timestamp") from exc
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    return (created_at - timedelta(days=1)).isoformat().replace("+00:00", "Z")


def _validate_relative_path(value: str) -> pathlib.PurePosixPath:
    path = pathlib.PurePosixPath(value)
    if not value or path.is_absolute() or ".." in path.parts or "\\" in value:
        raise ValidationError(f"publication path must be safe and relative: {value}")
    return path


def _read_relative_file_no_symlinks(root: pathlib.Path, relative: str) -> bytes:
    path = _validate_relative_path(relative)
    flags = os.O_RDONLY | getattr(os, "O_CLOEXEC", 0)
    directory_flags = flags | getattr(os, "O_DIRECTORY", 0) | getattr(os, "O_NOFOLLOW", 0)
    file_flags = flags | getattr(os, "O_NOFOLLOW", 0)
    directory_fd = os.open(root, directory_flags)
    try:
        for part in path.parts[:-1]:
            next_fd = os.open(part, directory_flags, dir_fd=directory_fd)
            os.close(directory_fd)
            directory_fd = next_fd
        file_fd = os.open(path.parts[-1], file_flags, dir_fd=directory_fd)
        try:
            metadata = os.fstat(file_fd)
            if not stat.S_ISREG(metadata.st_mode):
                raise ValidationError(f"publication bundle path is not a regular file: {relative}")
            with os.fdopen(file_fd, "rb", closefd=False) as file:
                return file.read()
        finally:
            os.close(file_fd)
    except (OSError, ValueError) as exc:
        raise ValidationError(f"cannot safely read publication file {relative}: {exc}") from exc
    finally:
        os.close(directory_fd)
