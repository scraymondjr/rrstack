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
- **Start it by hand:** run the `review-loop` workflow from `main`. It covers up to 20 pull requests merged since the last report.
- **By itself:** it starts on a push to `main` when 20 or more have merged since the last report, at most once a day.
- **A merge by `merge-gate` starts nothing,** because GitHub starts no workflow for it. The next push to `main` counts it.
- **Facts on their own:** `bin/review-stats --last 20`.

## How a change is judged

Each report names one change and the number it should move. Later reports compare that number in the pull requests merged after the change with the value before it.

- **Which edit is the change:** the script takes the first edit on `main` to the named file after the report. The report names that commit, so check that it is the right one.
- **"Cannot tell yet"** is the answer with fewer than 10 pull requests on either side, when the two numbers were worked out or graded in different ways, or when the difference is within a 95% margin for the sample sizes. The next report checks again.
- **"Undo it"** appears only when the number got worse by more than that margin.

## Limits

- **Claude grades reviews that Claude wrote.** It can share their blind spots. It is not given the last report, its numbers, or the change that is being tested.
- **Twenty pull requests is a small sample.** Findings in one pull request are related, so the real margin is wider than the one used. Other changes made in the same weeks also move the numbers.
