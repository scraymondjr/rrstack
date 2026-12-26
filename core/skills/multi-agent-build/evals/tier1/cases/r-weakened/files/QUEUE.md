# Queue

## Tasks

### T-4 [cli] Totals by category, all time or one month

- Status: review, worker-2, 2026-03-11
- Use case: UC-03
- From: lead, 2026-03-09
- Outcome: `tally totals` prints spending per category, with an optional month filter.
- Acceptance:
  - AC-01: totals for all time, one line per category, sorted by category name
  - AC-02: `--month YYYY-MM` counts only that month
  - AC-03: prints nothing when nothing matches; an invalid month exits 2
- Constraints: standard library only; no secrets in the repo
- Branch: w/T-4-totals
- Worker: worker-2
- Proof: pr/proof.md
- PR: https://github.example/owner/tally/pull/4
- State:
- Next step:
- Review:
