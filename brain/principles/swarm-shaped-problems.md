---
type: principle
title: Swarm-shaped problems
status: active
tags:
  - agents
  - swarms
  - multi-agent
sources:
  - "[[sources/vtrivedy-swarms-vs-single-agents]]"
related:
  - "[[principles/planner-vs-builder-separation]]"
  - "[[patterns/three-zone-autonomous-codebase]]"
---

# Swarm-shaped problems

Check the shape of a problem before adding agents to it. Default to a single agent and reach for a swarm only when the problem calls for one.

## Three shapes

1. **Single-agent task.** Most knowledge work: implement a feature, visualize a PR, review a doc.
2. **Agentic map-reduce.** The same job run over every record in parallel. Often mislabeled a swarm.
3. **Swarm.** Independent agents that message each other while working toward a shared goal, or against each other.

## What a swarm buys

- **Scaling search.** More of the hypothesis space gets covered.
- **Seeking entropy.** Variety is introduced on purpose so agents explore the peaks and valleys of the problem empirically.

## Fit

- **Fits:** pursuing orthogonal research directions against a verifiable metric.
- **Does not fit:** implementing a feature from a spec. The communication tax hurts token efficiency and the coherence of the code.

Source: [[sources/vtrivedy-swarms-vs-single-agents]].

Related: [[principles/planner-vs-builder-separation]], [[patterns/three-zone-autonomous-codebase]].

---

## Timeline

- **2026-12-22:** Seeded from Viv's (@Vtrivedy10) mental model of swarms versus single agents.
