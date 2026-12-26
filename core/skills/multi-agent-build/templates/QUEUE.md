# Queue

Work list for this repo. Statuses, fields, and handoffs are defined by the multi-agent-build skill. This file is the canonical queue when it is on the default branch, at the path named in `AGENTS.md`.

Only the orchestrator writes this file. IDs are `T-<n>`, issued in order, and never reused. Dispatch the oldest `released` task first, then the oldest `todo` task whose `Depends on` are all `done`. Leave finished tasks in the file.

| Status | Meaning |
| --- | --- |
| `todo` | Written. No worker yet. |
| `doing` | Dispatched. Worker and branch are filled in. |
| `released` | Stopped mid-task. Work in progress is on the named branch. Resume that branch. |
| `review` | Pull request is open with proof. |
| `done` | Accepted. The merger named in `AGENTS.md` merges. |
| `blocked` | Waiting on a named party. The question is on the task. |

## Tasks

Copy the block below for each new task. Delete the `T-00` copy once a real task exists. Do not reuse an ID.

### T-00 [area] Outcome in ten words or fewer

- Status: todo, YYYY-MM-DD
- Use case: UC-00
- Outcome: <!-- one sentence: the result, not the implementation -->
- Acceptance:
  - <!-- testable criterion copied from the spec -->
- Verify:
  - <!-- command and expected result for each criterion, or "review" -->
- Touches: <!-- files or directories this task may change -->
- Depends on: none
- Risk: normal
- Constraints: <!-- limits for this task; no secrets in the repo -->
- Branch:
- Worker:
- PR:
- State:
- Next step:
- Review:
