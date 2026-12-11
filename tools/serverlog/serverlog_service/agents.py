from __future__ import annotations

import concurrent.futures
import contextlib
import dataclasses
import hashlib
import json
import logging
import os
import pathlib
import shlex
import shutil
import stat
import subprocess
import uuid
from collections.abc import Callable, Iterator
from typing import Any

from .common import (
    ServiceError,
    ValidationError,
    atomic_write_json,
    atomic_write_text,
    require_list,
    require_object,
    require_string,
    reject_unknown_fields,
    run_command,
    utc_now,
)

log = logging.getLogger("serverlog.agents")
MAX_AGENT_RESULT_BYTES = 10 << 20
MAX_AGENT_EVIDENCE_BYTES = 100 << 20
MAX_AGENT_EVIDENCE_FILE_BYTES = 25 << 20
MAX_AGENT_EVIDENCE_ENTRIES = 10_000
MAX_AGENT_EVIDENCE_DEPTH = 32
MAX_COPILOT_TOKEN_BYTES = 8192
AGENT_GIT_EXCLUDES = (
    "\n# serverlog trusted agent workspace\n"
    "/.serverlog-agent/\n"
    "/.github/copilot/settings.local.json\n"
    "/.github/agents/serverlog-*.md\n"
    "/.github/skills/serverlog-*/\n"
    "/.github/skills/minimal-repro-from-server-crash/\n"
).encode()

TERMINAL_STATUSES = {
    "live-repro",
    "fixed-upstream-with-test",
    "fixed-upstream-test-added",
    "fix-in-flight-covered",
    "algorithmic-resource-repro",
    "intrinsic-working-set",
    "environmental-working-set",
    "not-reproduced-after-exhaustion",
    "blocked-artifact",
    "known-open",
    "regression",
}

ROLE_AGENTS = {
    "triage": "serverlog-run-triager",
    "worker": "serverlog-repro-worker",
    "verify": "serverlog-repro-verifier",
}
ROLE_SKILLS = {
    "triage": ("serverlog-triage", "serverlog-crash-primer"),
    "worker": ("minimal-repro-from-server-crash", "serverlog-crash-primer"),
    "verify": ("serverlog-triage", "serverlog-crash-primer"),
}
SANDBOX_ALLOWED_HOSTS = (
    "github.com",
    "api.github.com",
    "codeload.github.com",
    "raw.githubusercontent.com",
    "objects.githubusercontent.com",
    "*.githubusercontent.com",
    "registry.npmjs.org",
    "*.npmjs.org",
    "npm.pkg.github.com",
    "go.dev",
    "*.golang.org",
    "go.googlesource.com",
    "proxy.golang.org",
    "sum.golang.org",
    "storage.googleapis.com",
)
@dataclasses.dataclass(frozen=True)
class TrustedWorktree:
    path: pathlib.Path
    assigned_root: pathlib.Path
    git_dir: pathlib.Path
    git_pointer: bytes
    metadata: dict[str, str | None]


def default_config() -> dict[str, Any]:
    return {
        "upstream_repo": "microsoft/TypeScript",
        "current_revision": None,
        "run_base_revision": None,
        "agent": {
            "command": None,
            "max_concurrency": 2,
            "triage_timeout_seconds": 7200,
            "worker_timeout_seconds": 10800,
            "resource_worker_timeout_seconds": 21600,
            "verify_timeout_seconds": 7200,
            "verify_command_timeout_seconds": 1800,
            "verify_command_max_output_bytes": 10 << 20,
            "verify_sandbox_backend": "bwrap",
            "max_output_bytes": 100 << 20,
            "max_ai_credits": None,
        },
        "publisher": {
            "labels": [],
            "assignees": [],
            "trusted_publisher_ids": [],
            "expected_publisher_login": None,
            "expected_publisher_id": None,
        },
    }


def merge_config(*overrides: dict[str, Any] | None) -> dict[str, Any]:
    result = default_config()
    for override in overrides:
        for section, value in (override or {}).items():
            if isinstance(value, dict) and isinstance(result.get(section), dict):
                result[section].update(value)
            else:
                result[section] = value
    return result


def ensure_worktree(repo_root: pathlib.Path, path: pathlib.Path, revision: str) -> None:
    if (path / ".git").exists():
        current = subprocess.run(
            ["git", "-C", str(path), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
        expected = subprocess.run(
            ["git", "-C", str(repo_root), "rev-parse", revision],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
        if current != expected:
            raise ServiceError(f"existing worktree {path} is at {current}, expected {expected}")
        return
    if path.exists() and any(path.iterdir()):
        raise ServiceError(f"worktree path exists and is not empty: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    process = subprocess.run(
        ["git", "-C", str(repo_root), "worktree", "add", "--detach", str(path), revision],
        capture_output=True,
        text=True,
    )
    if process.returncode:
        raise ServiceError(f"cannot create worktree {path}: {process.stderr.strip()}")


def require_clean_worktree(path: pathlib.Path) -> None:
    process = subprocess.run(
        ["git", "-C", str(path), "status", "--porcelain"],
        capture_output=True,
        text=True,
    )
    if process.returncode:
        raise ServiceError(f"cannot inspect worktree {path}: {process.stderr.strip()}")
    if process.stdout.strip():
        raise ServiceError(f"worktree is not clean: {path}")


def capture_trusted_worktree(
    path: pathlib.Path,
    *,
    assigned_root: pathlib.Path | None = None,
) -> TrustedWorktree:
    absolute_path = path.absolute()
    resolved_path = path.resolve(strict=True)
    if absolute_path != resolved_path:
        raise ServiceError(f"worktree path contains a symlink: {path}")
    resolved_root = (assigned_root or path.parent).resolve(strict=True)
    if resolved_path == resolved_root or not resolved_path.is_relative_to(resolved_root):
        raise ServiceError(
            f"worktree {resolved_path} is outside assigned root {resolved_root}"
        )
    pointer = _read_optional_regular_under_root(resolved_path, pathlib.PurePosixPath(".git"))
    if pointer is None:
        raise ServiceError(f"worktree has no regular .git pointer: {path}")
    git_dir = _worktree_git_dir(resolved_path)
    if not stat.S_ISDIR(git_dir.lstat().st_mode) or git_dir.is_symlink():
        raise ServiceError(f"worktree Git directory is not a trusted directory: {git_dir}")
    return TrustedWorktree(
        path=resolved_path,
        assigned_root=resolved_root,
        git_dir=git_dir,
        git_pointer=pointer,
        metadata=_git_metadata_snapshot(git_dir),
    )


def inspect_trusted_worktree(worktree: TrustedWorktree) -> list[str]:
    errors: list[str] = []
    pointer_relative = pathlib.PurePosixPath(".git")
    try:
        current_pointer = _read_optional_regular_under_root(worktree.path, pointer_relative)
    except ServiceError as exc:
        current_pointer = None
        errors.append(str(exc))
    if current_pointer != worktree.git_pointer:
        errors.append(f"worktree .git pointer changed: {worktree.path}")
        try:
            _atomic_replace_under_root(
                worktree.path,
                pointer_relative,
                worktree.git_pointer,
                mode=0o644,
            )
        except ServiceError as exc:
            errors.append(f"cannot safely restore worktree .git pointer: {exc}")
    try:
        if (
            not stat.S_ISDIR(worktree.git_dir.lstat().st_mode)
            or worktree.git_dir.is_symlink()
        ):
            errors.append(f"trusted Git directory changed type: {worktree.git_dir}")
        elif _git_metadata_snapshot(worktree.git_dir) != worktree.metadata:
            errors.append(f"trusted Git metadata changed: {worktree.git_dir}")
    except (OSError, ServiceError) as exc:
        errors.append(f"cannot validate trusted Git metadata {worktree.git_dir}: {exc}")

    env = {
        **os.environ,
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_OPTIONAL_LOCKS": "0",
    }
    git_prefix = [
        "git",
        f"--git-dir={worktree.git_dir}",
        f"--work-tree={worktree.path}",
        "-c",
        "core.fsmonitor=false",
        "-c",
        "core.untrackedCache=false",
    ]
    process = subprocess.run(
        git_prefix + [
            "status",
            "--porcelain=v1",
            "--untracked-files=all",
        ],
        capture_output=True,
        text=True,
        env=env,
    )
    if process.returncode:
        errors.append(
            f"cannot independently inspect worktree {worktree.path}: "
            f"{process.stderr.strip()}"
        )
    elif process.stdout:
        errors.append(f"worktree contains tracked or untracked changes: {worktree.path}")
    try:
        if _git_metadata_snapshot(worktree.git_dir) != worktree.metadata:
            errors.append(f"trusted Git metadata changed during inspection: {worktree.git_dir}")
    except (OSError, ServiceError) as exc:
        errors.append(f"cannot revalidate trusted Git metadata {worktree.git_dir}: {exc}")
    if errors:
        return errors

    try:
        info = worktree.path.lstat()
        resolved_path = worktree.path.resolve(strict=True)
    except OSError as exc:
        return [f"cannot validate worktree cleanup boundary {worktree.path}: {exc}"]
    if (
        not stat.S_ISDIR(info.st_mode)
        or worktree.path.is_symlink()
        or resolved_path != worktree.path
        or resolved_path == worktree.assigned_root
        or not resolved_path.is_relative_to(worktree.assigned_root)
    ):
        return [
            f"worktree is outside its trusted cleanup boundary: "
            f"{worktree.path} under {worktree.assigned_root}"
        ]

    clean = subprocess.run(
        git_prefix + ["clean", "-ffdx", "--"],
        capture_output=True,
        text=True,
        env=env,
    )
    if clean.returncode:
        errors.append(
            f"cannot purge ignored verifier output from {worktree.path}: "
            f"{clean.stderr.strip()}"
        )
        return errors

    process = subprocess.run(
        git_prefix + [
            "status",
            "--porcelain=v1",
            "--untracked-files=all",
            "--ignored=matching",
        ],
        capture_output=True,
        text=True,
        env=env,
    )
    if process.returncode:
        errors.append(
            f"cannot perform final worktree inspection {worktree.path}: "
            f"{process.stderr.strip()}"
        )
    elif process.stdout:
        errors.append(
            f"worktree contains tracked, untracked, or ignored changes after cleanup: "
            f"{worktree.path}"
        )
    try:
        if _git_metadata_snapshot(worktree.git_dir) != worktree.metadata:
            errors.append(f"trusted Git metadata changed during cleanup: {worktree.git_dir}")
    except (OSError, ServiceError) as exc:
        errors.append(f"cannot revalidate trusted Git metadata {worktree.git_dir}: {exc}")
    return errors


def _git_metadata_snapshot(git_dir: pathlib.Path) -> dict[str, str | None]:
    result: dict[str, str | None] = {}
    for name in ("HEAD", "commondir", "gitdir", "index", "index.lock", "config.worktree"):
        path = git_dir / name
        try:
            flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
            fd = os.open(path, flags)
        except FileNotFoundError:
            result[name] = None
            continue
        try:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode):
                raise ServiceError(f"Git metadata is not a regular file: {path}")
            digest = hashlib.sha256()
            while chunk := os.read(fd, 1 << 20):
                digest.update(chunk)
            result[name] = digest.hexdigest()
        finally:
            os.close(fd)
    return result


def _worktree_git_dir(path: pathlib.Path) -> pathlib.Path:
    process = subprocess.run(
        ["git", "-C", str(path), "rev-parse", "--absolute-git-dir"],
        capture_output=True,
        text=True,
    )
    if process.returncode:
        raise ServiceError(f"cannot locate Git metadata for {path}: {process.stderr.strip()}")
    return pathlib.Path(process.stdout.strip()).resolve()


def render_command(
    *,
    role: str,
    repo_root: pathlib.Path,
    worktree: pathlib.Path,
    prompt_file: pathlib.Path,
    input_file: pathlib.Path,
    result_file: pathlib.Path,
    usage_file: pathlib.Path,
    logs_dir: pathlib.Path,
    session_name: str,
    session_id: str,
    command_override: str | list[str] | None,
    max_ai_credits: float | None,
) -> list[str]:
    placeholders = {
        "role": role,
        "repo_root": str(repo_root),
        "worktree": str(worktree),
        "prompt_file": str(prompt_file),
        "input_file": str(input_file),
        "result_file": str(result_file),
        "usage_file": str(usage_file),
        "logs_dir": str(logs_dir),
        "session_name": session_name,
        "session_id": session_id,
    }
    if command_override:
        parts = shlex.split(command_override) if isinstance(command_override, str) else command_override
        return [part.format(**placeholders) for part in parts]

    prompt = (
        f"Execute the unattended serverlog {role} task in {prompt_file}. "
        f"Read the complete machine input from {input_file}. "
        f"You must write the required schema-valid JSON result to {result_file} before finishing."
    )
    command = [
        "copilot",
        "-C",
        str(worktree),
        "--trust-folder",
        "--agent",
        ROLE_AGENTS[role],
        "--prompt",
        prompt,
        "--sandbox",
        "--disallow-temp-dir",
        "--allow-all-tools",
        "--deny-tool",
        "shell(git push)",
        "shell(git push:*)",
        "shell(git commit)",
        "shell(git commit:*)",
        "shell(gh issue create)",
        "shell(gh issue create:*)",
        "shell(gh issue edit)",
        "shell(gh issue edit:*)",
        "shell(gh issue comment)",
        "shell(gh issue comment:*)",
        "shell(gh pr create)",
        "shell(gh pr create:*)",
        "shell(gh pr merge)",
        "shell(gh pr merge:*)",
        "shell(gh pr close)",
        "shell(gh pr close:*)",
        "shell(gh pr edit)",
        "shell(gh pr edit:*)",
        "shell(gh pr comment)",
        "shell(gh pr comment:*)",
        "shell(gh pr review)",
        "shell(gh pr review:*)",
        "shell(gh api)",
        "shell(gh api:*)",
        "shell(gh auth token)",
        "shell(gh auth token:*)",
        "--no-ask-user",
        "--no-auto-update",
        "--output-format",
        "json",
        "--stream",
        "off",
        "--sync-session=off",
        "--name",
        session_name,
        "--session-id",
        session_id,
        "--usage-output-file",
        str(usage_file),
        "--log-dir",
        str(logs_dir),
    ]
    if max_ai_credits is not None:
        command.extend(["--max-ai-credits", str(max_ai_credits)])
    return command


@contextlib.contextmanager
def _trusted_agent_workspace(
    *,
    role: str,
    repo_root: pathlib.Path,
    worktree: pathlib.Path,
    run_root: pathlib.Path,
    additional_writable_paths: tuple[pathlib.Path, ...] = (),
) -> Iterator[dict[str, Any]]:
    support = worktree / ".serverlog-agent"
    replaced_files: list[tuple[pathlib.PurePosixPath, bytes | None]] = []
    settings_relative = pathlib.PurePosixPath(".github/copilot/settings.local.json")
    settings_path = worktree / settings_relative
    prior_settings: bytes | None = None
    settings_written = False
    try:
        if support.exists():
            raise ServiceError(f"reserved agent workspace already exists: {support}")
        support.mkdir()
        (support / "outputs").mkdir()
        (support / "copilot-logs").mkdir()
        (support / "run-data").symlink_to(run_root, target_is_directory=True)
        git_excludes = support / "git-excludes"
        git_excludes.write_bytes(AGENT_GIT_EXCLUDES)
        environment_root = support / "environment"
        environment_paths = {
            "HOME": environment_root / "home",
            "XDG_CONFIG_HOME": environment_root / "xdg-config",
            "XDG_CACHE_HOME": environment_root / "xdg-cache",
            "XDG_DATA_HOME": environment_root / "xdg-data",
            "GH_CONFIG_DIR": environment_root / "gh",
            "npm_config_cache": environment_root / "npm-cache",
            "GOCACHE": environment_root / "go-build",
            "GOMODCACHE": environment_root / "go-mod",
            "GOPATH": environment_root / "go-path",
            "COPILOT_HOME": environment_root / "copilot",
        }
        for path in environment_paths.values():
            path.mkdir(parents=True, exist_ok=True)
        environment_paths["HOME"].chmod(0o700)
        environment_paths["COPILOT_HOME"].chmod(0o700)
        prior_settings = _read_optional_regular_under_root(worktree, settings_relative)
        assigned_worktrees = (worktree, *additional_writable_paths)
        writable_paths: list[str] = []
        assigned_git_dirs: list[pathlib.Path] = []
        for assigned in assigned_worktrees:
            assigned_git_dirs.append(_worktree_git_dir(assigned))
            writables = (assigned.resolve(),)
            if role != "verify":
                writables += (assigned_git_dirs[-1],)
            for writable in writables:
                value = str(writable)
                if value not in writable_paths:
                    writable_paths.append(value)
        source_agent = repo_root / ".github" / "agents" / f"{ROLE_AGENTS[role]}.md"
        trusted_files = [
            (
                source_agent,
                pathlib.PurePosixPath(".github/agents") / source_agent.name,
            ),
        ]
        for skill in ROLE_SKILLS[role]:
            source_dir = repo_root / ".github" / "skills" / skill
            if source_dir.is_symlink() or not source_dir.is_dir():
                raise ServiceError(f"required agent skill is missing: {source_dir}")
            for source in source_dir.rglob("*"):
                if source.is_file():
                    trusted_files.append((
                        source,
                        pathlib.PurePosixPath(".github/skills")
                        / skill
                        / source.relative_to(source_dir).as_posix(),
                    ))
        readonly_paths = [str(repo_root.resolve()), str(run_root.resolve())]
        readonly_paths.extend(
            str((worktree / relative).absolute())
            for relative in (
                settings_relative,
                pathlib.PurePosixPath(".serverlog-agent/input.json"),
                pathlib.PurePosixPath(".serverlog-agent/prompt.md"),
                *(relative for _, relative in trusted_files),
            )
        )
        for assigned, git_dir in zip(assigned_worktrees, assigned_git_dirs):
            readonly_paths.append(str((assigned / ".git").absolute()))
            if role == "verify":
                readonly_paths.append(str(git_dir))
        settings = {
            "sandbox": {
                "addCurrentWorkingDirectory": True,
                "allowBypass": False,
                "allowDevToolAccess": False,
                "auth": {"git": False, "gh": False},
                "userPolicy": {
                    "filesystem": {
                        "readonlyPaths": readonly_paths,
                        "readwritePaths": writable_paths,
                        "deniedPaths": [
                            str(environment_paths[name].resolve())
                            for name in (
                                "HOME",
                                "XDG_CONFIG_HOME",
                                "XDG_DATA_HOME",
                                "COPILOT_HOME",
                            )
                        ],
                    },
                    "network": {
                        "allowOutbound": True,
                        "allowLocalNetwork": False,
                        "allowedHosts": list(SANDBOX_ALLOWED_HOSTS),
                    },
                },
            },
        }
        _atomic_replace_under_root(
            worktree,
            settings_relative,
            (json.dumps(settings, indent=2, sort_keys=True) + "\n").encode(),
        )
        settings_written = True
        for source, relative in trusted_files:
            _copy_trusted_file(worktree, source, relative, replaced_files)
        yield {
            "support": support,
            "input": ".serverlog-agent/input.json",
            "prompt": ".serverlog-agent/prompt.md",
            "result": f".serverlog-agent/{role}-result.json",
            "usage": ".serverlog-agent/usage.json",
            "logs": ".serverlog-agent/copilot-logs",
            "outputs": ".serverlog-agent/outputs",
            "run_data": ".serverlog-agent/run-data",
            "env": {
                "PATH": os.environ.get("PATH", ""),
                "LANG": os.environ.get("LANG", "C.UTF-8"),
                "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
                "GIT_CONFIG_NOSYSTEM": "1",
                "GIT_CONFIG_GLOBAL": os.devnull,
                "GIT_CONFIG_COUNT": "1",
                "GIT_CONFIG_KEY_0": "core.excludesFile",
                "GIT_CONFIG_VALUE_0": str(git_excludes),
                "GIT_TERMINAL_PROMPT": "0",
                **{name: str(path) for name, path in environment_paths.items()},
            },
        }
    finally:
        cleanup_errors: list[str] = []
        shutil.rmtree(support, ignore_errors=True)
        for relative, prior_data in reversed(replaced_files):
            try:
                if prior_data is None:
                    _remove_under_root(worktree, relative)
                else:
                    _atomic_replace_under_root(worktree, relative, prior_data)
            except ServiceError as exc:
                cleanup_errors.append(str(exc))
        if settings_written:
            try:
                _atomic_replace_under_root(worktree, settings_relative, prior_settings)
            except ServiceError as exc:
                cleanup_errors.append(str(exc))
        if cleanup_errors:
            raise ServiceError(
                "cannot safely restore trusted agent workspace: " + "; ".join(cleanup_errors)
            )


def _copy_trusted_file(
    root: pathlib.Path,
    source: pathlib.Path,
    relative: pathlib.PurePosixPath,
    replaced_files: list[tuple[pathlib.PurePosixPath, bytes | None]],
) -> None:
    try:
        source_info = source.lstat()
    except FileNotFoundError:
        source_info = None
    if source_info is None or not stat.S_ISREG(source_info.st_mode):
        raise ServiceError(f"required trusted file is missing: {source}")
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
    fd = os.open(source, flags)
    try:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise ServiceError(f"required trusted file is not regular: {source}")
        with os.fdopen(fd, "rb", closefd=False) as file:
            data = file.read()
    finally:
        os.close(fd)
    existing = _read_optional_regular_under_root(root, relative)
    if existing == data:
        return
    replaced_files.append((relative, existing))
    _atomic_replace_under_root(root, relative, data)


@contextlib.contextmanager
def _safe_parent_fd(
    root: pathlib.Path,
    relative: pathlib.PurePosixPath,
    *,
    create: bool,
) -> Iterator[tuple[int, str]]:
    if relative.is_absolute() or not relative.name or ".." in relative.parts:
        raise ServiceError(f"unsafe trusted workspace path: {relative}")
    flags = os.O_RDONLY | os.O_DIRECTORY
    if hasattr(os, "O_NOFOLLOW"):
        flags |= os.O_NOFOLLOW
    fds: list[int] = []
    try:
        fd = os.open(root, flags)
        fds.append(fd)
        for part in relative.parts[:-1]:
            try:
                child = os.open(part, flags, dir_fd=fd)
            except FileNotFoundError:
                if not create:
                    raise
                os.mkdir(part, 0o755, dir_fd=fd)
                child = os.open(part, flags, dir_fd=fd)
            fds.append(child)
            fd = child
        yield fd, relative.name
    except FileNotFoundError:
        raise
    except OSError as exc:
        raise ServiceError(
            f"cannot safely access trusted workspace path {root / relative}: {exc}"
        ) from exc
    finally:
        for fd in reversed(fds):
            os.close(fd)


def _read_optional_regular_under_root(
    root: pathlib.Path,
    relative: pathlib.PurePosixPath,
) -> bytes | None:
    try:
        with _safe_parent_fd(root, relative, create=False) as (parent_fd, name):
            flags = os.O_RDONLY
            if hasattr(os, "O_NOFOLLOW"):
                flags |= os.O_NOFOLLOW
            try:
                fd = os.open(name, flags, dir_fd=parent_fd)
            except FileNotFoundError:
                return None
            try:
                info = os.fstat(fd)
                if not stat.S_ISREG(info.st_mode):
                    raise ServiceError(
                        f"trusted workspace path is not a regular file: {root / relative}"
                    )
                with os.fdopen(fd, "rb", closefd=False) as file:
                    return file.read()
            finally:
                os.close(fd)
    except FileNotFoundError:
        return None


def _atomic_replace_under_root(
    root: pathlib.Path,
    relative: pathlib.PurePosixPath,
    data: bytes | None,
    *,
    mode: int = 0o600,
) -> None:
    with _safe_parent_fd(root, relative, create=data is not None) as (parent_fd, name):
        if data is None:
            try:
                os.unlink(name, dir_fd=parent_fd)
            except FileNotFoundError:
                return
            except IsADirectoryError as exc:
                raise ServiceError(
                    f"trusted workspace path became a directory: {root / relative}"
                ) from exc
            os.fsync(parent_fd)
            return
        temp_name = f".{name}.serverlog-{uuid.uuid4().hex}"
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
        if hasattr(os, "O_NOFOLLOW"):
            flags |= os.O_NOFOLLOW
        fd = os.open(temp_name, flags, mode, dir_fd=parent_fd)
        try:
            with os.fdopen(fd, "wb", closefd=False) as file:
                file.write(data)
                file.flush()
                os.fsync(fd)
            os.replace(temp_name, name, src_dir_fd=parent_fd, dst_dir_fd=parent_fd)
            os.fsync(parent_fd)
        finally:
            os.close(fd)
            with contextlib.suppress(FileNotFoundError):
                os.unlink(temp_name, dir_fd=parent_fd)


def _remove_under_root(root: pathlib.Path, relative: pathlib.PurePosixPath) -> None:
    with _safe_parent_fd(root, relative, create=False) as (parent_fd, name):
        try:
            os.unlink(name, dir_fd=parent_fd)
        except FileNotFoundError:
            return
        except IsADirectoryError as exc:
            raise ServiceError(
                f"trusted workspace file became a directory: {root / relative}"
            ) from exc


def _remove_empty_parents(path: pathlib.Path, stop: pathlib.Path) -> None:
    while path != stop:
        try:
            path.rmdir()
        except OSError:
            break
        path = path.parent


def _ensure_worker_worktree(
    repo_root: pathlib.Path,
    run_dir: pathlib.Path,
    path: pathlib.Path,
    revision: str,
    bug_id: str,
    worktree_name: str,
) -> None:
    service_run_dir = run_dir.resolve(strict=True)
    if run_dir.absolute() != service_run_dir:
        raise ServiceError(f"service run directory contains a symlink: {run_dir}")
    managed_root = service_run_dir / "wt"
    try:
        managed_info = managed_root.lstat()
    except FileNotFoundError:
        managed_root.mkdir(exist_ok=True)
        managed_info = managed_root.lstat()
    if not stat.S_ISDIR(managed_info.st_mode) or managed_root.is_symlink():
        raise ServiceError(f"service worker worktree root is not a trusted directory: {managed_root}")
    managed_root = managed_root.resolve(strict=True)
    try:
        relative_path = path.absolute().relative_to(managed_root)
    except ValueError as exc:
        raise ServiceError(f"worker worktree is outside its assigned service directory: {path}") from exc
    if relative_path.parts != (bug_id, worktree_name):
        raise ServiceError(f"worker worktree is not assigned to this bug and revision: {path}")
    bug_dir = managed_root / bug_id
    try:
        bug_info = bug_dir.lstat()
    except FileNotFoundError:
        bug_dir.mkdir()
        bug_info = bug_dir.lstat()
    if not stat.S_ISDIR(bug_info.st_mode) or bug_dir.is_symlink():
        raise ServiceError(f"worker bug directory is not a trusted directory: {bug_dir}")
    try:
        path_info = path.lstat()
    except FileNotFoundError:
        path_info = None
    if path_info is not None:
        if (
            not stat.S_ISDIR(path_info.st_mode)
            or path.is_symlink()
            or path.absolute() != path.resolve(strict=True)
        ):
            raise ServiceError(f"worker worktree path is not a trusted directory: {path}")
    if path_info is None:
        ensure_worktree(repo_root, path, revision)
        return
    if not (path / ".git").exists():
        ensure_worktree(repo_root, path, revision)
        return

    resolved_path = path.resolve(strict=True)
    if (
        path.absolute() != resolved_path
        or resolved_path == managed_root
        or not resolved_path.is_relative_to(managed_root)
    ):
        raise ServiceError(f"worker worktree is outside its assigned service directory: {path}")
    trusted = capture_trusted_worktree(path, assigned_root=managed_root)
    common_dir = pathlib.Path(
        subprocess.run(
            ["git", "-C", str(repo_root), "rev-parse", "--git-common-dir"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    )
    if not common_dir.is_absolute():
        common_dir = repo_root / common_dir
    worktree_common_dir = pathlib.Path(
        subprocess.run(
            ["git", "-C", str(path), "rev-parse", "--git-common-dir"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    )
    if not worktree_common_dir.is_absolute():
        worktree_common_dir = path / worktree_common_dir
    if common_dir.resolve(strict=True) != worktree_common_dir.resolve(strict=True):
        raise ServiceError(f"worker worktree belongs to another repository: {path}")
    registered = subprocess.run(
        ["git", "-C", str(repo_root), "worktree", "list", "--porcelain"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.splitlines()
    if f"worktree {resolved_path}" not in registered:
        raise ServiceError(f"worker worktree is not registered with its repository: {path}")

    expected = subprocess.run(
        ["git", "-C", str(repo_root), "rev-parse", "--verify", f"{revision}^{{commit}}"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    current = subprocess.run(
        ["git", "-C", str(path), "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    status = subprocess.run(
        ["git", "-C", str(path), "status", "--porcelain=v1", "--untracked-files=all", "--ignored=matching"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    if current != expected or status:
        reset = subprocess.run(
            ["git", "-C", str(path), "reset", "--hard", expected],
            capture_output=True,
            text=True,
        )
        if reset.returncode:
            raise ServiceError(f"cannot reset service worker worktree {path}: {reset.stderr.strip()}")
        clean = subprocess.run(
            ["git", "-C", str(path), "clean", "-fdx", "--"],
            capture_output=True,
            text=True,
        )
        if clean.returncode:
            raise ServiceError(f"cannot clean service worker worktree {path}: {clean.stderr.strip()}")
    if _read_optional_regular_under_root(trusted.path, pathlib.PurePosixPath(".git")) != trusted.git_pointer:
        raise ServiceError(f"worker worktree .git pointer changed during recovery: {path}")
    if not stat.S_ISDIR(trusted.git_dir.lstat().st_mode) or trusted.git_dir.is_symlink():
        raise ServiceError(f"worker worktree Git directory changed during recovery: {path}")
    require_clean_worktree(path)


def run_agent(
    *,
    role: str,
    payload: dict[str, Any],
    output_dir: pathlib.Path,
    repo_root: pathlib.Path,
    worktree: pathlib.Path,
    timeout_seconds: int,
    config: dict[str, Any],
    validator: Callable[[dict[str, Any]], dict[str, Any] | list[dict[str, Any]]],
    run_root: pathlib.Path | None = None,
    additional_writable_paths: tuple[pathlib.Path, ...] = (),
) -> tuple[dict[str, Any] | list[dict[str, Any]] | None, dict[str, Any]]:
    output_dir.mkdir(parents=True, exist_ok=True)
    command_override = config["agent"].get("command")
    identity = payload.get("run_identity")
    if not isinstance(identity, dict):
        identity = {"legacy_run_id": payload.get("run_id")}
    identity_text = json.dumps(identity, sort_keys=True, separators=(",", ":"))
    suffix = payload.get("bug_id", payload.get("build_id", "run"))
    session_name = f"serverlog-{role}-{suffix}-{uuid.uuid5(uuid.NAMESPACE_URL, identity_text).hex[:8]}"
    session_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{identity_text}:{role}:{suffix}"))
    run_root = (run_root or output_dir.parent).resolve()
    for stale_name in (f"{role}-result.json", "usage.json"):
        _remove_stale_output(output_dir / stale_name)

    if command_override:
        workspace_context: Any = contextlib.nullcontext({
            "input": str(output_dir / "input.json"),
            "prompt": str(output_dir / "prompt.md"),
            "result": str(output_dir / f"{role}-result.json"),
            "usage": str(output_dir / "usage.json"),
            "logs": str(output_dir / "copilot-logs"),
            "outputs": str(output_dir),
            "run_data": str(run_root),
        })
    else:
        workspace_context = _trusted_agent_workspace(
            role=role,
            repo_root=repo_root,
            worktree=worktree,
            run_root=run_root,
            additional_writable_paths=additional_writable_paths,
        )

    with workspace_context as workspace:
        input_file = pathlib.Path(str(workspace["input"]))
        result_file = pathlib.Path(str(workspace["result"]))
        prompt_file = pathlib.Path(str(workspace["prompt"]))
        usage_file = pathlib.Path(str(workspace["usage"]))
        logs_dir = pathlib.Path(str(workspace["logs"]))
        physical = lambda path: path if path.is_absolute() else worktree / path
        physical(logs_dir).mkdir(parents=True, exist_ok=True)
        agent_payload = dict(payload)
        agent_payload["workspace"] = {
            "root": ".",
            "run_data": str(workspace["run_data"]),
            "outputs": str(workspace["outputs"]),
        }
        atomic_write_json(physical(input_file), agent_payload)
        atomic_write_text(physical(prompt_file), prompt_for(role, result_file))
        command = render_command(
            role=role,
            repo_root=repo_root,
            worktree=worktree,
            prompt_file=prompt_file,
            input_file=input_file,
            result_file=result_file,
            usage_file=usage_file,
            logs_dir=logs_dir,
            session_name=session_name,
            session_id=session_id,
            command_override=command_override,
            max_ai_credits=config["agent"].get("max_ai_credits"),
        )
        if not command_override:
            _authenticate_copilot(workspace["env"])
        log.info("starting %s agent %s (budget %ds)", role, session_name, timeout_seconds)
        command_result = run_command(
            command,
            cwd=worktree,
            stdout_path=output_dir / "agent.jsonl",
            stderr_path=output_dir / "agent.stderr.log",
            timeout_seconds=timeout_seconds,
            max_output_bytes=int(config["agent"].get("max_output_bytes", 100 << 20)),
            env=workspace.get("env") if not command_override else None,
            inherit_env=bool(command_override),
        )
        metadata = {
            "role": role,
            "session_id": session_id,
            "session_name": session_name,
            "run_identity": identity,
            "started_command": (
                command
                if not command_override
                else [command[0], "<configured arguments redacted>"]
            ),
            "completed_at": utc_now(),
            "command": {
                "returncode": command_result.returncode,
                "duration_seconds": command_result.duration_seconds,
                "timed_out": command_result.timed_out,
                "output_limited": command_result.output_limited,
                "limited_streams": list(command_result.limited_streams),
                "stdout_path": command_result.stdout_path,
                "stderr_path": command_result.stderr_path,
            },
        }
        result_path = physical(result_file)
        result_bytes: bytes | None = None
        collection_error: str | None = None
        try:
            if command_override:
                result_bytes = _read_regular_path(
                    result_path,
                    max_bytes=MAX_AGENT_RESULT_BYTES,
                    required=False,
                )
            else:
                result_bytes = _collect_agent_workspace(
                    worktree / ".serverlog-agent",
                    output_dir,
                    result_file.name,
                )
        except (OSError, ValidationError) as exc:
            collection_error = str(exc)
            metadata["validation_error"] = collection_error
        atomic_write_json(output_dir / "agent-run.json", metadata)
        if collection_error is not None:
            log.error("%s agent %s wrote unsafe evidence: %s", role, session_name, collection_error)
            return None, metadata
        if command_result.timed_out:
            log.warning("%s agent %s exhausted its budget", role, session_name)
            return None, metadata
        if command_result.output_limited:
            metadata["validation_error"] = (
                "agent output exceeded the configured per-stream limit: "
                + ", ".join(command_result.limited_streams)
            )
            atomic_write_json(output_dir / "agent-run.json", metadata)
            log.error("%s agent %s exceeded its output limit", role, session_name)
            return None, metadata
        if command_result.returncode:
            log.error("%s agent %s exited %d", role, session_name, command_result.returncode)
            return None, metadata
        if result_bytes is None:
            metadata["validation_error"] = f"agent did not write required result {result_file}"
            atomic_write_json(output_dir / "agent-run.json", metadata)
            log.error("%s agent %s did not write %s", role, session_name, result_file)
            return None, metadata
        try:
            try:
                value = json.loads(result_bytes.decode("utf-8"))
            except (json.JSONDecodeError, UnicodeDecodeError) as exc:
                raise ValidationError(f"cannot read JSON {result_path}: {exc}") from exc
            result = require_object(value, f"{role} result")
            _persist_workspace_result_paths(result, worktree, output_dir, run_root)
            validated = validator(result)
        except (
            ServiceError,
            ValidationError,
            TypeError,
            KeyError,
            ValueError,
        ) as exc:
            metadata["validation_error"] = str(exc)
            atomic_write_json(output_dir / "agent-run.json", metadata)
            log.error("%s agent %s wrote an invalid result: %s", role, session_name, exc)
            return None, metadata
        return validated, metadata


def _remove_stale_output(path: pathlib.Path) -> None:
    try:
        info = path.lstat()
    except FileNotFoundError:
        return
    if not (stat.S_ISREG(info.st_mode) or stat.S_ISLNK(info.st_mode)):
        raise ValidationError(f"stale agent output is not a regular file: {path}")
    path.unlink()


def _persist_workspace_result_paths(
    result: dict[str, Any],
    worktree: pathlib.Path,
    output_dir: pathlib.Path,
    run_root: pathlib.Path,
) -> None:
    support = (worktree / ".serverlog-agent").absolute()
    durable_root = output_dir.resolve()
    for field in ("provenance_doc", "evidence_dir"):
        value = result.get(field)
        if not isinstance(value, str) or not value:
            continue
        source = pathlib.Path(value)
        if not source.is_absolute():
            source = worktree / source
        source = pathlib.Path(os.path.abspath(source))
        try:
            relative = source.relative_to(support)
        except ValueError:
            continue
        if relative.parts and relative.parts[0] == "run-data":
            durable = run_root / pathlib.Path(*relative.parts[1:])
        else:
            durable = durable_root / relative
        if not durable.exists() or durable.is_symlink():
            raise ValidationError(
                f"worker {field} does not identify copied durable evidence: {value}"
            )
        result[field] = str(durable)


def _collect_agent_workspace(
    source: pathlib.Path,
    output_dir: pathlib.Path,
    result_name: str,
) -> bytes | None:
    state = {"entries": 0, "bytes": 0}
    directory_flags = (
        os.O_RDONLY
        | getattr(os, "O_CLOEXEC", 0)
        | getattr(os, "O_DIRECTORY", 0)
        | getattr(os, "O_NOFOLLOW", 0)
    )
    try:
        root_fd = os.open(source, directory_flags)
    except OSError as exc:
        raise ValidationError(f"cannot safely open agent workspace: {exc}") from exc
    try:
        result_bytes: bytes | None = None
        for name in ("input.json", "prompt.md", "usage.json", result_name):
            limit = (
                MAX_AGENT_RESULT_BYTES
                if name == result_name
                else MAX_AGENT_EVIDENCE_FILE_BYTES
            )
            data = _read_regular_at(
                root_fd,
                name,
                max_bytes=limit,
                required=False,
                label=name,
            )
            if data is None:
                continue
            _account_evidence(state, len(data), name)
            (output_dir / name).write_bytes(data)
            if name == result_name:
                result_bytes = data
        for name in ("copilot-logs", "outputs"):
            target = output_dir / name
            if target.exists():
                if target.is_symlink() or not target.is_dir():
                    raise ValidationError(f"evidence destination is unsafe: {target}")
                shutil.rmtree(target)
            _copy_regular_tree_at(root_fd, name, target, state, directory_flags)
        return result_bytes
    finally:
        os.close(root_fd)


def _read_regular_path(
    path: pathlib.Path,
    *,
    max_bytes: int,
    required: bool,
) -> bytes | None:
    directory_flags = (
        os.O_RDONLY
        | getattr(os, "O_CLOEXEC", 0)
        | getattr(os, "O_DIRECTORY", 0)
        | getattr(os, "O_NOFOLLOW", 0)
    )
    try:
        parent_fd = os.open(path.parent, directory_flags)
    except FileNotFoundError:
        if required:
            raise ValidationError(f"required agent file is missing: {path}")
        return None
    except OSError as exc:
        raise ValidationError(f"cannot safely open agent result directory: {exc}") from exc
    try:
        return _read_regular_at(
            parent_fd,
            path.name,
            max_bytes=max_bytes,
            required=required,
            label=str(path),
        )
    finally:
        os.close(parent_fd)


def _authenticate_copilot(environment: dict[str, str]) -> None:
    helper_value = os.environ.get("SERVERLOG_COPILOT_AUTH_HELPER")
    if not helper_value:
        raise ServiceError(
            "SERVERLOG_COPILOT_AUTH_HELPER must name the ephemeral runner's token broker"
        )
    helper = pathlib.Path(helper_value)
    if not helper.is_absolute():
        raise ServiceError("Copilot credential broker path must be absolute")
    try:
        helper_info = helper.lstat()
    except OSError as exc:
        raise ServiceError("Copilot credential broker is unavailable") from exc
    if not stat.S_ISREG(helper_info.st_mode) or not os.access(helper, os.X_OK):
        raise ServiceError("Copilot credential broker must be a regular executable file")
    try:
        broker_result = subprocess.run(
            [str(helper)],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            timeout=30,
            check=False,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        raise ServiceError("Copilot credential broker execution failed") from exc
    if broker_result.returncode:
        raise ServiceError("Copilot credential broker returned a failure")
    if len(broker_result.stdout) > MAX_COPILOT_TOKEN_BYTES:
        raise ServiceError("Copilot credential broker output exceeds the token size limit")
    try:
        token = broker_result.stdout.decode("ascii").strip()
    except UnicodeDecodeError as exc:
        raise ServiceError("Copilot credential broker returned a non-ASCII token") from exc
    if not token or any(char.isspace() for char in token):
        raise ServiceError("Copilot credential broker returned an invalid token")
    try:
        login_result = subprocess.run(
            ["copilot", "login", "--with-token"],
            input=f"{token}\n",
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            text=True,
            env=environment,
            timeout=30,
            check=False,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        raise ServiceError("Copilot authentication failed") from exc
    if login_result.returncode:
        raise ServiceError("Copilot authentication failed")


def _read_regular_at(
    directory_fd: int,
    name: str,
    *,
    max_bytes: int,
    required: bool,
    label: str,
) -> bytes | None:
    flags = (
        os.O_RDONLY
        | getattr(os, "O_CLOEXEC", 0)
        | getattr(os, "O_NOFOLLOW", 0)
        | getattr(os, "O_NONBLOCK", 0)
    )
    try:
        file_fd = os.open(name, flags, dir_fd=directory_fd)
    except FileNotFoundError:
        if required:
            raise ValidationError(f"required agent file is missing: {label}")
        return None
    except OSError as exc:
        raise ValidationError(f"agent evidence must be a regular non-symlink file: {label}: {exc}") from exc
    try:
        metadata = os.fstat(file_fd)
        if not stat.S_ISREG(metadata.st_mode):
            raise ValidationError(f"agent evidence must be a regular file: {label}")
        if metadata.st_size > max_bytes:
            raise ValidationError(f"agent evidence exceeds {max_bytes} byte safety limit: {label}")
        data = bytearray()
        while True:
            chunk = os.read(file_fd, min(1 << 20, max_bytes + 1 - len(data)))
            if not chunk:
                break
            data.extend(chunk)
            if len(data) > max_bytes:
                raise ValidationError(
                    f"agent evidence exceeds {max_bytes} byte safety limit: {label}"
                )
        return bytes(data)
    finally:
        os.close(file_fd)


def _copy_regular_tree_at(
    parent_fd: int,
    name: str,
    target: pathlib.Path,
    state: dict[str, int],
    directory_flags: int,
) -> None:
    try:
        metadata = os.stat(name, dir_fd=parent_fd, follow_symlinks=False)
    except FileNotFoundError:
        return
    if not stat.S_ISDIR(metadata.st_mode):
        raise ValidationError(f"agent evidence tree must be a non-symlink directory: {name}")
    try:
        directory_fd = os.open(name, directory_flags, dir_fd=parent_fd)
    except OSError as exc:
        raise ValidationError(f"cannot safely open agent evidence tree {name}: {exc}") from exc
    try:
        target.mkdir(parents=True, exist_ok=False)
        _copy_regular_directory(directory_fd, target, state, directory_flags, name, 0)
    finally:
        os.close(directory_fd)


def _copy_regular_directory(
    directory_fd: int,
    target: pathlib.Path,
    state: dict[str, int],
    directory_flags: int,
    label: str,
    depth: int,
) -> None:
    if depth > MAX_AGENT_EVIDENCE_DEPTH:
        raise ValidationError(
            f"agent evidence exceeds {MAX_AGENT_EVIDENCE_DEPTH} directory depth limit"
        )
    with os.scandir(directory_fd) as entries:
        for entry in entries:
            name = entry.name
            relative = f"{label}/{name}"
            state["entries"] += 1
            if state["entries"] > MAX_AGENT_EVIDENCE_ENTRIES:
                raise ValidationError(
                    f"agent evidence exceeds {MAX_AGENT_EVIDENCE_ENTRIES} entry limit"
                )
            metadata = os.stat(name, dir_fd=directory_fd, follow_symlinks=False)
            destination = target / name
            if stat.S_ISDIR(metadata.st_mode):
                try:
                    child_fd = os.open(name, directory_flags, dir_fd=directory_fd)
                except OSError as exc:
                    raise ValidationError(
                        f"cannot safely open agent evidence directory {relative}: {exc}"
                    ) from exc
                try:
                    destination.mkdir()
                    _copy_regular_directory(
                        child_fd,
                        destination,
                        state,
                        directory_flags,
                        relative,
                        depth + 1,
                    )
                finally:
                    os.close(child_fd)
                continue
            if not stat.S_ISREG(metadata.st_mode):
                raise ValidationError(
                    f"agent evidence contains a symlink or special file: {relative}"
                )
            data = _read_regular_at(
                directory_fd,
                name,
                max_bytes=MAX_AGENT_EVIDENCE_FILE_BYTES,
                required=True,
                label=relative,
            )
            assert data is not None
            _account_evidence_bytes(state, len(data), relative)
            destination.write_bytes(data)


def _account_evidence(state: dict[str, int], size: int, label: str) -> None:
    state["entries"] += 1
    if state["entries"] > MAX_AGENT_EVIDENCE_ENTRIES:
        raise ValidationError(
            f"agent evidence exceeds {MAX_AGENT_EVIDENCE_ENTRIES} entry limit"
        )
    _account_evidence_bytes(state, size, label)


def _account_evidence_bytes(state: dict[str, int], size: int, label: str) -> None:
    state["bytes"] += size
    if state["bytes"] > MAX_AGENT_EVIDENCE_BYTES:
        raise ValidationError(
            f"agent evidence exceeds {MAX_AGENT_EVIDENCE_BYTES} byte total limit at {label}"
        )


def prompt_for(role: str, result_file: pathlib.Path) -> str:
    shared = f"""
This is an unattended pipeline task. Do not ask questions. Do not commit, push, open or edit any
GitHub issue or pull request. Keep all investigation artifacts in the paths supplied by input.json.
Never weaken/remove an existing debug assertion or panic. Committed test material must be generic:
no report number, repository/owner name, artifact name, URL, or provenance.

Write the final JSON atomically to:
{result_file}
"""
    if role == "triage":
        return shared + """
Read and follow the serverlog-triage and serverlog-crash-primer skills. Account for every inventory
row. Replay every stackless catch-all unless it is precisely blocked. Deduplicate by verified root
cause, preserving many-to-many attribution. Use the supplied run-base worktree when present and do
not create another checkout or worktree. The result schema is:
{
  "schema": 1,
  "inventory_updates": [
    {"inventory_id": "...", "symptom_class": "...", "reported_method": "...",
     "message": "...", "stack_signature": "normalized frames", "signature_source": "...",
     "status": "classified|blocked-artifact"}
  ],
  "bugs": [{
    "identity_material": "canonical normalized signature or stackless identity",
    "inventory_ids": ["..."],
    "stack_signature": "...",
    "symptom_class": "recovered|panic|fatal|race|oom|server-loop",
    "message": "...",
    "trigger_request": "...",
    "needs_race": false, "needs_node_modules": false, "needs_mid_edit": false,
    "repro_harness": "compiler|fourslash|white-box|server-lifecycle",
    "root_cause_hypothesis": "...",
    "status": "pending-worker"
  }]
}
"""
    if role == "worker":
        return shared + """
Read and follow minimal-repro-from-server-crash and serverlog-crash-primer. Complete the two-revision
reproduction contract using the supplied current and run-base worktrees; do not create another
checkout or worktree. Generate only a generic test patch; preserve provenance in BUG.md/evidence.
The result schema is:
{
  "schema": 1, "bug_id": "...", "root_cause": "...", "minimal_trigger": "...",
  "test_path": "path or none",
  "run_base_result": {"revision": "...", "command": "...", "outcome": "...", "signature": "..."},
  "current_result": {"revision": "...", "command": "...", "outcome": "...", "signature": "..."},
  "fix_status": "live|fixed_upstream|fix_in_flight|resource|blocked",
  "fixed_by_pr": null,
  "worktree": "...", "provenance_doc": "...",
  "test_patch": "...", "evidence_dir": "...",
  "cleanup": true,
  "status": "one allowed terminal status, or budget-exhausted"
}
"""
    if role == "verify":
        return shared + """
Act independently from the repro worker. Use the supplied clean current and run-base verifier
worktrees and do not create another checkout or worktree. Apply test.patch, inspect it for
provenance, and reproduce the recorded run-base/current outcomes. Check existing issue/PR/test
coverage. For `verification_mode: known-open-occurrence`, there is no patch. Inspect the evidence,
but do not propose or execute an arbitrary replay command: the coordinator constructs and runs a
fixed replay command from authenticated inventory data at the exact run base. Agent booleans and
argv can never publish a no-patch occurrence. Remove all instrumentation. The result schema is:
{
  "schema": 1, "bug_id": "...", "status": "verified|failed",
  "patch_applies": true, "patch_paths_valid": true, "generic_test": true,
  "generic_violations": [], "run_base_verified": true, "current_verified": true,
  "failure_signature_matches": true, "existing_coverage": false, "cleanup": true,
  "run_base_result": {"command": "...", "outcome": "..."},
  "current_result": {"command": "...", "outcome": "..."},
  "commands": {
    "run_base": ["go", "-C", "./tsc", "test", "./internal/...", "-run", "^TestName$"],
    "current": ["go", "-C", "./tsc", "test", "./internal/...", "-run", "^TestName$"]
  },
  "notes": "..."
}
The booleans are observations/proposals only. The coordinator independently applies the exact
authenticated patch and executes only a validated repository test command; only those host
observations control publication.
"""
    raise ValueError(f"unknown role: {role}")


def validate_worker_result(result: dict[str, Any], bug_id: str) -> dict[str, Any]:
    reject_unknown_fields(result, {
        "schema",
        "bug_id",
        "root_cause",
        "minimal_trigger",
        "test_path",
        "run_base_result",
        "current_result",
        "fix_status",
        "fixed_by_pr",
        "worktree",
        "provenance_doc",
        "test_patch",
        "evidence_dir",
        "cleanup",
        "status",
    }, "worker result")
    if type(result.get("schema")) is not int or result["schema"] != 1:
        raise ValidationError("worker result schema must be 1")
    if require_string(result.get("bug_id"), "worker bug_id") != bug_id:
        raise ValidationError(f"worker result bug_id must be {bug_id}")
    status = require_string(result.get("status"), "worker status")
    if status not in TERMINAL_STATUSES | {"budget-exhausted"}:
        raise ValidationError(f"unsupported worker status: {status}")
    for field in (
        "root_cause",
        "minimal_trigger",
        "test_path",
        "worktree",
        "provenance_doc",
        "evidence_dir",
    ):
        require_string(result.get(field), f"worker {field}", allow_empty=True)
    fix_status = require_string(result.get("fix_status"), "worker fix_status")
    if fix_status not in {"live", "fixed_upstream", "fix_in_flight", "resource", "blocked"}:
        raise ValidationError(f"unsupported worker fix_status: {fix_status}")
    fixed_by_pr = result.get("fixed_by_pr")
    if fixed_by_pr is not None and not isinstance(fixed_by_pr, str):
        raise ValidationError("worker fixed_by_pr must be a string or null")
    if not isinstance(result.get("cleanup"), bool):
        raise ValidationError("worker cleanup must be boolean")
    for field in ("run_base_result", "current_result"):
        revision_result = require_object(result.get(field), field)
        reject_unknown_fields(
            revision_result,
            {"revision", "command", "outcome", "signature"},
            field,
        )
        for member in ("revision", "command", "outcome", "signature"):
            require_string(
                revision_result.get(member),
                f"{field}.{member}",
                allow_empty=True,
            )
    if "test_patch" in result:
        require_string(result["test_patch"], "test_patch", allow_empty=True)
    if status in {"live-repro", "fixed-upstream-test-added", "algorithmic-resource-repro", "regression"}:
        require_string(result.get("test_patch"), "test_patch")
    return result


def validate_verifier_result(result: dict[str, Any], bug_id: str) -> dict[str, Any]:
    reject_unknown_fields(result, {
        "schema",
        "bug_id",
        "status",
        "patch_applies",
        "patch_paths_valid",
        "generic_test",
        "generic_violations",
        "run_base_verified",
        "current_verified",
        "failure_signature_matches",
        "existing_coverage",
        "cleanup",
        "run_base_result",
        "current_result",
        "commands",
        "notes",
    }, "verifier result")
    if (
        type(result.get("schema")) is not int
        or result["schema"] != 1
        or require_string(result.get("bug_id"), "verifier bug_id") != bug_id
    ):
        raise ValidationError("verifier schema/bug_id mismatch")
    status = require_string(result.get("status"), "verifier status")
    if status not in {"verified", "failed"}:
        raise ValidationError("verifier status must be verified or failed")
    for field in (
        "patch_applies",
        "patch_paths_valid",
        "generic_test",
        "run_base_verified",
        "current_verified",
        "failure_signature_matches",
        "existing_coverage",
        "cleanup",
    ):
        if not isinstance(result.get(field), bool):
            raise ValidationError(f"verifier {field} must be boolean")
    violations = require_list(result.get("generic_violations"), "generic_violations")
    if any(not isinstance(item, str) for item in violations):
        raise ValidationError("generic_violations must contain strings")
    for field in ("run_base_result", "current_result"):
        revision_result = require_object(result.get(field), field)
        reject_unknown_fields(
            revision_result,
            {"command", "outcome"},
            field,
        )
        for member in ("command", "outcome"):
            require_string(
                revision_result.get(member),
                f"{field}.{member}",
                allow_empty=True,
            )
    commands = require_object(result.get("commands"), "commands")
    reject_unknown_fields(commands, {"run_base", "current"}, "commands")
    for revision in ("run_base", "current"):
        argv = require_list(commands.get(revision), f"commands.{revision}")
        if not argv or any(not isinstance(item, str) or not item for item in argv):
            raise ValidationError(f"commands.{revision} must be a non-empty string array")
    require_string(result.get("notes"), "verifier notes", allow_empty=True)
    return result


def run_workers(
    bugs: list[dict[str, Any]],
    *,
    run_dir: pathlib.Path,
    repo_root: pathlib.Path,
    config: dict[str, Any],
    payload_factory: Callable[
        [dict[str, Any], pathlib.Path, pathlib.Path | None],
        dict[str, Any],
    ],
    current_revision: str,
    run_base_revision: str | None = None,
    on_complete: Callable[[dict[str, Any], dict[str, Any] | None, dict[str, Any]], None] | None = None,
) -> dict[str, tuple[dict[str, Any] | None, dict[str, Any]]]:
    results: dict[str, tuple[dict[str, Any] | None, dict[str, Any]]] = {}

    def execute(bug: dict[str, Any]) -> tuple[str, dict[str, Any] | None, dict[str, Any]]:
        bug_id = bug["bug_id"]
        worktree = run_dir / "wt" / bug_id / f"current-{current_revision[:12]}"
        _ensure_worker_worktree(
            repo_root,
            run_dir,
            worktree,
            current_revision,
            bug_id,
            f"current-{current_revision[:12]}",
        )
        run_base_worktree: pathlib.Path | None = None
        if run_base_revision:
            run_base_worktree = run_dir / "wt" / bug_id / "run-base"
            _ensure_worker_worktree(
                repo_root,
                run_dir,
                run_base_worktree,
                run_base_revision,
                bug_id,
                "run-base",
            )
        payload = payload_factory(bug, worktree, run_base_worktree)
        result, metadata = run_agent(
            role="worker",
            payload=payload,
            output_dir=run_dir / "bugs" / bug_id / "worker",
            repo_root=repo_root,
            worktree=worktree,
            timeout_seconds=int(
                config["agent"][
                    "resource_worker_timeout_seconds"
                    if _resource_sensitive(bug)
                    else "worker_timeout_seconds"
                ]
            ),
            config=config,
            validator=lambda value: validate_worker_result(value, bug_id),
            run_root=run_dir,
            additional_writable_paths=(
                (run_base_worktree,) if run_base_worktree is not None else ()
            ),
        )
        return bug_id, result if isinstance(result, dict) else None, metadata

    def run_batch(batch: list[dict[str, Any]], max_workers: int) -> None:
        if not batch:
            return
        with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as executor:
            futures = {executor.submit(execute, bug): bug for bug in batch}
            for future in concurrent.futures.as_completed(futures):
                bug = futures[future]
                bug_id = bug["bug_id"]
                try:
                    completed_id, result, metadata = future.result()
                except Exception as exc:
                    log.exception("worker %s failed before producing a result", bug_id)
                    result = None
                    metadata = {"error": str(exc)}
                    results[bug_id] = (result, metadata)
                else:
                    results[completed_id] = (result, metadata)
                if on_complete:
                    on_complete(bug, result, metadata)

    regular = [bug for bug in bugs if not _resource_sensitive(bug)]
    sensitive = [bug for bug in bugs if _resource_sensitive(bug)]
    run_batch(regular, max(1, int(config["agent"]["max_concurrency"])))
    run_batch(sensitive, 1)
    return results


def _resource_sensitive(bug: dict[str, Any]) -> bool:
    return bug.get("symptom_class") in {"race", "oom"} or bool(bug.get("needs_race"))
