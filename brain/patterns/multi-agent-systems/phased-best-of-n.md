---
type: pattern
title: Phased best-of-N
status: active
tags:
  - agents
  - building
  - evals
related:
  - "[[patterns/multi-agent-systems/swarm-vs-team-topologies]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
  - "[[principles/planner-vs-builder-separation]]"
---

# Phased best-of-N

Build a solution in sequential phases (for example scope, design, build, verify). In each phase, run N agents on the same task (3 is a good default), have a judge pick the best candidate, and pass only that candidate to the next phase.

- Team-style pipeline between phases, small swarm inside each phase.
- The judge needs a concrete rubric or check, per [[patterns/verification-ladder-and-banned-patterns]]. A vague "pick the best" collapses to taste.
- Discarded candidates are the price of a higher floor on each phase's output. Choose N by how costly a bad phase is downstream.
- Spend N where a bad phase would poison later ones; a single agent is fine elsewhere.

---

## Timeline

- **2026-12-20:** Seeded from a chat visualising four phases of three agents with the best candidate chosen each time.
