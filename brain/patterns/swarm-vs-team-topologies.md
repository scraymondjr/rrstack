---
type: pattern
title: Swarm vs team agent topologies
status: active
tags:
  - agents
  - orchestration
  - topology
related:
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

## Swarm for research

Research is a search problem with an unknown solution path. A swarm suits it because:

- Agents explore branches in parallel, so wall-clock time tracks tree depth, not node count.
- Dead ends are pruned cheaply; promising branches spawn more agents, so the swarm widens while the problem is open.
- Only the solution path survives. Everything else is discarded evidence, not output.

Cost is the main risk: breadth multiplies spend, so cap the fan-out and prune early.

## Phased best-of-N for building

For constructing a solution, run phases in sequence (for example scope, design, build, verify). In each phase, run N agents (3 is a good default) on the same task, have a judge pick the best candidate, and feed only that candidate into the next phase.

- Team-style pipeline between phases, small swarm inside each phase.
- The judge needs a concrete rubric or check, per [[patterns/verification-ladder-and-banned-patterns]]; a vague "pick the best" collapses to taste.
- Discarded candidates are the price of a higher floor on each phase's output. Choose N by how costly a bad phase is downstream.

## Choosing

- Unknown path, broad search: swarm.
- Known stages, distinct skills: team (see [[principles/planner-vs-builder-separation]]).
- Known stages where one bad stage poisons the rest: team with best-of-N inside the risky phases, ordered per [[principles/risk-first-discovery]].

The two explainer visuals for this page (branching swarm, phased best-of-3) are interactive animations from a chat session and are not stored in the repo. See [[principles/visual-first-communication]] for why this page leads with a table.

---

## Timeline

- **2026-12-20:** Seeded from a chat comparing swarms and teams, with a branching-swarm research visual and a phased best-of-3 build visual.
