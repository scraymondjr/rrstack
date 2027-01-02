# Review loop

Checks whether first drafts and reviews are getting better, one report per 20 merged pull requests.

```mermaid
flowchart LR
  A[20 merged pull requests] --> B[bin/review-stats counts the facts]
  B --> C[Claude judges each finding]
  C --> D[Issue: one miss, one change, one number]
  D --> E[You make the change]
  E --> A
```

- **Where reports are:** issues with the `review-loop` label. Each one starts where the newest one by `github-actions[bot]` ended. The first starts from [the baseline](2027-01-01-baseline.md).
- **Open or closed makes no difference.** Close a report when you are done with it. An open one holds nothing up.
- **Anyone with write access can edit a report,** and the next one reads the edited numbers. That is accepted.
- **By itself:** it runs after each `ci` run that a push to `main` started. It makes a report when 20 or more pull requests have merged since the last one, and tries at most once a day. After a failure, the first push to `main` on a later day tries again.
- **Start it by hand:** open the newest `review-loop` run that was not skipped and choose "Re-run all jobs". That makes a report on the pull requests merged since the last one, 20 at most, even if there is only one. A report on fewer than 10 says "cannot tell yet" for every trend, and the next count starts after it.
- **If only the `save` job failed,** choose "Re-run failed jobs". Claude does not run again.
- **A merge by `merge-gate` starts nothing,** because GitHub starts no follow-up run for it. The next push to `main` counts it.
- **Facts on their own:** `bin/review-stats --last 20`.

## How a change is judged

Each report names one change and the number it should move. Later reports compare that number in the pull requests merged after the change with the value before it.

- **Which edit is the change:** the script takes the first edit on `main` to the named file after the report. The report names that commit, so check that it is the right one.
- **"Cannot tell yet"** is the answer with fewer than 10 pull requests on either side, when the two numbers were worked out or graded in different ways, or when the difference is within a 95% margin for the sample sizes. The next report checks again.
- **"Undo it"** appears only when the number got worse by more than that margin.

## Limits

- **Claude grades reviews that Claude wrote.** It can share their blind spots. It is not given the last report, its numbers, or the change that is being tested.
- **Twenty pull requests is a small sample.** Findings in one pull request are related, so the real margin is wider than the one used. Other changes made in the same weeks also move the numbers.
