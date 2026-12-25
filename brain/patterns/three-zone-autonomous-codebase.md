---
type: pattern
title: Three-zone autonomous codebase
status: draft
tags:
  - architecture
  - autonomy
  - contracts
related:
  - "[[patterns/deterministic-risk-floors]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
---

# Three-zone autonomous codebase

**Status: draft.** This page is filed for later revision. Do not treat it as settled practice.

"Slow Shell / Fast Core" is a three-zone repo architecture enforced by path and CI, not only by prompt rules. The split follows a public observation, via @poteto: human-facing surfaces need taste and judgment and suffer from rapid churn, while machine-facing internals benefit from continuous autonomous optimization behind stable contracts and hard-to-game objective functions.

## Zones

- **Zone 1 — Slow Shell + Contracts** (`ui/`, `design/`, `copy/`, `contracts/`). Human-facing UX and flows, plus typed API or MCP schemas and database migrations. Human review is required to merge.
- **Zone 2 — Guardrailed Glue** (`handlers/`, `workflows/`, `prompts/`). Orchestration. Human or batched review, gated by contract tests and evals.
- **Zone 3 — Autonomous Fast Core** (`retrieval/`, `indexing/`, `routing/`, `pipelines/`, `scrapers/`, `cache/`). Machine-facing modules behind frozen Zone 1 contracts. Each module owns a deterministic fitness function (`eval.*` measuring recall, p95, cost per call, pass rate, plus hard floors) so autonomous agents can optimize and auto-merge when contract tests stay 100% green and fitness improves without regressing invariants.

Keep the zone names generic. Enforcement belongs in path rules and CI, the same idea as [[patterns/deterministic-risk-floors]] and [[patterns/verification-ladder-and-banned-patterns]].

---

## Timeline

- **2026-12-20:** Seeded as `status: draft` for later iteration.
