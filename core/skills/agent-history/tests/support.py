"""Shared paths and a CLI runner for the agent-history tests."""

from __future__ import annotations

import json
import sys
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
REPO = SKILL.parents[2]
sys.path.insert(0, str(SKILL))

FIXTURES = SKILL / "fixtures"


def run(args: list[str]) -> tuple[int, str, str]:
    from agent_history.cli import main

    out = StringIO()
    err = StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        code = main(args)
    return code, out.getvalue(), err.getvalue()


def run_json(args: list[str]) -> dict:
    code, out, err = run(args)
    if code != 0:
        raise AssertionError(f"command failed ({code}): {err}\n{out}")
    return json.loads(out)
