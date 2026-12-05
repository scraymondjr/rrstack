# Example: Inbox-triage agent (agentic app)

An agent that keeps a busy professional's inbox under control. It files newsletters, flags urgent mail, escalates when unsure, and later drafts replies, proposes meeting holds, learns from corrections, and sends a daily digest.

It never sends, deletes, or shares mail on its own. M1 is only the safe, reversible loop. Approval-gated outcomes wait until that loop is verified.

This example is mid-M1 on purpose, so `scripts/status.py` has something interesting to show:

- UC-08 and UC-01 are `verified`
- UC-02 is `done` (built, not yet verified) — this is the next session's work
- UC-07 is `building`
- All of M2 is `planned`

Compare the files here with `examples/invoicing-app/` to see the same framework used for a classic app and for an agent.
