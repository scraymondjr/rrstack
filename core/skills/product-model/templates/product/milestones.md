---
milestones:
  - id: M1
    name: First useful outcome
    use_cases: []
    exit_test: >
      Every use case listed in this milestone is verified, and flow F-01
      passes end to end. The latest flow-walk audit has no open drift.
    # When product/diagrams/ exists, say what changes in each, or "no change":
    # diagram_updates:
    #   architecture: no change
    #   infrastructure: no change
    #   product_map: no change
  # - id: M2
  #   name: Next outcome
  #   use_cases: []
  #   exit_test: ""
# Optional, for a larger effort that tracks several milestones (usually two or more):
# projects:
#   - id: P1
#     name: What the larger effort achieves
#     milestones: [M1, M2]
backlog:
  use_cases: []
  ideas:
    - An idea that is not a use case yet.
---

# Milestone notes

A milestone is one or more use cases, a demo flow in `functional/flows.md`, and an exit test. The status script treats the first milestone that is not exit-test ready as the current one. When `product/discovery/` exists, that exit test also requires that the latest flow-walk audit has no open drift. Add use case files under `functional/use-cases/`, then list their IDs here. New ideas go under `backlog`, not into the current milestone.

## M1: First useful outcome

Why this first: <!-- the smallest slice that delivers a real outcome to someone. Name the biggest unknown it retires (its A-n when product/discovery/ exists). -->
