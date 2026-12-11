from __future__ import annotations

import ctypes
import os
import pathlib
import signal
import subprocess
import sys
import time

PR_SET_CHILD_SUBREAPER = 36
_requested_signal: int | None = None


def _request(signum: int, _frame: object) -> None:
    global _requested_signal
    requested = signal.SIGKILL if signum == signal.SIGUSR1 else signal.SIGTERM
    if _requested_signal != signal.SIGKILL:
        _requested_signal = requested


def _process_table() -> dict[int, tuple[int, str, int]]:
    result: dict[int, tuple[int, str, int]] = {}
    try:
        entries = list(pathlib.Path("/proc").iterdir())
    except OSError as exc:
        raise RuntimeError(f"cannot enumerate /proc for containment: {exc}") from exc
    for entry in entries:
        if not entry.name.isdigit():
            continue
        try:
            stat_text = (entry / "stat").read_text()
            fields = stat_text[stat_text.rfind(")") + 2:].split()
            result[int(entry.name)] = (int(fields[1]), fields[0], int(fields[19]))
        except (OSError, IndexError, ValueError):
            continue
    return result


def _descendants(root_pid: int) -> dict[int, tuple[str, int]]:
    table = _process_table()
    found: dict[int, tuple[str, int]] = {}
    frontier = {root_pid}
    while frontier:
        children = {
            pid: (state, started)
            for pid, (parent, state, started) in table.items()
            if parent in frontier and pid not in found
        }
        found.update(children)
        frontier = set(children)
    return found


def _signal_pid(pid: int, started: int, signum: int) -> None:
    try:
        pidfd = os.pidfd_open(pid)
    except ProcessLookupError:
        return
    except OSError as exc:
        raise RuntimeError(f"cannot open pidfd for contained process {pid}: {exc}") from exc
    try:
        try:
            stat_text = pathlib.Path(f"/proc/{pid}/stat").read_text()
            current_started = int(stat_text[stat_text.rfind(")") + 2:].split()[19])
        except FileNotFoundError:
            return
        except (OSError, IndexError, ValueError) as exc:
            raise RuntimeError(
                f"cannot validate contained process identity {pid}: {exc}"
            ) from exc
        if current_started != started:
            return
        signal.pidfd_send_signal(pidfd, signum)
    except OSError:
        pass
    finally:
        os.close(pidfd)


def _reap_orphans(primary_pid: int) -> None:
    for pid, (state, _) in _descendants(os.getpid()).items():
        if pid == primary_pid or state != "Z":
            continue
        try:
            os.waitpid(pid, os.WNOHANG)
        except (ChildProcessError, ProcessLookupError):
            pass


def _kill_all_descendants(signum: int) -> bool:
    descendants = _descendants(os.getpid())
    for pid, (_, started) in descendants.items():
        _signal_pid(pid, started, signum)
    return bool(descendants)


def _fail_closed_cleanup(primary: subprocess.Popen[bytes] | subprocess.Popen[str]) -> None:
    deadline = time.monotonic() + 10
    stable_empty = 0
    while time.monotonic() < deadline:
        had_descendants = _kill_all_descendants(signal.SIGKILL)
        _reap_orphans(primary.pid)
        if had_descendants:
            stable_empty = 0
        else:
            stable_empty += 1
            if stable_empty >= 5:
                return
        time.sleep(0.02)
    raise RuntimeError("cannot prove Linux descendant containment after supervisor failure")


def main() -> int:
    if sys.platform != "linux" or len(sys.argv) < 3 or sys.argv[1] != "--":
        raise SystemExit("Linux supervisor requires: -- command [args...]")
    if ctypes.CDLL(None, use_errno=True).prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0):
        errno = ctypes.get_errno()
        raise OSError(errno, os.strerror(errno))
    signal.signal(signal.SIGTERM, _request)
    signal.signal(signal.SIGUSR1, _request)
    primary = subprocess.Popen(sys.argv[2:])
    returncode: int | None = None
    last_signal: int | None = None
    stable_empty = 0
    try:
        while True:
            if returncode is None:
                returncode = primary.poll()
            _reap_orphans(primary.pid)
            descendants = _descendants(os.getpid())
            requested = _requested_signal
            if requested is not None:
                for pid, (_, started) in descendants.items():
                    _signal_pid(pid, started, requested)
                last_signal = requested
            if returncode is not None and not descendants:
                stable_empty += 1
                if stable_empty >= 5:
                    if last_signal == signal.SIGKILL:
                        return 128 + signal.SIGKILL
                    if last_signal == signal.SIGTERM and returncode == 0:
                        return 128 + signal.SIGTERM
                    return returncode
            else:
                stable_empty = 0
            time.sleep(0.02)
    except BaseException:
        _fail_closed_cleanup(primary)
        raise


if __name__ == "__main__":
    raise SystemExit(main())
