# Queue

Read this before you write or change a queue entry.

The queue is one markdown file on the default branch of the project repo, at the path `AGENTS.md` names. Copy [templates/QUEUE.md](../templates/QUEUE.md) there.

The orchestrator is the only writer. It commits queue edits straight to the default branch, because they are bookkeeping and not product changes. If the default branch is protected, `AGENTS.md` names a queue branch instead. Workers never edit the queue. They report in the pull request and in their last message, and the orchestrator copies what matters into the entry. A task branch that changes the queue file is sent back. A lead that builds a queued task itself fills in its own session as the worker.

IDs are `T-<n>`, given in order, never reused.

## Status

| Status | Meaning | The orchestrator sets it when |
| --- | --- | --- |
| `todo` | Written. No worker yet. | It writes the task |
| `doing` | Dispatched. Worker and branch are filled in. | It dispatches, before the worker starts |
| `released` | Stopped mid-task. Work in progress is on the named branch. The next worker resumes that branch. | A worker stops early, or its session is gone |
| `review` | Pull request is open with proof. | The worker reports the pull request |
| `done` | Accepted. Merge is a separate step. | Review accepts |
| `blocked` | Waiting on a named party: `blocked: owner`, `blocked: coordinator`, or `blocked: orchestrator`. The question is on the task. | Anyone is stuck |

`review` returns to `doing` on a send-back, on the same branch. A `blocked` task keeps its branch. When the answer arrives, set it to `released` if a branch exists, and to `todo` if it does not.

A task stays `doing` only while its worker's session is live. When a worker is gone without a report, read the branch head, write the state and the next step yourself, and set `released`.

## Ready and parallel

A task is ready when every task in its `Depends on` is `done`. Branch from the default branch when those are merged. Otherwise branch from the accepted branch it depends on, and name that branch in the brief.

Dispatch order is the oldest `released` task, then the oldest ready `todo` task. Dispatch several ready tasks at once only when their `Touches` do not overlap, each in its own worktree. Tasks that overlap run one after another.

## Task fields

Every task uses this heading, with the outcome in ten words or fewer:

```text
### T-<n> [<area>] <outcome>
```

| Field | Required | What it holds |
| --- | --- | --- |
| Status | always | One status above, plus the date (`YYYY-MM-DD`) |
| Use case | always | The `UC-<n>` this task implements. One use case per task. A large use case becomes several tasks that cite the same ID and name which criteria each one covers |
| Outcome | always | One sentence: the result, not the implementation |
| Acceptance | always | Testable bullets copied from the spec. This is what review checks |
| Verify | always | For each acceptance bullet, the command that proves it and the expected result, or `review` when no command can |
| Touches | always | The files or directories the task may change. Leave out the queue and `product/` |
| Depends on | always | Task IDs that must be `done` first, or `none` |
| Risk | always | `normal`, or `high` when the task touches sign-in or permissions, money, deleting or migrating data, or an interface other code or people already depend on |
| Constraints | always | Limits for this task. Secrets stay out of the repo. Add any limit from `AGENTS.md` |
| Branch | from `doing` on | Task branch name. Prefix comes from `AGENTS.md` |
| Worker | from `doing` on | The session and the model |
| PR | from `review` on | Pull request URL. The proof block is in it. A draft URL goes with `released` |
| State | on `released`, send-back, or `blocked` | What is already true |
| Next step | on `released`, send-back, or `blocked` | The single next action |
| Review | on accept or send-back | `accept` or `send back`, who reviewed (`checks` or `fresh`), the gap or the confirmation, the head commit, and the date |

Finished tasks stay in the file. The history is how the next session sees what already landed.
