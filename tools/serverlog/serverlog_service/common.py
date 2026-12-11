from __future__ import annotations

import contextlib
import dataclasses
import datetime
import fcntl
import hashlib
import json
import logging
import os
import pathlib
import signal
import subprocess
import sys
import tempfile
import threading
import time
from collections.abc import Iterator, Sequence
from typing import Any

log = logging.getLogger("serverlog")
_LOCKS_GUARD = threading.Lock()
_LOCKS: dict[pathlib.Path, threading.RLock] = {}


class ServiceError(RuntimeError):
    pass


class ValidationError(ServiceError):
    pass


@dataclasses.dataclass(frozen=True)
class CommandResult:
    argv: tuple[str, ...]
    returncode: int
    duration_seconds: float
    timed_out: bool
    output_limited: bool
    limited_streams: tuple[str, ...]
    stdout_path: str
    stderr_path: str


def utc_now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")


def sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def sha256_file(path: pathlib.Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def read_json(path: pathlib.Path) -> Any:
    try:
        with path.open(encoding="utf-8") as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError) as exc:
        raise ServiceError(f"cannot read JSON {path}: {exc}") from exc


def atomic_write_text(path: pathlib.Path, value: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(value)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp_name, path)
        _fsync_dir(path.parent)
    finally:
        with contextlib.suppress(FileNotFoundError):
            os.unlink(temp_name)


def atomic_write_json(path: pathlib.Path, value: Any) -> None:
    atomic_write_text(path, json.dumps(value, indent=2, sort_keys=True) + "\n")


def _fsync_dir(path: pathlib.Path) -> None:
    try:
        fd = os.open(path, os.O_DIRECTORY)
    except (AttributeError, OSError):
        return
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def resolve_inside(root: pathlib.Path, relative: str) -> pathlib.Path:
    if not relative:
        raise ValidationError("artifact path is empty")
    root = root.resolve()
    candidate = (root / relative).resolve()
    try:
        candidate.relative_to(root)
    except ValueError as exc:
        raise ValidationError(f"artifact path escapes run directory: {relative}") from exc
    return candidate


@contextlib.contextmanager
def exclusive_lock(path: pathlib.Path) -> Iterator[None]:
    resolved = path.resolve()
    with _LOCKS_GUARD:
        thread_lock = _LOCKS.setdefault(resolved, threading.RLock())
    path.parent.mkdir(parents=True, exist_ok=True)
    with thread_lock:
        with path.open("a+", encoding="utf-8") as f:
            fcntl.flock(f, fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(f, fcntl.LOCK_UN)


def run_command(
    argv: Sequence[str],
    *,
    cwd: pathlib.Path,
    stdout_path: pathlib.Path,
    stderr_path: pathlib.Path,
    timeout_seconds: int | None = None,
    max_output_bytes: int = 100 << 20,
    env: dict[str, str] | None = None,
    inherit_env: bool = True,
) -> CommandResult:
    if not argv:
        raise ValidationError("command must not be empty")
    stdout_path.parent.mkdir(parents=True, exist_ok=True)
    stderr_path.parent.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    timed_out = False
    output_limited = threading.Event()
    limited_streams: list[str] = []
    marker = b"\n[serverlog: output truncated; per-stream limit exceeded]\n"
    with stdout_path.open("wb") as stdout, stderr_path.open("wb") as stderr:
        command = list(argv)
        supervised = sys.platform == "linux"
        if supervised:
            command = [
                sys.executable,
                str(pathlib.Path(__file__).with_name("_linux_supervisor.py")),
                "--",
                *command,
            ]
        process = subprocess.Popen(
            command,
            cwd=cwd,
            env=({**os.environ, **(env or {})} if inherit_env else dict(env or {})),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            start_new_session=True,
        )

        def drain(name: str, source: Any, target: Any) -> None:
            written = 0
            try:
                while True:
                    chunk = os.read(source.fileno(), 1 << 16)
                    if not chunk:
                        break
                    remaining = max_output_bytes - written
                    if remaining > 0:
                        target.write(chunk[:remaining])
                        target.flush()
                        written += min(len(chunk), remaining)
                    if len(chunk) > remaining:
                        target.write(marker)
                        target.flush()
                        limited_streams.append(name)
                        output_limited.set()
                        break
            except (OSError, ValueError):
                return

        threads = [
            threading.Thread(target=drain, args=("stdout", process.stdout, stdout), daemon=True),
            threading.Thread(target=drain, args=("stderr", process.stderr, stderr), daemon=True),
        ]
        for thread in threads:
            thread.start()

        terminating = False
        killed = False
        termination_started = 0.0
        while True:
            parent_done = process.poll() is not None
            pipes_done = all(not thread.is_alive() for thread in threads)
            if parent_done and pipes_done:
                break
            now = time.monotonic()
            if output_limited.is_set() and not terminating:
                terminating = True
                termination_started = now
            if (
                timeout_seconds is not None
                and now - started >= timeout_seconds
                and not terminating
            ):
                timed_out = True
                terminating = True
                termination_started = now
            if terminating:
                if not killed and now - termination_started >= 1:
                    _terminate_process_tree(process.pid, signal.SIGKILL, supervised)
                    killed = True
                elif not killed:
                    _terminate_process_tree(process.pid, signal.SIGTERM, supervised)
                if killed and now - termination_started >= 2:
                    for source in (process.stdout, process.stderr):
                        with contextlib.suppress(OSError):
                            source.close()
                    if parent_done:
                        break
            time.sleep(0.02)
        returncode = process.wait()
        if terminating and returncode == 0:
            returncode = -signal.SIGKILL if killed else -signal.SIGTERM
        for source in (process.stdout, process.stderr):
            with contextlib.suppress(OSError):
                source.close()
        for thread in threads:
            thread.join(timeout=1)
    return CommandResult(
        argv=tuple(argv),
        returncode=returncode,
        duration_seconds=round(time.monotonic() - started, 3),
        timed_out=timed_out,
        output_limited=output_limited.is_set(),
        limited_streams=tuple(sorted(set(limited_streams))),
        stdout_path=str(stdout_path),
        stderr_path=str(stderr_path),
    )


def _kill_process_group(pid: int, sig: signal.Signals) -> None:
    try:
        os.killpg(pid, sig)
    except ProcessLookupError:
        pass


def _terminate_process_tree(pid: int, sig: signal.Signals, supervised: bool) -> None:
    if supervised:
        supervisor_signal = signal.SIGUSR1 if sig == signal.SIGKILL else signal.SIGTERM
        try:
            os.kill(pid, supervisor_signal)
        except ProcessLookupError:
            pass
        return
    _kill_process_group(pid, sig)


def require_object(value: Any, name: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValidationError(f"{name} must be an object")
    return value


def require_list(value: Any, name: str) -> list[Any]:
    if not isinstance(value, list):
        raise ValidationError(f"{name} must be an array")
    return value


def require_string(value: Any, name: str, *, allow_empty: bool = False) -> str:
    if not isinstance(value, str) or (not allow_empty and not value.strip()):
        raise ValidationError(f"{name} must be a{' non-empty' if not allow_empty else ''} string")
    return value


def reject_unknown_fields(value: dict[str, Any], allowed: set[str], name: str) -> None:
    unknown = set(value) - allowed
    if unknown:
        raise ValidationError(f"{name} contains unknown fields: {sorted(unknown)}")
