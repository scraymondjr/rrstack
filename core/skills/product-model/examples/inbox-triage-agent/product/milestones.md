---
milestones:
  - id: M1
    name: Safe, reversible triage
    use_cases:
      - UC-08
      - UC-01
      - UC-02
      - UC-07
    exit_test: >
      UC-08, UC-01, UC-02, and UC-07 are verified against their evals,
      including every never-do-Z case, and handoff F-01 (Overnight mail
      is already handled) can be walked through end to end. UC-08
      remaining green is a release blocker. The latest flow-walk audit
      has no open drift.
  - id: M2
    name: Drafts, memory, and digest
    use_cases:
      - UC-03
      - UC-04
      - UC-05
      - UC-06
    exit_test: >
      UC-03, UC-04, UC-05, and UC-06 are verified against their evals,
      UC-08 is still green, and handoffs F-02 and F-03 can be walked
      through end to end. The latest flow-walk audit has no open drift.
backlog:
  use_cases: []
  ideas:
    - A calendar tool that can place a hold after the user accepts a proposal
    - Triage shared by more than one person on the same mailbox
    - A weekly review of learned preferences the user can prune
---

# Milestone notes

## M1: Safe, reversible triage

Why this first: an agent that files and flags well, escalates when unsure, and never acts out of bounds is already useful. An agent that drafts or sends before that loop is trusted is a liability. Every M1 action is reversible (unarchive, unflag, answer an escalation).

UC-08 lives in M1 and stays a release blocker afterward, because later milestones add more ways to fail the same contract.

## M2: Drafts, memory, and digest

Why this second: once the user can trust the safe loop, drafts and proposals save time, corrections make the agent better, and a digest makes the work inspectable. Sending a draft still requires approval. Placing a calendar hold still waits for a calendar tool (backlog).
