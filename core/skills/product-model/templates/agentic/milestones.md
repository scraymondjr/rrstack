---
milestones:
  - id: M1
    name: Safe, reversible outcomes
    use_cases: []
    exit_test: >
      Every use case listed in this milestone is verified against its
      evals, including the never-do-Z cases, and handoff F-01 can be
      walked through end to end. The latest flow-walk audit has no
      open drift.
    # When product/diagrams/ exists, say what changes in each, or "no change":
    # diagram_updates:
    #   architecture: no change
    #   infrastructure: no change
    #   product_map: no change
# Optional, for a larger effort that tracks several milestones (usually two or more):
# projects:
#   - id: P1
#     name: What the larger effort achieves
#     milestones: [M1, M2]
backlog:
  use_cases: []
  ideas:
    - An outcome that needs approval or a new tool, saved for a later milestone.
---

# Milestone notes

A milestone is one or more use cases, a demo flow in
`functional/flows.md`, and an exit test. Copy
`functional/use-cases/_template.yaml` to a `UC-NN-short-slug.yaml` file,
fill it in, and list the ID here. When `product/discovery/` exists, that
exit test also requires that the latest flow-walk audit has no open
drift. New ideas go under `backlog`, not into the current milestone.

Put only outcomes the agent can perform safely — and reversibly, if
possible — into M1. Approval-gated outcomes (sending, paying, sharing)
usually wait until the safe loop is verified.

## M1: Safe, reversible outcomes

Why this first: an agent that files and flags well, and never acts out of
bounds, is already useful. An agent that drafts or sends before that loop
is trusted is a liability.
