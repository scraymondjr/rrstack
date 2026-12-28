---
type: pattern
title: Project DRI kit for agents
status: active
tags:
  - multi-agent
  - project-management
  - dri
  - coordination
  - ade
related:
  - "[[principles/planner-vs-builder-separation]]"
  - "[[patterns/risk-based-decision-tree]]"
related_skills:
  - multi-agent-build
  - product-model
  - decision-tree
---

# Project DRI kit for agents

Ben Kuhn's starter kit for a human project DRI (directly responsible individual) is almost exactly what an autonomous multi-agent system needs to run a project. Replace "people" with "agents" and each habit maps onto a piece of project state or a control loop. Source note: [references/benkuhn-running-major-projects.md](../../references/benkuhn-running-major-projects.md).

## Human DRI habit to multi-agent equivalent

| # | Human DRI starter kit | Multi-agent project execution |
| --- | --- | --- |
| 1 | Working doc: goal, links, open risks, running notes | Canonical project state file, so any agent can orient from a cold start |
| 2 | Milestones with honest confidence intervals | Checkpoints with go/no-go gates, so slippage is caught instead of frog-boiled |
| 3 | Stack-ranked list of who is working on what | Ordered work queue plus active worktree claims, so parallel workers do not collide |
| 4 | Talk in the project channel, not DMs; summarize long threads | Shared project log, with forced compaction back into the project doc |
| 5 | Weekly broadcast: "accomplished Y" or "learned Z", not "worked on X" | High-signal state-diff digests for the human |
| 6 | Weekly sync: silent write, then discuss the top blockers | Periodic lead reconciliation, with human judgment calls batched |
| 7 | Retrospectives | Loop that distills lessons into skills and executable checks |

## Two agent-specific adjustments

1. **Hard-code the "freak out" triggers.** Kuhn notes that a common failure is not raising the alarm soon enough, and people sense drift from experience. Agents do not, so write the stop conditions down: expired leases on a claimed task, step or cost caps, and failing invariants. Hitting one stops the work and escalates.
2. **Replace "long thread, so hold a 5-minute call".** Agents cannot meet. Instead, compact the decision back into the working doc and spawn a fresh context that reads it.

## Control loop

```mermaid
flowchart TD
  W[Project state file: goal, queue, claims, risks, decisions] --> L[Lead reconciles and dispatches]
  L --> K[Workers claim a task and a worktree]
  K --> G[Shared project log]
  G --> C[Compact decisions back into the state file]
  C --> T{Stop trigger or checkpoint?}
  T -->|Go| D[State-diff digest to the human]
  T -->|No-go, or lease, cap, or invariant failed| H[Batched judgment call to the human]
  D --> R[Retro: distill lessons into skills and checks]
  H --> W
  R --> W
```

## Where it fits

- **Gyoza's execution topology** (Project, then Chat/Lead, then Thread/Worker, then Subagent, plus a Persistent agent) names the layers. This kit is the operating rhythm across them: the project holds the state file, the lead reconciles and dispatches, workers claim tasks, and the persistent agent keeps the log and digests.
- **Geoffrey Huntley's Seed loop** makes row 7 mechanical: recurring lessons from retros and skills get compiled into executable checks, so the same mistake is caught by a check next time.
- Neither has a page in `brain/` or `references/` yet, so both are named here in plain text.

Related: [[principles/planner-vs-builder-separation]], [[patterns/risk-based-decision-tree]].

Related skills: `multi-agent-build`, `product-model`, `decision-tree`.

---

## Timeline

- **2026-12-27:** Seeded from Stephen's mapping of Ben Kuhn's project DRI starter kit onto autonomous multi-agent project execution, with two agent-specific adjustments.
