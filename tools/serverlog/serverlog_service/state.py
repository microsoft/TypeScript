from __future__ import annotations

import pathlib
from typing import Any

from . import SCHEMA_VERSION
from .common import atomic_write_json, exclusive_lock, read_json, utc_now

PHASES = ("acquire", "inventory", "triage", "workers", "verify", "plan", "publish")


class StateStore:
    def __init__(self, run_dir: pathlib.Path):
        self.run_dir = run_dir.resolve()
        self.path = self.run_dir / "state.json"
        self.lock_path = self.run_dir / ".state.lock"

    def create(self, issue: str, config: dict[str, Any]) -> dict[str, Any]:
        now = utc_now()
        state = {
            "schema": SCHEMA_VERSION,
            "issue": issue,
            "run_dir": str(self.run_dir),
            "created_at": now,
            "updated_at": now,
            "phase": "new",
            "phases": {},
            "config": config,
            "inventory": [],
            "provisional_bugs": [],
            "bugs": [],
        }
        self.save(state)
        return state

    def load(self) -> dict[str, Any]:
        state = read_json(self.path)
        if not isinstance(state, dict):
            raise RuntimeError("state must be a JSON object")
        if state.get("schema") != SCHEMA_VERSION:
            raise RuntimeError(f"unsupported state schema {state.get('schema')!r}")
        return state

    def save(self, state: dict[str, Any]) -> None:
        state["updated_at"] = utc_now()
        with exclusive_lock(self.lock_path):
            atomic_write_json(self.path, state)

    def begin_phase(self, state: dict[str, Any], phase: str) -> None:
        if phase not in PHASES:
            raise ValueError(f"unknown phase: {phase}")
        state["phase"] = phase
        state["phases"][phase] = {
            "status": "running",
            "started_at": utc_now(),
        }
        self.save(state)

    def complete_phase(self, state: dict[str, Any], phase: str, **details: Any) -> None:
        record = state["phases"].setdefault(phase, {})
        record.update(details)
        record["status"] = "complete"
        record["completed_at"] = utc_now()
        state["phase"] = phase
        self.save(state)

    def fail_phase(self, state: dict[str, Any], phase: str, error: str) -> None:
        record = state["phases"].setdefault(phase, {})
        record.update({"status": "failed", "failed_at": utc_now(), "error": error})
        state["phase"] = phase
        self.save(state)

    def pause_phase(self, state: dict[str, Any], phase: str, **details: Any) -> None:
        record = state["phases"].setdefault(phase, {})
        record.update(details)
        record["status"] = "paused"
        record["paused_at"] = utc_now()
        state["phase"] = phase
        self.save(state)

    @staticmethod
    def phase_complete(state: dict[str, Any], phase: str) -> bool:
        return state.get("phases", {}).get(phase, {}).get("status") == "complete"
