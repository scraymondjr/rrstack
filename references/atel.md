---
title: Atel
url: https://github.com/grahamhelton/atel
commit: 33cec48b66efe43659087c74a75d5e0455596f25
license: https://github.com/grahamhelton/atel/blob/33cec48b66efe43659087c74a75d5e0455596f25/LICENSE
author: Graham Helton
saved: 2026-12-14
tags: agent-history, telemetry, claude-code
related_skills: agent-history
---

# Atel

Graham Helton, MIT. Project-local agent telemetry in SQLite. Saved 2026-12-14. The commit was added later: it is the latest one from before this note was saved.

## Summary

- Atel stores what coding agents actually did in a per-project SQLite file, `.atel/events.sqlite`, the way `AGENTS.md` stores instructions. The supported recorders are Pi, omp, and Codex. Claude Code is not one of them.
- A tool call and its result are stored as one action, so a failed attempt and the later fix can be compared without rereading the whole log.
- Query commands list sessions, a timeline, a summary, and actions. `--json` is part of that surface. A skill file tells a fresh agent how to run the commands without a human re-explaining the schema.
- A frozen scope snapshots which sessions exist at review time, and a cutoff, so the agent doing the review is not counted in the review.
- The author's preferred use is a fresh session that looks for repeated manual steps worth turning into a deterministic tool. Atel shows the evidence. It does not build the tool.
- Recordings are local and can contain prompts, source, and credentials. Atel does not redact secrets and it does not delete old rows. The database stays out of git.

## How we use it

`agent-history` keeps the action log, the query commands, the skill, and the frozen scope, and adds a Claude Code ingester, redaction before insert, retention, and token-cost and runaway queries. It does not ship Atel's code.
