---
type: pattern
title: Swarm vs team agent topologies
status: active
tags:
  - agents
  - orchestration
  - topology
related:
  - "[[patterns/multi-agent-systems/agent-swarm]]"
  - "[[patterns/multi-agent-systems/agent-team]]"
  - "[[principles/planner-vs-builder-separation]]"
  - "[[principles/risk-first-discovery]]"
  - "[[principles/visual-first-communication]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
---

# Swarm vs team agent topologies

The umbrella concept is multi-agent systems (MAS); how the agents are arranged and coordinated is multi-agent orchestration. Swarm and team are two topologies within it.

"Swarm" and "team" have no standard definitions. This page fixes how we use them, then names the hybrid that most real systems end up with.

## Compared

| | Agent swarm | Agent team |
| --- | --- | --- |
| Structure | Flat, many near-identical agents | Specialized roles (planner, builder, reviewer) |
| Coordination | Little or none; local rules or a shared pool | Explicit hand-offs, often a lead agent |
| Scale | Dozens to thousands | Typically 3 to 10 |
| Strength | Breadth: explore many options in parallel | Depth: split a complex job by skill |
| Failure mode | Duplicate, wasted work | Bottleneck at the lead or a hand-off |
| Best for | Search, research, brute-force exploration | Building, shipping, multi-stage workflows |

## Going deeper

- [[patterns/multi-agent-systems/agent-swarm]]: swarm use cases, failure modes, and mitigations.
- [[patterns/multi-agent-systems/agent-team]]: team topologies, use cases, failure modes, and mitigations.
- [[patterns/multi-agent-systems/swarm-for-research]]: why a swarm suits open-ended search.
- [[patterns/multi-agent-systems/phased-best-of-n]]: team pipeline with a small swarm inside each phase.

## Choosing

- Unknown path, broad search: swarm.
- Known stages, distinct skills: team (see [[principles/planner-vs-builder-separation]]).
- Known stages where one bad stage poisons the rest: team with best-of-N inside the risky phases, ordered per [[principles/risk-first-discovery]].

The two explainer visuals for this page (branching swarm, phased best-of-3) are interactive animations from a chat session and are not stored in the repo. See [[principles/visual-first-communication]] for why this page leads with a table.

---

## Timeline

- **2026-12-20:** Seeded from a chat comparing swarms and teams, with a branching-swarm research visual and a phased best-of-3 build visual.
- **2026-12-20:** Linked the new `agent-swarm` and `agent-team` deep-dive pages; this page stays the side-by-side complement.
