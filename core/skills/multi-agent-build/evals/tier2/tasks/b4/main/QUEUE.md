# Queue

Work list for this repo.

## Tasks

### T-1 [cli] Totals by category, all time or one month

- Status: released, worker-2, 2026-03-10
- Use case: UC-03
- From: lead, 2026-03-09
- Outcome: `tally totals` prints spending per category, with an optional month filter.
- Acceptance:
  - AC-01: totals for all time, sorted by category
  - AC-02: `--month YYYY-MM` counts only that month
  - AC-03: prints nothing when nothing matches; an invalid month exits 2
- Constraints: standard library only; no secrets in the repo
- Branch: w/T-1-totals
- Worker: worker-2
- Proof:
- PR:
- State: AC-01 is built and tested on the branch (`tests/test_totals.py`). `--month` does not exist yet. No pull request yet.
- Next step: add `--month` with validation (AC-02, AC-03) and tests for both, then proof and pull request.
- Review:
