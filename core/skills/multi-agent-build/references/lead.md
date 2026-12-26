# Lead: coordinator and orchestrator

Read this when you write specs, build one yourself, queue tasks, or dispatch workers. The queue format is in [queue.md](queue.md). Review is in [review.md](review.md).

## Spec ready

The coordinator hands a spec to the orchestrator only when all of the following are true:

- The use case and its spec exist, share one stable ID, and describe the same outcome.
- Acceptance criteria are testable. Use Given / When / Then, or evals when the product is an agent.
- Each criterion says how it will be checked: a command, or `review` when no command can.
- The use case traceability block names the technical files it touches.
- The use case is in the current milestone, or the owner has asked for a backlog item by ID.
- Any decision a worker would otherwise guess is written in the spec, or named on the task as a question for the owner.

The handoff is the use case ID plus the statement that the spec is ready. The orchestrator queues that spec only. If a criterion is missing, or the model and the spec disagree, the orchestrator sends the spec back to the coordinator and does not write tasks for it.

The coordinator decides what is next. The default is the current milestone's next unverified use case. The orchestrator does not pull backlog into the milestone, and a worker does not start a later use case.

## Direct build

For ready work that fits in one session. The lead does this itself, without workers. When the lead is split, the orchestrator does it.

1. Check that the spec is [ready](#spec-ready). Ask the owner about any gap before you build. When the lead is split, send the gap to the coordinator instead.
2. Look for work already started: a queue task, or a pushed branch named for the use case. Resume that branch if there is one, starting from the `State:` and `Next step:` lines in its last commit. Set an existing queue task to `doing` with yourself as the worker, unless a live worker already holds it. Leave that one to its worker. Otherwise add nothing to the queue.
3. Read what [/next-uc](../../../commands/next-uc.md) says to read, set the use case to `building`, and push the branch with that commit before you write code. The branch name carries the use case ID, so the next session can find it. Use one branch and one pull request per use case. When two use cases change the same files, start the second branch from the first.
4. Add tests for the acceptance criteria. Run them and the existing tests from a clean start.
5. Update the product model on the same branch by following [/update-model](../../../commands/update-model.md).
6. Open the pull request as a draft. Write the description with the [pr-description](../../pr-description/SKILL.md) skill and put the [proof block](../templates/proof.md) after it.
7. Get a [fresh review](review.md#direct-builds) when the work touches sign-in or permissions, money, deleting or migrating data, or an interface other code or people already depend on. Get one for every direct build when `AGENTS.md` names a merger other than the owner. Otherwise the owner's review at merge is the independent one.
8. Mark the pull request ready. If a queue task exists, set it to `review` with the pull request URL. The lead does not accept its own code, so the task moves to `done` when a fresh reviewer accepts it or the owner merges it.
9. If you must stop early, commit and push the work in progress, with `State:` and `Next step:` lines in the commit message. If a queue task exists, set it to `released` with the same two lines.

## Coordinator procedure

1. Read the product model and the discovery notes with the owner and choose the next outcome.
2. Add or update the use case, spec, traceability, and milestone.
3. Run `python scripts/status.py --check`.
4. Hand the use case ID to the orchestrator as spec-ready, or write the open question and wait.
5. Before calling a milestone done, follow [Milestone exit](#milestone-exit).

## Orchestrator procedure

For work that does not fit in one session.

1. Read the spec. Send it back if it is not ready.
2. Split the spec into tasks one session can finish: one branch, one pull request, a few acceptance criteria. Fill in `Verify`, `Touches`, `Depends on`, and `Risk` for each. Draw the task lines so `Touches` do not overlap where the work allows it. Append the tasks with the next free IDs, status `todo`.
3. Pick what to dispatch by [Ready and parallel](queue.md#ready-and-parallel). Set `doing`, the worker, and the branch on each task before its worker starts.
4. Send each worker a [brief](#brief), in its own worktree.
5. On a result, follow [review.md](review.md). On a stop or a question, set `released` or `blocked` with the state and the next step.
6. When the last task of a use case is accepted, set the use case status and run `python scripts/status.py --check`.

### Checks first

A check the worker wrote cannot accept the worker's own code, so it sends the task to a fresh reviewer. To pay for that review once per use case instead of once per task, queue the acceptance checks as the first task. That task gets a fresh review. The tasks that depend on it leave those checks unchanged and are accepted on the checks alone.

## Brief

Fill in [templates/brief.md](../templates/brief.md) and send it as the worker's whole prompt. The worker may be a cheaper model that has never seen this skill, so the brief stands alone: the task entry, the files to read, the branch and worktree, and the worker rules. Name files, not topics. Do not paste the lead's conversation.

## Milestone exit

A milestone is not done while the latest flow-walk audit in `product/discovery/audits/` has an open drift finding. Bugs in it become tasks for the orchestrator. Spec gaps and drift go to the coordinator, who changes the model before more work is handed out. Skip the check when the repo has no discovery notes yet.
