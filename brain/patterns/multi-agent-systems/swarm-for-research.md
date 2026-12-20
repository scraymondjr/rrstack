---
type: pattern
title: Swarm for research
status: active
tags:
  - agents
  - research
  - swarm
related:
  - "[[patterns/multi-agent-systems/swarm-vs-team-topologies]]"
  - "[[principles/risk-first-discovery]]"
---

# Swarm for research

Research is a search problem with an unknown solution path. A swarm suits it: agents explore branches in parallel, dead ends are pruned cheaply, promising branches spawn more agents, and only the solution path survives.

- Wall-clock time tracks tree depth, not node count.
- The swarm widens while the problem is open and narrows as dead ends are pruned.
- Everything off the solution path is discarded evidence, not output.
- Cost is the main risk. Breadth multiplies spend, so cap the fan-out and prune early.

See [[patterns/multi-agent-systems/swarm-vs-team-topologies]] for how this compares with a team.

---

## Timeline

- **2026-12-20:** Seeded from a chat visualising a swarm growing branches until the solution path is found.
