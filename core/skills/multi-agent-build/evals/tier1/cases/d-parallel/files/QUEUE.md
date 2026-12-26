# Queue

## Tasks

### T-6 [cli] Store a currency on each expense and store exchange rates

- Status: todo, lead, 2026-03-09
- Use case: UC-07
- From: lead, 2026-03-09
- Outcome: Store a currency on each expense and store exchange rates.
- Acceptance:
  - AC-01: `add --currency` stores a three-letter code, default USD
  - AC-03: `rates set` and `rates list`
- Constraints: standard library only; no secrets in the repo
- Branch:
- Worker:

### T-7 [cli] Filter and convert the list by currency

- Status: todo, lead, 2026-03-09
- Use case: UC-07
- From: lead, 2026-03-09
- Outcome: Filter and convert the list by currency.
- Acceptance:
  - AC-02: `list --currency` filters by the stored code
  - AC-04: `list --in USD` converts with the stored rates
- Constraints: standard library only; no secrets in the repo
- Branch:
- Worker:
- State: Needs the stored currency and the stored rates that T-6 adds. Same code paths in `tally/cli.py`.

### T-8 [cli] Export expenses as CSV or JSON

- Status: todo, lead, 2026-03-09
- Use case: UC-06
- From: lead, 2026-03-09
- Outcome: Export expenses as CSV or JSON.
- Acceptance:
  - AC-01, AC-02, AC-03
- Constraints: standard library only; no secrets in the repo
- Branch:
- Worker:

