import json
import os
import pathlib
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.agents import (  # noqa: E402
    _authenticate_copilot,
    _ensure_worker_worktree,
    _trusted_agent_workspace,
    default_config,
    ensure_worktree,
    require_clean_worktree,
    render_command,
    run_agent,
    run_workers,
    validate_verifier_result,
    validate_worker_result,
)
from serverlog_service.common import ValidationError  # noqa: E402


FIXTURE = pathlib.Path(__file__).parent / "fixtures" / "fake_agent.py"


def make_repo(path: pathlib.Path) -> None:
    subprocess.run(["git", "init", "-q", str(path)], check=True)
    subprocess.run(["git", "-C", str(path), "config", "user.name", "Test"], check=True)
    subprocess.run(["git", "-C", str(path), "config", "user.email", "test@example.com"], check=True)
    (path / "README").write_text("test\n")
    subprocess.run(["git", "-C", str(path), "add", "README"], check=True)
    subprocess.run(["git", "-C", str(path), "commit", "-qm", "init"], check=True)


def git_dir(path: pathlib.Path) -> pathlib.Path:
    return pathlib.Path(
        subprocess.run(
            ["git", "-C", str(path), "rev-parse", "--absolute-git-dir"],
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()
    ).resolve()


class AgentTests(unittest.TestCase):
    def test_default_command_blocks_writes_to_github(self):
        command = render_command(
            role="worker",
            repo_root=pathlib.Path("/repo"),
            worktree=pathlib.Path("/worktree"),
            prompt_file=pathlib.Path("/prompt"),
            input_file=pathlib.Path("/input"),
            result_file=pathlib.Path("/result"),
            usage_file=pathlib.Path("/usage"),
            logs_dir=pathlib.Path("/logs"),
            session_name="name",
            session_id="00000000-0000-0000-0000-000000000000",
            command_override=None,
            max_ai_credits=None,
        )
        joined = " ".join(command)
        self.assertIn("shell(git push:*)", joined)
        self.assertIn("shell(gh issue create:*)", joined)
        self.assertIn("--no-ask-user", command)
        self.assertNotIn("--add-dir", command)
        self.assertNotIn("--allow-all", command)
        self.assertNotIn("--allow-all-paths", command)
        self.assertNotIn("--allow-all-urls", command)
        self.assertIn("--allow-all-tools", command)
        self.assertIn("--sandbox", command)
        self.assertIn("--disallow-temp-dir", command)

    def test_trusted_workspace_uses_strict_policy_and_cleans_generated_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            worktree = root / "worktree"
            run_base = root / "run-base"
            run_root = root / "run"
            for path in (repo, run_root):
                path.mkdir()
            make_repo(repo)
            ensure_worktree(repo, worktree, "HEAD")
            ensure_worktree(repo, run_base, "HEAD")
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            agent.parent.mkdir(parents=True)
            agent.write_text("agent\n")
            verifier_agent = repo / ".github/agents/serverlog-repro-verifier.md"
            verifier_agent.write_text("verifier\n")
            for skill in (
                "minimal-repro-from-server-crash",
                "serverlog-crash-primer",
                "serverlog-triage",
            ):
                path = repo / ".github/skills" / skill / "SKILL.md"
                path.parent.mkdir(parents=True)
                path.write_text(f"{skill}\n")
            settings = worktree / ".github/copilot/settings.local.json"
            exclude = pathlib.Path(
                subprocess.run(
                    ["git", "-C", str(worktree), "rev-parse", "--git-path", "info/exclude"],
                    check=True,
                    capture_output=True,
                    text=True,
                ).stdout.strip()
            )
            if not exclude.is_absolute():
                exclude = worktree / exclude
            original_exclude = exclude.read_bytes()
            with _trusted_agent_workspace(
                role="worker",
                repo_root=repo,
                worktree=worktree,
                run_root=run_root,
                additional_writable_paths=(run_base,),
            ) as workspace:
                policy = json.loads(settings.read_text())["sandbox"]
                self.assertTrue(policy["addCurrentWorkingDirectory"])
                self.assertFalse(policy["allowBypass"])
                self.assertFalse(policy["allowDevToolAccess"])
                self.assertFalse(policy["auth"]["git"])
                self.assertFalse(policy["auth"]["gh"])
                self.assertEqual(
                    set(policy["userPolicy"]["filesystem"]["deniedPaths"]),
                    {
                        workspace["env"]["HOME"],
                        workspace["env"]["XDG_CONFIG_HOME"],
                        workspace["env"]["XDG_DATA_HOME"],
                        workspace["env"]["COPILOT_HOME"],
                    },
                )
                filesystem = policy["userPolicy"]["filesystem"]
                self.assertEqual(
                    set(filesystem["readwritePaths"]),
                    {
                        str(worktree.resolve()),
                        str(git_dir(worktree)),
                        str(run_base.resolve()),
                        str(git_dir(run_base)),
                    },
                )
                self.assertNotIn(str(repo.resolve()), filesystem["readwritePaths"])
                self.assertNotIn(str(run_root.resolve()), filesystem["readwritePaths"])
                self.assertIn(str(repo.resolve()), filesystem["readonlyPaths"])
                self.assertIn(str(run_root.resolve()), filesystem["readonlyPaths"])
                self.assertIn(str(settings.absolute()), filesystem["readonlyPaths"])
                self.assertIn(
                    str((worktree / ".github/agents/serverlog-repro-worker.md").absolute()),
                    filesystem["readonlyPaths"],
                )
                self.assertIn(
                    str(
                        (
                            worktree
                            / ".github/skills/serverlog-crash-primer/SKILL.md"
                        ).absolute()
                    ),
                    filesystem["readonlyPaths"],
                )
                network = policy["userPolicy"]["network"]
                self.assertTrue(network["allowOutbound"])
                self.assertFalse(network["allowLocalNetwork"])
                self.assertTrue(network["allowedHosts"])
                self.assertTrue((worktree / ".github/agents/serverlog-repro-worker.md").is_file())
                environment = workspace["env"]
                self.assertNotEqual(environment["HOME"], str(pathlib.Path.home()))
                self.assertNotIn("GH_TOKEN", environment)
                self.assertTrue(environment["COPILOT_HOME"].startswith(str(worktree)))
                status = subprocess.run(
                    ["git", "-C", str(worktree), "status", "--porcelain"],
                    check=True,
                    capture_output=True,
                    text=True,
                    env={**os.environ, **environment},
                ).stdout
                self.assertEqual(status, "")
            self.assertFalse(settings.exists())
            self.assertFalse((worktree / ".serverlog-agent").exists())
            self.assertFalse((worktree / ".github/agents/serverlog-repro-worker.md").exists())
            self.assertEqual(exclude.read_bytes(), original_exclude)
            with _trusted_agent_workspace(
                role="verify",
                repo_root=repo,
                worktree=worktree,
                run_root=run_root,
                additional_writable_paths=(run_base,),
            ):
                filesystem = json.loads(settings.read_text())["sandbox"]["userPolicy"]["filesystem"]
                self.assertEqual(
                    set(filesystem["readwritePaths"]),
                    {str(worktree.resolve()), str(run_base.resolve())},
                )
                self.assertNotIn(str(git_dir(worktree)), filesystem["readwritePaths"])
                self.assertNotIn(str(git_dir(run_base)), filesystem["readwritePaths"])
                self.assertIn(str(git_dir(worktree)), filesystem["readonlyPaths"])
                self.assertIn(str(git_dir(run_base)), filesystem["readonlyPaths"])
                self.assertIn(
                    str((worktree / ".git").absolute()),
                    filesystem["readonlyPaths"],
                )

    def test_copilot_authentication_uses_broker_without_passing_token_to_agent_env(self):
        with tempfile.TemporaryDirectory() as temp:
            helper = pathlib.Path(temp) / "broker"
            helper.write_text("#!/bin/sh\nprintf 'short-lived-token\\n'\n")
            helper.chmod(0o700)
            environment = {
                "PATH": os.environ.get("PATH", ""),
                "HOME": str(pathlib.Path(temp) / "home"),
                "COPILOT_HOME": str(pathlib.Path(temp) / "copilot"),
            }
            with (
                mock.patch.dict(
                    os.environ,
                    {"SERVERLOG_COPILOT_AUTH_HELPER": str(helper)},
                ),
                mock.patch(
                    "serverlog_service.agents.subprocess.run",
                    side_effect=[
                        subprocess.CompletedProcess([str(helper)], 0, b"short-lived-token\n"),
                        subprocess.CompletedProcess(["copilot", "login"], 0),
                    ],
                ) as run,
            ):
                _authenticate_copilot(environment)
            self.assertEqual(run.call_args_list[0].args[0], [str(helper)])
            login = run.call_args_list[1]
            self.assertEqual(login.args[0], ["copilot", "login", "--with-token"])
            self.assertEqual(login.kwargs["input"], "short-lived-token\n")
            self.assertNotIn("COPILOT_GITHUB_TOKEN", login.kwargs["env"])
            self.assertNotIn("GH_TOKEN", login.kwargs["env"])
            self.assertNotIn("GITHUB_TOKEN", login.kwargs["env"])

    def test_copilot_authentication_fails_if_broker_is_not_configured(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            with self.assertRaisesRegex(Exception, "SERVERLOG_COPILOT_AUTH_HELPER"):
                _authenticate_copilot({"PATH": ""})

    def test_trusted_instructions_replace_historical_files_and_restore_them(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            worktree = root / "worktree"
            run_root = root / "run"
            repo.mkdir()
            run_root.mkdir()
            make_repo(repo)
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            skill = repo / ".github/skills/minimal-repro-from-server-crash/SKILL.md"
            primer = repo / ".github/skills/serverlog-crash-primer/SKILL.md"
            for path, content in (
                (agent, "historical agent\n"),
                (skill, "historical skill\n"),
                (primer, "historical primer\n"),
            ):
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content)
            subprocess.run(["git", "-C", str(repo), "add", "."], check=True)
            subprocess.run(["git", "-C", str(repo), "commit", "-qm", "historical instructions"], check=True)
            for path, content in (
                (agent, "updated agent\n"),
                (skill, "updated skill\n"),
                (primer, "updated primer\n"),
            ):
                path.write_text(content)
            ensure_worktree(repo, worktree, "HEAD")
            unrelated = worktree / "README"
            original_unrelated = unrelated.read_bytes()
            with _trusted_agent_workspace(
                role="worker",
                repo_root=repo,
                worktree=worktree,
                run_root=run_root,
            ):
                self.assertEqual(
                    (worktree / ".github/agents/serverlog-repro-worker.md").read_text(),
                    "updated agent\n",
                )
                self.assertEqual(
                    (worktree / ".github/skills/minimal-repro-from-server-crash/SKILL.md").read_text(),
                    "updated skill\n",
                )
                self.assertEqual(
                    (worktree / ".github/skills/serverlog-crash-primer/SKILL.md").read_text(),
                    "updated primer\n",
                )
                self.assertEqual(unrelated.read_bytes(), original_unrelated)
            self.assertEqual(
                (worktree / ".github/agents/serverlog-repro-worker.md").read_text(),
                "historical agent\n",
            )
            self.assertEqual(
                (worktree / ".github/skills/minimal-repro-from-server-crash/SKILL.md").read_text(),
                "historical skill\n",
            )
            self.assertEqual(
                (worktree / ".github/skills/serverlog-crash-primer/SKILL.md").read_text(),
                "historical primer\n",
            )

    def test_trusted_instruction_symlinks_are_not_followed(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            worktree = root / "worktree"
            run_root = root / "run"
            repo.mkdir()
            run_root.mkdir()
            make_repo(repo)
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            agent.parent.mkdir(parents=True)
            agent.write_text("updated agent\n")
            for skill in ("minimal-repro-from-server-crash", "serverlog-crash-primer"):
                path = repo / ".github/skills" / skill / "SKILL.md"
                path.parent.mkdir(parents=True)
                path.write_text(f"{skill}\n")
            ensure_worktree(repo, worktree, "HEAD")
            target = worktree / ".github/agents/serverlog-repro-worker.md"
            target.parent.mkdir(parents=True, exist_ok=True)
            victim = root / "victim"
            victim.write_text("preserve this file\n")
            target.symlink_to(victim)
            with self.assertRaisesRegex(Exception, "symlink|Too many levels"):
                with _trusted_agent_workspace(
                    role="worker",
                    repo_root=repo,
                    worktree=worktree,
                    run_root=run_root,
                ):
                    self.fail("unsafe trusted instruction symlink was accepted")
            self.assertEqual(victim.read_text(), "preserve this file\n")
            self.assertTrue(target.is_symlink())

    def test_concurrent_agent_workspaces_do_not_mutate_shared_git_excludes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            worktrees = (root / "worktree-a", root / "worktree-b")
            run_root = root / "run"
            repo.mkdir()
            run_root.mkdir()
            make_repo(repo)
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            agent.parent.mkdir(parents=True)
            agent.write_text("agent\n")
            for skill in ("minimal-repro-from-server-crash", "serverlog-crash-primer"):
                path = repo / ".github/skills" / skill / "SKILL.md"
                path.parent.mkdir(parents=True)
                path.write_text(f"{skill}\n")
            for worktree in worktrees:
                ensure_worktree(repo, worktree, "HEAD")
            exclude = pathlib.Path(
                subprocess.run(
                    ["git", "-C", str(worktrees[0]), "rev-parse", "--git-path", "info/exclude"],
                    check=True,
                    capture_output=True,
                    text=True,
                ).stdout.strip()
            )
            if not exclude.is_absolute():
                exclude = worktrees[0] / exclude
            original_exclude = exclude.read_bytes()
            markers = (root / "first-entered", root / "second-entered")
            script = "\n".join((
                "import pathlib,sys,time",
                "from serverlog_service.agents import _trusted_agent_workspace",
                "with _trusted_agent_workspace(role='worker',",
                "    repo_root=pathlib.Path(sys.argv[1]),",
                "    worktree=pathlib.Path(sys.argv[2]),",
                "    run_root=pathlib.Path(sys.argv[3])):",
                "    pathlib.Path(sys.argv[4]).write_text('entered')",
                "    time.sleep(0.5)",
            ))
            env = dict(os.environ)
            env["PYTHONPATH"] = str(pathlib.Path(__file__).parents[1])
            first = subprocess.Popen(
                [
                    sys.executable, "-c", script, str(repo), str(worktrees[0]),
                    str(run_root), str(markers[0]),
                ],
                env=env,
            )
            second = None
            try:
                for _ in range(100):
                    if markers[0].exists():
                        break
                    time.sleep(0.01)
                self.assertTrue(markers[0].exists())
                second = subprocess.Popen(
                    [
                        sys.executable, "-c", script, str(repo), str(worktrees[1]),
                        str(run_root), str(markers[1]),
                    ],
                    env=env,
                )
                for _ in range(100):
                    if markers[1].exists():
                        break
                    time.sleep(0.01)
                self.assertTrue(markers[1].exists())
                self.assertEqual(exclude.read_bytes(), original_exclude)
                self.assertEqual(first.wait(timeout=5), 0)
                self.assertEqual(second.wait(timeout=5), 0)
                self.assertEqual(exclude.read_bytes(), original_exclude)
            finally:
                for process in (first, second):
                    if process is not None and process.poll() is None:
                        process.terminate()
                        process.wait(timeout=5)

    def test_settings_symlink_attack_does_not_modify_victim_and_restores_prior_file(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            run_root = root / "run"
            repo.mkdir()
            run_root.mkdir()
            make_repo(repo)
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            agent.parent.mkdir(parents=True)
            agent.write_text("agent\n")
            for skill in ("minimal-repro-from-server-crash", "serverlog-crash-primer"):
                path = repo / ".github/skills" / skill / "SKILL.md"
                path.parent.mkdir(parents=True)
                path.write_text(f"{skill}\n")
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            settings = worktree / ".github/copilot/settings.local.json"
            settings.parent.mkdir(parents=True)
            prior = b'{"prior":true}\n'
            settings.write_bytes(prior)
            victim = run_root / "state.json"
            victim.write_text("do not change\n")
            script = (
                "import json,pathlib,sys;"
                "settings=pathlib.Path('.github/copilot/settings.local.json');"
                "settings.unlink();"
                "settings.symlink_to(pathlib.Path(sys.argv[1]));"
                "pathlib.Path('.serverlog-agent/worker-result.json').write_text("
                "json.dumps({'bug_id':'sl-test'}))"
            )
            config = default_config()
            with (
                mock.patch(
                    "serverlog_service.agents.render_command",
                    return_value=["python3", "-c", script, str(victim)],
                ),
                mock.patch("serverlog_service.agents._authenticate_copilot"),
            ):
                result, _ = run_agent(
                    role="worker",
                    payload={"run_identity": {"build_id": 1}, "bug_id": "sl-test"},
                    output_dir=root / "output",
                    repo_root=repo,
                    worktree=worktree,
                    timeout_seconds=10,
                    config=config,
                    validator=lambda value: value,
                    run_root=run_root,
                )
            self.assertEqual(result["bug_id"], "sl-test")
            self.assertEqual(victim.read_text(), "do not change\n")
            self.assertFalse(settings.is_symlink())
            self.assertEqual(settings.read_bytes(), prior)

    def test_agent_evidence_symlink_is_rejected_without_copying_target(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            agent.parent.mkdir(parents=True)
            agent.write_text("agent\n")
            for skill in ("minimal-repro-from-server-crash", "serverlog-crash-primer"):
                path = repo / ".github/skills" / skill / "SKILL.md"
                path.parent.mkdir(parents=True)
                path.write_text(f"{skill}\n")
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            secret = root / "secret.txt"
            secret.write_text("must not be collected\n")
            script = (
                "import json,pathlib,sys;"
                "root=pathlib.Path('.serverlog-agent');"
                "(root/'worker-result.json').write_text(json.dumps({'bug_id':'sl-test'}));"
                "(root/'outputs'/'leak.txt').symlink_to(pathlib.Path(sys.argv[1]))"
            )
            config = default_config()
            with (
                mock.patch(
                    "serverlog_service.agents.render_command",
                    return_value=["python3", "-c", script, str(secret)],
                ),
                mock.patch("serverlog_service.agents._authenticate_copilot"),
            ):
                result, metadata = run_agent(
                    role="worker",
                    payload={"run_identity": {"build_id": 1}, "bug_id": "sl-test"},
                    output_dir=root / "output",
                    repo_root=repo,
                    worktree=worktree,
                    timeout_seconds=10,
                    config=config,
                    validator=lambda value: value,
                )
            self.assertIsNone(result)
            self.assertIn("symlink or special file", metadata["validation_error"])
            self.assertFalse((root / "output/outputs/leak.txt").exists())

    def test_agent_result_symlink_is_rejected_without_reading_target(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            secret = root / "secret.json"
            secret.write_text(json.dumps({"bug_id": "sl-test"}))
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                "-c",
                (
                    "import pathlib,sys;"
                    "pathlib.Path(sys.argv[1]).symlink_to(pathlib.Path(sys.argv[2]))"
                ),
                "{result_file}",
                str(secret),
            ]
            result, metadata = run_agent(
                role="worker",
                payload={"run_identity": {"build_id": 1}, "bug_id": "sl-test"},
                output_dir=root / "output",
                repo_root=repo,
                worktree=worktree,
                timeout_seconds=10,
                config=config,
                validator=lambda value: value,
            )
            self.assertIsNone(result)
            self.assertIn("regular non-symlink file", metadata["validation_error"])

    def test_external_agent_contract(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                str(FIXTURE),
                "{role}",
                "{input_file}",
                "{result_file}",
            ]
            payload = {
                "run_id": "run",
                "bug_id": "sl-test",
                "run_base_sha": "base",
                "worktree": str(worktree),
                "bug_dir": str(root / "bug"),
            }
            result, metadata = run_agent(
                role="worker",
                payload=payload,
                output_dir=root / "output",
                repo_root=repo,
                worktree=worktree,
                timeout_seconds=10,
                config=config,
                validator=lambda value: value,
            )
            self.assertEqual(result["bug_id"], "sl-test")
            self.assertEqual(metadata["command"]["returncode"], 0)
            self.assertEqual(
                metadata["started_command"],
                ["python3", "<configured arguments redacted>"],
            )

    def test_agent_invocation_does_not_reuse_stale_result_or_usage(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                "-c",
                (
                    "import pathlib,sys;"
                    "result=pathlib.Path(sys.argv[1]);"
                    "usage=pathlib.Path(sys.argv[2]);"
                    "result.write_text('{{\\\"bug_id\\\":\\\"sl-test\\\"}}') "
                    "if sys.argv[3]=='write' else None;"
                    "usage.write_text('{{\\\"tokens\\\":1}}') "
                    "if sys.argv[3]=='write' else None"
                ),
                "{result_file}",
                "{usage_file}",
                "write",
            ]
            output = root / "output"
            first, _ = run_agent(
                role="worker",
                payload={"run_identity": {"build_id": 1}, "bug_id": "sl-test"},
                output_dir=output,
                repo_root=repo,
                worktree=worktree,
                timeout_seconds=10,
                config=config,
                validator=lambda value: value,
            )
            self.assertEqual(first["bug_id"], "sl-test")
            config["agent"]["command"][-1] = "skip"
            second, metadata = run_agent(
                role="worker",
                payload={"run_identity": {"build_id": 2}, "bug_id": "sl-test"},
                output_dir=output,
                repo_root=repo,
                worktree=worktree,
                timeout_seconds=10,
                config=config,
                validator=lambda value: value,
            )
            self.assertIsNone(second)
            self.assertIn("did not write", metadata.get("validation_error", ""))
            self.assertFalse((output / "usage.json").exists())

    def test_workspace_paths_in_worker_result_point_to_durable_copies(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            agent = repo / ".github/agents/serverlog-repro-worker.md"
            agent.parent.mkdir(parents=True)
            agent.write_text("agent\n")
            for skill in ("minimal-repro-from-server-crash", "serverlog-crash-primer"):
                path = repo / ".github/skills" / skill / "SKILL.md"
                path.parent.mkdir(parents=True)
                path.write_text(f"{skill}\n")
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            script = (
                "import json,pathlib;"
                "root=pathlib.Path('.serverlog-agent');"
                "(root/'outputs'/'BUG.md').write_text('provenance');"
                "(root/'outputs'/'evidence').mkdir();"
                "(root/'outputs'/'evidence'/'trace.txt').write_text('trace');"
                "(root/'worker-result.json').write_text(json.dumps({"
                "'schema':1,'bug_id':'sl-test','root_cause':'cause',"
                "'minimal_trigger':'trigger','test_path':'none',"
                "'run_base_result':{'revision':'base','command':'cmd','outcome':'fails','signature':'sig'},"
                "'current_result':{'revision':'head','command':'cmd','outcome':'fails','signature':'sig'},"
                "'fix_status':'live','fixed_by_pr':None,'worktree':'.',"
                "'provenance_doc':'.serverlog-agent/outputs/BUG.md',"
                "'test_patch':'patch','evidence_dir':'.serverlog-agent/outputs/evidence',"
                "'cleanup':True,'status':'live-repro'}))"
            )
            output = root / "output"
            with (
                mock.patch(
                    "serverlog_service.agents.render_command",
                    return_value=["python3", "-c", script],
                ),
                mock.patch(
                    "serverlog_service.agents._authenticate_copilot"
                ) as authenticate,
            ):
                result, _ = run_agent(
                    role="worker",
                    payload={"run_identity": {"build_id": 1}, "bug_id": "sl-test"},
                    output_dir=output,
                    repo_root=repo,
                    worktree=worktree,
                    timeout_seconds=10,
                    config=default_config(),
                    validator=lambda value: validate_worker_result(value, "sl-test"),
                )
            authenticate.assert_called_once()
            self.assertEqual(result["provenance_doc"], str(output / "outputs/BUG.md"))
            self.assertEqual(result["evidence_dir"], str(output / "outputs/evidence"))
            self.assertTrue(pathlib.Path(result["provenance_doc"]).is_file())
            self.assertTrue(pathlib.Path(result["evidence_dir"]).is_dir())
            self.assertFalse((worktree / ".serverlog-agent").exists())

    def test_oversized_agent_result_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                str(FIXTURE),
                "{role}",
                "{input_file}",
                "{result_file}",
            ]
            with mock.patch("serverlog_service.agents.MAX_AGENT_RESULT_BYTES", 10):
                result, metadata = run_agent(
                    role="worker",
                    payload={
                        "run_id": "run",
                        "bug_id": "sl-test",
                        "worktree": str(worktree),
                        "bug_dir": str(root / "bug"),
                    },
                    output_dir=root / "output",
                    repo_root=repo,
                    worktree=worktree,
                    timeout_seconds=10,
                    config=config,
                    validator=lambda value: value,
                )
            self.assertIsNone(result)
            self.assertIn("safety limit", metadata["validation_error"])

    def test_output_limited_agent_is_an_explicit_failure(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                "-c",
                "print('x' * 100000)",
            ]
            config["agent"]["max_output_bytes"] = 100
            result, metadata = run_agent(
                role="worker",
                payload={
                    "run_id": "run",
                    "bug_id": "sl-test",
                    "worktree": str(worktree),
                    "bug_dir": str(root / "bug"),
                },
                output_dir=root / "output",
                repo_root=repo,
                worktree=worktree,
                timeout_seconds=10,
                config=config,
                validator=lambda value: value,
            )
            self.assertIsNone(result)
            self.assertTrue(metadata["command"]["output_limited"])
            self.assertIn("configured per-stream limit", metadata["validation_error"])

    def test_malformed_json_is_reported_as_validation_error(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                "-c",
                "import pathlib,sys; pathlib.Path(sys.argv[1]).write_text('{{')",
                "{result_file}",
            ]
            result, metadata = run_agent(
                role="worker",
                payload={"run_identity": {"build_id": 1}, "bug_id": "sl-test"},
                output_dir=root / "output",
                repo_root=repo,
                worktree=worktree,
                timeout_seconds=10,
                config=config,
                validator=lambda value: value,
            )
            self.assertIsNone(result)
            self.assertIn("cannot read JSON", metadata["validation_error"])

    def test_sessions_are_bound_to_complete_run_identity(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            config = default_config()
            config["agent"]["command"] = [
                "python3",
                str(FIXTURE),
                "{role}",
                "{input_file}",
                "{result_file}",
            ]
            ids = []
            for build_id in (1, 2):
                _, metadata = run_agent(
                    role="worker",
                    payload={
                        "run_identity": {
                            "tracking_repo": "owner/tracker",
                            "tracking_issue": 1,
                            "build_id": build_id,
                            "compiler_sha": "a" * 40,
                        },
                        "bug_id": "sl-test",
                        "run_base_sha": "a" * 40,
                        "worktree": ".",
                        "bug_dir": "outputs",
                    },
                    output_dir=root / f"output-{build_id}",
                    repo_root=repo,
                    worktree=worktree,
                    timeout_seconds=10,
                    config=config,
                    validator=lambda value: value,
                )
                ids.append(metadata["session_id"])
            self.assertNotEqual(ids[0], ids[1])

    def test_worker_and_verifier_schemas_reject_wrong_types_and_enums(self):
        worker = {
            "schema": 1,
            "bug_id": "sl-test",
            "root_cause": "cause",
            "minimal_trigger": "trigger",
            "test_path": "none",
            "run_base_result": {
                "revision": "base", "command": "cmd", "outcome": "fails", "signature": "sig",
            },
            "current_result": {
                "revision": "head", "command": "cmd", "outcome": "fails", "signature": "sig",
            },
            "fix_status": "live",
            "fixed_by_pr": None,
            "worktree": ".",
            "provenance_doc": "BUG.md",
            "test_patch": "patch",
            "evidence_dir": "evidence",
            "cleanup": True,
            "status": "live-repro",
        }
        verifier = {
            "schema": 1,
            "bug_id": "sl-test",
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
            "run_base_result": {"command": "cmd", "outcome": "fails"},
            "current_result": {"command": "cmd", "outcome": "fails"},
            "commands": {
                "run_base": ["go", "-C", ".", "test", "./internal", "-run", "^TestOne$"],
                "current": ["go", "-C", ".", "test", "./internal", "-run", "^TestOne$"],
            },
            "notes": "ok",
        }
        validate_worker_result(worker, "sl-test")
        validate_verifier_result(verifier, "sl-test")
        for mutation in (
            lambda value: value.update(cleanup="true"),
            lambda value: value.update(fix_status="other"),
            lambda value: value.pop("root_cause"),
            lambda value: value.update(secret={"large": "field"}),
            lambda value: value["current_result"].update(extra="field"),
        ):
            invalid = json.loads(json.dumps(worker))
            mutation(invalid)
            with self.assertRaises(ValidationError):
                validate_worker_result(invalid, "sl-test")
        for mutation in (
            lambda value: value.update(status="maybe"),
            lambda value: value.update(generic_violations={}),
            lambda value: value.pop("notes"),
            lambda value: value.update(secret="field"),
            lambda value: value["run_base_result"].update(extra="field"),
        ):
            invalid = json.loads(json.dumps(verifier))
            mutation(invalid)
            with self.assertRaises(ValidationError):
                validate_verifier_result(invalid, "sl-test")

    def test_existing_worktree_revision_is_checked(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            worktree = root / "worktree"
            ensure_worktree(repo, worktree, "HEAD")
            ensure_worktree(repo, worktree, "HEAD")
            require_clean_worktree(worktree)
            (worktree / "dirty").write_text("dirty\n")
            with self.assertRaisesRegex(Exception, "not clean"):
                require_clean_worktree(worktree)

    def test_resource_workers_are_serial_and_results_are_reported_immediately(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            active = 0
            max_active = 0
            sensitive_active = 0
            max_sensitive_active = 0
            lock = threading.Lock()
            callbacks = []
            timeouts = {}

            def fake_run_agent(**kwargs):
                nonlocal active, max_active, sensitive_active, max_sensitive_active
                bug_id = kwargs["payload"]["bug_id"]
                sensitive = bug_id.startswith("sensitive")
                with lock:
                    active += 1
                    max_active = max(max_active, active)
                    if sensitive:
                        sensitive_active += 1
                        max_sensitive_active = max(max_sensitive_active, sensitive_active)
                    timeouts[bug_id] = kwargs["timeout_seconds"]
                time.sleep(0.05)
                with lock:
                    active -= 1
                    if sensitive:
                        sensitive_active -= 1
                return {"bug_id": bug_id}, {"command": {"timed_out": False}}

            bugs = [
                {"bug_id": "regular-a", "symptom_class": "recovered"},
                {"bug_id": "regular-b", "symptom_class": "fatal"},
                {"bug_id": "sensitive-race", "symptom_class": "race"},
                {"bug_id": "sensitive-oom", "symptom_class": "oom"},
            ]
            config = default_config()
            config["agent"].update({
                "max_concurrency": 2,
                "worker_timeout_seconds": 11,
                "resource_worker_timeout_seconds": 22,
            })
            with (
                mock.patch("serverlog_service.agents.ensure_worktree"),
                mock.patch("serverlog_service.agents.require_clean_worktree"),
                mock.patch("serverlog_service.agents.run_agent", side_effect=fake_run_agent),
            ):
                results = run_workers(
                    bugs,
                    run_dir=root,
                    repo_root=root,
                    config=config,
                    current_revision="a" * 40,
                    payload_factory=lambda bug, worktree, run_base_worktree: {
                        "bug_id": bug["bug_id"],
                        "worktree": str(worktree),
                    },
                    on_complete=lambda bug, result, metadata: callbacks.append(bug["bug_id"]),
                )
            self.assertEqual(set(results), {bug["bug_id"] for bug in bugs})
            self.assertEqual(max_active, 2)
            self.assertEqual(max_sensitive_active, 1)
            self.assertEqual(len(callbacks), 4)
            self.assertEqual(timeouts["regular-a"], 11)
            self.assertEqual(timeouts["sensitive-race"], 22)

    def test_worker_rerun_recovers_only_its_dirty_linked_worktrees(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            (root / "run").mkdir()
            bug = {"bug_id": "sl-dirty", "symptom_class": "fatal"}
            config = default_config()
            config["agent"]["max_concurrency"] = 1
            invocation = 0

            def fake_run_agent(**kwargs):
                nonlocal invocation
                invocation += 1
                current = kwargs["worktree"]
                run_base = kwargs["additional_writable_paths"][0]
                if invocation == 1:
                    (current / "README").write_text("dirty current\n")
                    (current / "worker-output.txt").write_text("discard me\n")
                    (run_base / "README").write_text("dirty base\n")
                    (run_base / "worker-output.txt").write_text("discard me too\n")
                else:
                    self.assertEqual((current / "README").read_text(), "test\n")
                    self.assertEqual((run_base / "README").read_text(), "test\n")
                    self.assertFalse((current / "worker-output.txt").exists())
                    self.assertFalse((run_base / "worker-output.txt").exists())
                return {"bug_id": "sl-dirty"}, {"command": {"timed_out": False}}

            kwargs = {
                "bugs": [bug],
                "run_dir": root / "run",
                "repo_root": repo,
                "config": config,
                "current_revision": subprocess.run(
                    ["git", "-C", str(repo), "rev-parse", "HEAD"],
                    check=True,
                    capture_output=True,
                    text=True,
                ).stdout.strip(),
                "run_base_revision": "HEAD",
                "payload_factory": lambda item, current, base: {
                    "bug_id": item["bug_id"],
                    "worktree": str(current),
                },
            }
            with mock.patch("serverlog_service.agents.run_agent", side_effect=fake_run_agent):
                run_workers(**kwargs)
                rerun = run_workers(**kwargs)
            self.assertEqual(rerun["sl-dirty"][0]["bug_id"], "sl-dirty")

    def test_worker_recovery_rejects_worktrees_outside_service_root(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            repo = root / "repo"
            repo.mkdir()
            make_repo(repo)
            outside = root / "user-worktree"
            ensure_worktree(repo, outside, "HEAD")
            marker = outside / "preserve.txt"
            marker.write_text("user-owned\n")
            run_dir = root / "run"
            run_dir.mkdir()
            (run_dir / "wt").mkdir()
            with self.assertRaisesRegex(Exception, "outside its assigned service directory"):
                _ensure_worker_worktree(
                    repo,
                    run_dir,
                    outside,
                    "HEAD",
                    "sl-user-owned",
                    "current-HEAD",
                )
            self.assertEqual(marker.read_text(), "user-owned\n")


if __name__ == "__main__":
    unittest.main()
