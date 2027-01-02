---
milestones:
  - id: M1
    name: First invoice out the door
    use_cases:
      - UC-08
      - UC-01
      - UC-02
      - UC-03
      - UC-07
    exit_test: >
      UC-08, UC-01, UC-02, UC-03, and UC-07 are verified, and flow F-01
      (Send the first invoice) passes end to end, including the ability
      to edit or discard a draft before send (F-02). The latest
      flow-walk audit has no open drift.
  - id: M2
    name: Get paid and stay current
    use_cases:
      - UC-04
      - UC-05
      - UC-06
    exit_test: >
      UC-04, UC-05, and UC-06 are verified, and flow F-03 (Get paid and
      see what is left) passes end to end. The latest flow-walk audit
      has no open drift.
projects:
  - id: P1
    name: From first invoice to paid
    milestones:
      - M1
      - M2
backlog:
  use_cases: []
  ideas:
    - Recurring invoices
    - Automatic late-payment reminders
    - Password reset
    - A client account that lists every invoice, instead of a per-invoice link
---

# Milestone notes

## M1: First invoice out the door

Why this first: a freelancer cannot get value from the app until they can bill someone. Sign-up, a client, a draft, a send, and a way to fix a draft are the smallest slice that does that.

UC-07 stays in M1 even though it is less glamorous than send. An invoice tool that cannot correct a draft is not shippable.

## M2: Get paid and stay current

Why this second: once invoices can go out, the freelancer needs to know what came back and what is late. PDF download is here because it is part of how they and the client keep a record, not part of the first send.

Ideas on the backlog are not commitments. Promote one to a use case only when you are ready to put it in a future milestone.
