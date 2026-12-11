import concurrent.futures
import pathlib
import os
import signal
import subprocess
import sys
import tempfile
import time
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.common import (  # noqa: E402
    ValidationError,
    atomic_write_json,
    read_json,
    resolve_inside,
    run_command,
)


class CommonTests(unittest.TestCase):
    def test_atomic_json_round_trip(self):
        with tempfile.TemporaryDirectory() as temp:
            path = pathlib.Path(temp) / "nested" / "state.json"
            atomic_write_json(path, {"value": 1})
            self.assertEqual(read_json(path), {"value": 1})
            self.assertFalse(any(path.parent.glob(".state.json.*")))

    def test_resolve_inside_rejects_traversal(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            with self.assertRaises(ValidationError):
                resolve_inside(root, "../escape")

    def test_command_timeout_terminates_process_group(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            result = run_command(
                ["python3", "-c", "import time; time.sleep(30)"],
                cwd=root,
                stdout_path=root / "stdout",
                stderr_path=root / "stderr",
                timeout_seconds=1,
            )
            self.assertTrue(result.timed_out)
            self.assertNotEqual(result.returncode, 0)
            self.assertLess(result.duration_seconds, 20)

    def test_command_output_limit_terminates_process_group_and_marks_log(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            result = run_command(
                ["python3", "-c", "import sys; sys.stdout.write('x' * 1000000); sys.stdout.flush()"],
                cwd=root,
                stdout_path=root / "stdout",
                stderr_path=root / "stderr",
                max_output_bytes=1024,
            )
            self.assertTrue(result.output_limited)
            self.assertIn("stdout", result.limited_streams)
            self.assertIn("output truncated", (root / "stdout").read_text())

    def test_timeout_kills_descendant_that_retains_pipes_and_ignores_sigterm(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            child = (
                "import signal,time;"
                "signal.signal(signal.SIGTERM, signal.SIG_IGN);"
                "time.sleep(30)"
            )
            parent = (
                "import subprocess,sys;"
                f"subprocess.Popen([sys.executable,'-c',{child!r}]);"
            )
            started = time.monotonic()
            result = run_command(
                ["python3", "-c", parent],
                cwd=root,
                stdout_path=root / "stdout",
                stderr_path=root / "stderr",
                timeout_seconds=1,
            )
            self.assertTrue(result.timed_out)
            self.assertLess(time.monotonic() - started, 5)

    @unittest.skipUnless(sys.platform == "linux", "Linux subreaper containment")
    def test_timeout_kills_setsid_descendant_that_closes_pipes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            unrelated = subprocess.Popen(["python3", "-c", "import time; time.sleep(30)"])
            pid_path = root / "escaped.pid"
            child = (
                "import os,pathlib,signal,time;"
                "os.setsid();"
                "signal.signal(signal.SIGTERM, signal.SIG_IGN);"
                f"pathlib.Path({str(pid_path)!r}).write_text(str(os.getpid()));"
                "os.close(1);os.close(2);"
                "time.sleep(30)"
            )
            parent = (
                "import subprocess,sys,time;"
                f"subprocess.Popen([sys.executable,'-c',{child!r}]);"
                "time.sleep(0.2)"
            )
            try:
                result = run_command(
                    ["python3", "-c", parent],
                    cwd=root,
                    stdout_path=root / "stdout",
                    stderr_path=root / "stderr",
                    timeout_seconds=1,
                )
                self.assertTrue(result.timed_out)
                self.assertTrue(pid_path.is_file())
                escaped_pid = int(pid_path.read_text())
                with self.assertRaises(ProcessLookupError):
                    os.kill(escaped_pid, 0)
                self.assertIsNone(unrelated.poll())
            finally:
                unrelated.terminate()
                unrelated.wait()

    @unittest.skipUnless(sys.platform == "linux", "Linux subreaper containment")
    def test_parallel_timeouts_kill_exact_setsid_descendant_identities(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)

            def start_time(pid):
                try:
                    fields = pathlib.Path(f"/proc/{pid}/stat").read_text().split()
                    return int(fields[21])
                except (FileNotFoundError, ProcessLookupError, IndexError, ValueError):
                    return None

            identities = []

            def run_one(index):
                identity_path = root / f"identity-{index}"
                pending_identity_path = root / f"identity-{index}.pending"
                grandchild = (
                    "import os,pathlib,signal,time;"
                    "os.setsid();"
                    "signal.signal(signal.SIGTERM, signal.SIG_IGN);"
                    "fields=pathlib.Path(f'/proc/{os.getpid()}/stat').read_text().split();"
                    f"pending=pathlib.Path({str(pending_identity_path)!r});"
                    "pending.write_text("
                    "f'{os.getpid()} {fields[21]}');"
                    f"os.replace(pending,{str(identity_path)!r});"
                    "os.close(1);os.close(2);"
                    "time.sleep(30)"
                )
                parent = (
                    "import pathlib,subprocess,sys,time;"
                    f"child=subprocess.Popen([sys.executable,'-c',{grandchild!r}]);"
                    "deadline=time.monotonic()+5;"
                    f"ready=pathlib.Path({str(identity_path)!r});"
                    "\nwhile not ready.is_file() and child.poll() is None "
                    "and time.monotonic()<deadline: time.sleep(0.01)"
                    "\nif not ready.is_file(): sys.exit(75)"
                    "\ntime.sleep(30)"
                )
                return run_command(
                    ["python3", "-c", parent],
                    cwd=root,
                    stdout_path=root / f"stdout-{index}",
                    stderr_path=root / f"stderr-{index}",
                    timeout_seconds=8,
                )

            def read_identity(path):
                try:
                    values = path.read_text().split()
                    if len(values) != 2:
                        return None
                    return tuple(int(value) for value in values)
                except (FileNotFoundError, ValueError):
                    return None

            try:
                with concurrent.futures.ThreadPoolExecutor(max_workers=32) as executor:
                    completed = list(executor.map(run_one, range(32)))
                identities = [
                    identity
                    for index in range(32)
                    if (identity := read_identity(root / f"identity-{index}")) is not None
                ]
                self.assertTrue(identities, "no setsid descendant reached the startup handshake")
                self.assertTrue(all(result.timed_out for result in completed))
                self.assertTrue(all(start_time(pid) != started for pid, started in identities))
            finally:
                identities.extend(
                    identity
                    for path in root.glob("identity-*")
                    if (identity := read_identity(path)) is not None
                    and identity not in identities
                )
                for pid, started in identities:
                    if start_time(pid) == started:
                        try:
                            os.kill(pid, signal.SIGKILL)
                        except ProcessLookupError:
                            pass


if __name__ == "__main__":
    unittest.main()
