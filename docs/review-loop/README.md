# Review loop

Checks whether first drafts and reviews are getting better, one report per 20 merged pull requests.

```mermaid
flowchart LR
  A[20 merged pull requests] --> B[bin/review-stats counts the facts]
  B --> C[Claude judges each finding]
  C --> D[Report: one miss, one change, one number]
  D --> E[You merge the report and make the change]
  E --> A
```

- **Start it by hand:** run the `review-loop` workflow. It covers up to 20 pull requests merged since the last report.
- **By itself:** it starts on a push to `main` when 20 or more have merged since the last report. It starts at most once a day, and waits while a report's pull request is open.
- **A merge by `merge-gate` starts nothing,** because GitHub starts no workflow for it. The next push to `main` counts it.
- **Closing a report without merging it** means the same pull requests are judged again.
- **Facts on their own:** `bin/review-stats --last 20`.

## One-time setup

In the repository settings, under Actions, General, turn on "Allow GitHub Actions to create and approve pull requests". Without it the `save` job fails and says so. Turn it on, then re-run the failed job.

## How a change is judged

Each report names one change and the number it should move. Later reports compare that number in the pull requests merged after the change with the value before it. With fewer than 10 such pull requests the report says it is too early, and the next one checks again. If the number did not improve, the report says to undo the change.

Twenty pull requests is a small sample. Other changes made in the same weeks also move the numbers.
