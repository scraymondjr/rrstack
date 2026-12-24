---
type: principle
title: Planner vs builder separation
status: active
tags:
  - agents
  - planning
  - execution
related_skills:
  - multi-agent-build
  - product-model
---

# Planner vs builder separation

Separate research, product thinking, specs, evals, and coordination from focused code execution.

General or orchestrator agents own the open-ended work: framing the problem, writing specs, designing evals, and coordinating handoffs. Coding agents own implementation of a well-scoped spec with clear acceptance criteria and verification commands.

Coding-agent build capacity and high-focus context budgets are scarce. Spending them on exploration or coordination wastes capacity that should go to implementing the spec and proving it.

A coding agent that is still discovering the problem is doing the planner's job with the builder's budget.

Related skills: `multi-agent-build`, `product-model`.

---

## Timeline

- **2026-12-20:** Seeded as the split between orchestrator work and coding-agent execution.
