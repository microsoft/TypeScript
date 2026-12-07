from __future__ import annotations

import argparse
import json
import logging
import pathlib
import sys
import time
from typing import Any

from .acquire import parse_issue_ref
from .agents import merge_config
from .common import ServiceError, atomic_write_json, read_json
from .pipeline import Pipeline
from .publishing import (
    GitHubClient,
    apply_publish_plan,
    validate_publish_plan,
    validate_source_workflow_run,
)
from .state import StateStore


def configure_logging(run_dir: pathlib.Path, verbose: bool) -> None:
    run_dir.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("serverlog")
    for handler in logger.handlers:
        handler.close()
    logger.handlers.clear()
    logger.setLevel(logging.DEBUG)
    formatter = logging.Formatter(
        "%(asctime)s.%(msecs)03dZ %(levelname)-7s %(name)s: %(message)s",
        "%Y-%m-%dT%H:%M:%S",
    )
    formatter.converter = time.gmtime
    console = logging.StreamHandler(sys.stderr)
    console.setLevel(logging.DEBUG if verbose else logging.INFO)
    service_log = logging.FileHandler(run_dir / "service.log", encoding="utf-8")
    service_log.setLevel(logging.DEBUG)
    fetch_log = logging.FileHandler(run_dir / "fetch.log", encoding="utf-8")
    fetch_log.setLevel(logging.DEBUG)
    fetch_log.addFilter(lambda record: record.name.startswith("serverlog.acquire"))
    for handler in (console, service_log, fetch_log):
        handler.setFormatter(formatter)
        logger.addHandler(handler)


def load_config(path: pathlib.Path | None) -> dict[str, Any] | None:
    return read_json(path) if path else None


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Run the ServerErrors triage service")
    subparsers = parser.add_subparsers(dest="command", required=True)

    issue_key = subparsers.add_parser("issue-key", help="normalize a tracking issue reference")
    issue_key.add_argument("issue", help="tracking issue URL or owner/repo#number")

    run = subparsers.add_parser("run", help="run or resume the pipeline")
    run.add_argument("issue", help="tracking issue URL or owner/repo#number")
    run.add_argument("--run-dir", "--out", dest="run_dir", required=True, type=pathlib.Path)
    run.add_argument("--repo-root", type=pathlib.Path, default=pathlib.Path.cwd())
    run.add_argument("--config", type=pathlib.Path)
    run.add_argument(
        "--through",
        choices=("inventory", "triage", "workers", "verify", "plan"),
        default="plan",
    )
    run.add_argument("--skip-fetch", action="store_true")
    run.add_argument("-v", "--verbose", action="store_true")

    status = subparsers.add_parser("status", help="print the durable state summary")
    status.add_argument("--run-dir", "--out", dest="run_dir", required=True, type=pathlib.Path)

    publish = subparsers.add_parser("publish", help="apply an already-generated publish plan")
    publish.add_argument("--run-dir", "--out", dest="run_dir", required=True, type=pathlib.Path)
    publish.add_argument("--config", type=pathlib.Path)
    publish.add_argument("--apply", action="store_true", help="required; dry run is the pipeline default")
    publish.add_argument("--confirm-repository", required=True)
    publish.add_argument("--expected-plan-sha256", required=True)
    publish.add_argument("--expected-bundle-sha256", required=True)
    publish.add_argument("--expected-publisher-login")
    publish.add_argument("--expected-publisher-id", type=int)
    publish.add_argument("-v", "--verbose", action="store_true")

    verify_source = subparsers.add_parser(
        "verify-source-run",
        help="authenticate an exact source workflow run attempt",
    )
    verify_source.add_argument("--repository", required=True)
    verify_source.add_argument("--run-id", required=True, type=int)
    verify_source.add_argument("--run-attempt", required=True, type=int)
    verify_source.add_argument(
        "--source-event",
        required=True,
        choices=("issues", "repository_dispatch"),
    )
    verify_source.add_argument("--source-ref", required=True)
    verify_source.add_argument("--source-head-sha", required=True)
    verify_source.add_argument("--output", type=pathlib.Path)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.command == "issue-key":
        try:
            owner, repo, number = parse_issue_ref(args.issue)
            print(f"{owner.lower()}/{repo.lower()}#{number}")
            return 0
        except ServiceError as exc:
            print(f"serverlog issue reference failed: {exc}", file=sys.stderr)
            return 1
    if args.command == "verify-source-run":
        try:
            client = GitHubClient(args.repository)
            run = client.workflow_run_attempt(args.run_id, args.run_attempt)
            default_branch = client.repository_default_branch()
            validate_source_workflow_run(
                run,
                repository=args.repository,
                run_id=args.run_id,
                run_attempt=args.run_attempt,
                source_event=args.source_event,
                source_ref=args.source_ref,
                source_head_sha=args.source_head_sha,
                default_branch=default_branch,
            )
            result = {
                "repository": args.repository,
                "run_id": args.run_id,
                "run_attempt": args.run_attempt,
                "event": args.source_event,
                "ref": args.source_ref,
                "head_sha": args.source_head_sha,
                "default_branch": default_branch,
            }
            if args.output:
                atomic_write_json(args.output, result)
            print(json.dumps(result, sort_keys=True))
            return 0
        except (ServiceError, OSError, ValueError, RuntimeError) as exc:
            print(f"serverlog source verification failed: {exc}", file=sys.stderr)
            return 1
    if args.command == "status":
        try:
            state = StateStore(args.run_dir).load()
            print(json.dumps({
                "issue": state["issue"],
                "phase": state["phase"],
                "phases": {name: value["status"] for name, value in state["phases"].items()},
                "artifact_rows": len(state.get("inventory", [])),
                "bugs": len(state.get("bugs", [])),
                "statuses": {
                    bug["bug_id"]: bug.get("status")
                    for bug in state.get("bugs", [])
                },
            }, indent=2, sort_keys=True))
            return 0
        except (ServiceError, OSError, ValueError, KeyError, TypeError, RuntimeError) as exc:
            print(f"serverlog status failed: {exc}", file=sys.stderr)
            return 1
    configure_logging(args.run_dir, args.verbose)
    try:
        if args.command == "run":
            pipeline = Pipeline(
                issue=args.issue,
                run_dir=args.run_dir,
                repo_root=args.repo_root,
                config=load_config(args.config),
                skip_fetch=args.skip_fetch,
            )
            state = pipeline.run(args.through)
            phase_status = state.get("phases", {}).get(args.through, {}).get("status")
            if phase_status != "complete" or (
                args.through == "plan"
                and not (args.run_dir / "publish-plan.json").is_file()
            ):
                print(
                    f"pipeline stopped before completing requested phase {args.through}",
                    file=sys.stderr,
                )
                return 3
            print(json.dumps({
                "phase": state["phase"],
                "artifact_rows": len(state.get("inventory", [])),
                "bugs": len(state.get("bugs", [])),
                "summary": str(args.run_dir / "summary.md"),
                "publish_plan": str(args.run_dir / "publish-plan.json"),
            }))
            return 0
        if not args.apply:
            raise ServiceError("publish requires --apply")
        config = load_config(args.config)
        store = StateStore(args.run_dir)
        state = store.load()
        expected = state.get("config", {}).get("upstream_repo", "microsoft/TypeScript")
        if args.confirm_repository != expected:
            raise ServiceError(
                f"--confirm-repository must exactly equal {expected}"
            )
        plan = read_json(args.run_dir / "publish-plan.json")
        effective_config = merge_config(state.get("config"), config)
        if (args.expected_publisher_login is None) != (
            args.expected_publisher_id is None
        ):
            raise ServiceError(
                "--expected-publisher-login and --expected-publisher-id must be set together"
            )
        if args.expected_publisher_login is not None:
            effective_config["publisher"]["expected_publisher_login"] = (
                args.expected_publisher_login
            )
            effective_config["publisher"]["expected_publisher_id"] = (
                args.expected_publisher_id
            )
        if effective_config.get("upstream_repo") != expected:
            raise ServiceError("publication config cannot override the persisted upstream_repo")
        plan_digest, bundle_digest = validate_publish_plan(
            plan,
            state,
            args.run_dir,
            confirm_repository=args.confirm_repository,
            expected_plan_sha256=args.expected_plan_sha256,
            expected_bundle_sha256=args.expected_bundle_sha256,
        )
        plan["_run_dir"] = str(args.run_dir)
        plan["_plan_sha256"] = plan_digest
        plan["_bundle_sha256"] = bundle_digest
        plan["_run_identity"] = state.get("run_identity")
        store.begin_phase(state, "publish")
        try:
            results = apply_publish_plan(
                plan,
                config=effective_config,
                confirm_repository=args.confirm_repository,
                expected_plan_sha256=args.expected_plan_sha256,
                expected_bundle_sha256=args.expected_bundle_sha256,
            )
        except Exception as exc:
            store.fail_phase(state, "publish", str(exc))
            raise
        state["publish_results"] = results
        store.complete_phase(state, "publish", actions=len(results))
        print(json.dumps({"published_actions": len(results)}))
        return 0
    except (ServiceError, OSError, ValueError, RuntimeError) as exc:
        logging.getLogger("serverlog").error("%s", exc)
        return 1
