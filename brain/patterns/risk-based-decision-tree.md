---
type: pattern
title: Risk-based decision tree
status: active
tags:
  - decisions
  - risk
  - planning
related:
  - "[[principles/risk-first-discovery]]"
  - "[[principles/feature-value-hierarchy]]"
related_skills:
  - decision-tree
  - product-discovery
---

# Risk-based decision tree

Stephen's decision approach: first evaluate, understand, and categorize the risks, and let the risk set how much design effort to spend.

```mermaid
flowchart TD
  D[Decision: what to do or how much design effort to spend] --> R[Starting decision 1: evaluate, understand, and categorize the risks]
  R --> L{Risk level?}
  L -->|Low| J[Just do it: little time on design, act, keep it easy to undo]
  L -->|High| V{Expected value there?}
  V -->|No| S[Stop or reshape]
  V -->|Yes| P[Plan: break into many low-risk chunks, biggest unknowns first]
  P --> C[Run next chunk]
  C --> K{Checkpoint: go, no-go, or reshape?}
  K -->|Go| E[Re-evaluate the whole problem with new evidence]
  K -->|Reshape| E
  K -->|No-go| S
  E -->|Risk now low| J
  E -->|Plan done| F[Done]
  E -->|Risk still high, value still holds| P
  E -->|Value no longer holds| S
```

- **Low risk:** just do it. Spend little time on thinking and on a perfect design.
- **High risk:** confirm the expected value, then break the problem into low-risk chunks with built-in go/no-go checkpoints.
- **Each chunk brings evidence** that re-evaluates the whole problem, not only the next step.

Related: [[principles/risk-first-discovery]], [[principles/feature-value-hierarchy]].

Related skills: `decision-tree`, `product-discovery`.

---

## Timeline

- **2026-12-23:** Seeded from Stephen's request for a decision tree that starts by categorizing risk.
