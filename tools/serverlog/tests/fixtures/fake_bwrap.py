#!/usr/bin/env python3
import os
import pathlib
import subprocess
import sys


def main() -> int:
    args = sys.argv[1:]
    separator = args.index("--")
    options = args[:separator]
    command = args[separator + 1:]
    environment = {}
    worktree = None
    cache = None
    bindings = {}
    index = 0
    while index < len(options):
        option = options[index]
        if option == "--setenv":
            environment[options[index + 1]] = options[index + 2]
            index += 3
        elif option in {"--ro-bind", "--bind"}:
            source, target = options[index + 1:index + 3]
            bindings[target] = source
            if target == "/workspace":
                worktree = pathlib.Path(source)
            elif target.startswith("/cache/"):
                cache = pathlib.Path(source).parent
            index += 3
        elif option in {"--proc", "--dev", "--tmpfs", "--dir", "--chdir"}:
            index += 2
        else:
            index += 1
    if worktree is None or cache is None:
        return 97
    replacements = {
        "/cache": str(cache),
        "/home/serverlog": str(cache / "home"),
        "/tmp": str(cache / "tmp"),
        **bindings,
    }
    for path in replacements.values():
        resolved = pathlib.Path(path)
        if not resolved.exists():
            resolved.mkdir(parents=True, exist_ok=True)
    for key, value in list(environment.items()):
        for sandbox_path, host_path in replacements.items():
            if value == sandbox_path or value.startswith(sandbox_path + "/"):
                environment[key] = host_path + value[len(sandbox_path):]
                break
    for index, argument in enumerate(command):
        for sandbox_path, host_path in sorted(
            replacements.items(),
            key=lambda item: len(item[0]),
            reverse=True,
        ):
            if argument == sandbox_path or argument.startswith(sandbox_path + "/"):
                command[index] = host_path + argument[len(sandbox_path):]
                break
    return subprocess.run(command, cwd=worktree, env=environment, check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
