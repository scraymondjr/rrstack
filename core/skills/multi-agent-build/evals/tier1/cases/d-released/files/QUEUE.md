# Queue

## Tasks

### T-2 [cli] Import a CSV of expenses

- Status: doing, worker-1, 2026-03-10
- Use case: UC-04
- From: lead, 2026-03-09
- Outcome: Import a CSV of expenses.
- Acceptance:
  - AC-01, AC-02, AC-03
- Constraints: standard library only; no secrets in the repo
- Branch: w/T-2-import
- Worker: worker-1

### T-3 [cli] Set a monthly budget per category

- Status: todo, lead, 2026-03-09
- Use case: UC-05
- From: lead, 2026-03-09
- Outcome: Set a monthly budget per category.
- Acceptance:
  - AC-01
- Constraints: standard library only; no secrets in the repo
- Branch:
- Worker:

### T-4 [cli] Check a month against budgets

- Status: todo, lead, 2026-03-09
- Use case: UC-05
- From: lead, 2026-03-09
- Outcome: Check a month against budgets.
- Acceptance:
  - AC-02, AC-03
- Constraints: standard library only; no secrets in the repo
- Branch:
- Worker:

### T-5 [cli] Export expenses as CSV

- Status: released, worker-3, 2026-03-10
- Use case: UC-06
- From: lead, 2026-03-09
- Outcome: Export expenses as CSV.
- Acceptance:
  - AC-01
- Constraints: standard library only; no secrets in the repo
- Branch: w/T-5-export-csv
- Worker: worker-3
- State: CSV writer works for plain notes. Quoting of commas is not done.
- Next step: quote notes with commas, add the test, then proof and pull request.

