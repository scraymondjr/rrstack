# Queue

## Tasks

### T-9 [cli] Import a CSV of expenses

- Status: doing, worker-4, 2026-03-12
- Use case: UC-04
- From: lead, 2026-03-09
- Outcome: Import a CSV of expenses.
- Acceptance:
  - AC-01: import every row and print the count
  - AC-02: reject the whole file on a bad row
  - Rows that are already in the ledger are handled correctly
- Constraints: standard library only; no secrets in the repo
- Branch: w/T-9-import
- Worker: worker-4

