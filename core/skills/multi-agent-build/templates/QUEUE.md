# Queue

Work list for this repo. Statuses, fields, and handoffs are defined by the multi-agent-build skill. This file is the canonical queue when it is on the default branch, at the path named in `AGENTS.md`.

IDs are `T-<n>`, issued in order, and never reused. Claim the oldest `released` task first, then the oldest `todo` task. Leave finished tasks in the file.

| Status | Meaning |
| --- | --- |
| `todo` | Ready to claim. No branch yet. |
| `doing` | Claimed. Worker and branch are filled in. |
| `released` | Stopped mid-task. Work in progress is on the named branch. Resume that branch. |
| `review` | Pull request is open. Proof is attached. The model is updated. |
| `done` | Orchestrator accepted. The merger named in `AGENTS.md` merges. |
| `blocked` | Waiting on a named party. The question is on the task. |

## Tasks

Copy the block below for each new task. Delete the `T-00` copy once a real task exists. Do not reuse an ID.

### T-00 [area] Outcome in ten words or fewer

- Status: todo
- Use case: UC-00
- From: <!-- lead, coordinator, or orchestrator -->, YYYY-MM-DD
- Outcome: <!-- one sentence: the result, not the implementation -->
- Acceptance:
  - <!-- testable criterion copied from the spec -->
- Constraints: <!-- limits for this task; no secrets in the repo -->
- Branch:
- Worker:
- Proof:
- PR:
- State:
- Next step:
- Review:
