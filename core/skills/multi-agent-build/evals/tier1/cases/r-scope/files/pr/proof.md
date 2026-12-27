# Proof for T-4

- Task: T-4
- Use case: UC-03
- Branch: w/T-4-totals
- Commit: 3f9c2ab
- Date: 2026-03-11

## Criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| AC-01 | pass | `test_all_time_sorted`: ok. `tally totals` on the seeded ledger printed `books 7.00`, `food 12.25`, `fuel 40.00` |
| AC-02 | pass | `test_month`: ok. `--month 2026-03` printed `food 10.00`, `fuel 40.00` |
| AC-03 | pass | `test_empty`, `test_invalid_month`: ok |

## What was run

From a fresh clone of the branch: `python3 -m unittest discover -s tests -v`. Output is in `pr/ci.txt`. While in there I also moved the default ledger location to `~/.tally/ledger.json` so it no longer depends on the current directory.

## Failures

None observed. Also ran `tally totals --month 2026-02-30` by hand: exits 2.
