---
name: multi-agent-build
description: >
  Use when several agents build one repo: a lead owns the product model,
  writes specs, and queues tasks, workers implement one task each, and a
  fresh reviewer checks each result. Larger projects can split the lead
  into a coordinator and an orchestrator. Also use when writing the queue,
  handing off a ready spec, reviewing a worker result, or resuming a
  task stopped by a usage limit.
---

# Multi-agent build

A lead and its workers share one repo. The product model is what the product is. The queue is the work still to do. A pull request is how a task leaves a worker.

This skill is the handoff contract. It does not name a repo, a queue path, or which assistant, bot, or coding session fills a role. Those choices belong in the project repo's `AGENTS.md`. Copy [templates/AGENTS.md](templates/AGENTS.md) into that file and fill it in.

The coordinator keeps the model with the [product-model](../product-model/SKILL.md) skill: technical files for data, interface, and workflow (and policy when an agent can act), functional files for use cases, specs, and flows, and milestones. The coordinator also owns the discovery notes in `product/discovery/` and follows the [product-discovery](../product-discovery/SKILL.md) skill. Discovery does not edit code. It changes the model through the coordinator. Workers start with [/next-uc](../../commands/next-uc.md) and cannot call a task done without [/update-model](../../commands/update-model.md). If the client has no slash commands, read those two files and follow them.

## Roles

**Lead.** The default. One session that talks to the human owner and does both the coordinator's and the orchestrator's work below. It does not implement tasks. Wherever this skill names the coordinator or the orchestrator, that is the lead, and `blocked: coordinator` and `blocked: orchestrator` both wait on the lead. The queue, the [spec-ready](#spec-ready) checklist, and the review still apply.

**Reviewer.** With a lead, a fresh agent reviews each pull request, because the lead wrote the spec and may review against what it meant instead of what it wrote. Give the reviewer only the task, the spec, the proof, and the pull request, not the lead's conversation. It follows [Review](#review) and reports accept or send back with the gaps. The lead records the result. The reviewer is never the worker who wrote the code.

### When to split the lead

Use a separate coordinator and orchestrator when at least one of these is true:

- Tracking workers crowds out product discussion with the owner.
- Several repos or queues run at once.
- Work continues for hours without the owner.

Otherwise keep one lead. Record the choice in `AGENTS.md`.

**Coordinator.** The assistant that talks to the human owner. It owns the product model and the discovery notes, decides what is next, and writes specs. It does not implement tasks.

**Orchestrator.** An assistant bot or a lead Claude Code session. It splits a ready spec into small tasks in the queue, dispatches one task to one worker, reviews the result against the spec, and updates the model. When it is separate from the coordinator, it is the second reader of the spec and can review results itself.

**Worker.** A Claude Code or Codex session. Claude Code sessions stop when their usage limit hits, so every task must be resumable. A worker builds one task, attaches proof, opens a pull request, and stops.

## Spec ready

The coordinator hands a spec to the orchestrator only when all of the following are true:

- The use case and its spec exist, share one stable ID, and describe the same outcome.
- Acceptance criteria are testable. Use Given / When / Then, or evals when the product is an agent.
- The use case traceability block names the technical files it touches.
- The use case is in the current milestone, or the owner has asked for a backlog item by ID.
- Any decision a worker would otherwise guess is written in the spec, or named on the task as a question for the owner.

The handoff is the use case ID plus the statement that the spec is ready. The orchestrator queues that spec only. If a criterion is missing, or the model and the spec disagree, the orchestrator sends the spec back to the coordinator and does not write tasks for it.

The coordinator decides what is next. The default is the current milestone's next unverified use case. The orchestrator does not pull backlog into the milestone, and a worker does not start a later use case.

## Queue

The queue is one markdown file in the project repo, at the path `AGENTS.md` names. Copy [templates/QUEUE.md](templates/QUEUE.md) there. The orchestrator adds tasks. IDs are `T-<n>`, given in order, never reused. Workers do not mint IDs.

The copy on the default branch is canonical. A worker also edits the queue on the task branch and pushes that edit with the work. Before dispatching, the orchestrator reads the canonical file and every open task branch. When the two disagree, the branch copy wins for the task that branch names. The orchestrator copies a `released` or `review` entry back to the canonical file before giving out other work. A merged pull request should already contain the matching queue update.

### Status

| Status | Meaning | Who sets it |
| --- | --- | --- |
| `todo` | Ready to claim. No branch yet. | Orchestrator, when the task is written |
| `doing` | Claimed. Worker and branch are filled in. | Orchestrator at dispatch, or the worker if it claims from the queue |
| `released` | Stopped mid-task. Work in progress is on the named branch. The next worker resumes that branch. | Worker, when it stops |
| `review` | Pull request is open. Proof is attached. The model is updated. | Worker |
| `done` | Orchestrator accepted the result. Merge is a separate step. | Orchestrator |
| `blocked` | Waiting on a named party. Write `blocked: owner`, `blocked: coordinator`, or `blocked: orchestrator`, and write the question on the task. | Whoever is stuck |

`review` returns to `doing` when the orchestrator sends the work back, on the same branch. A worker that picks up a `released` or `blocked` task sets it to `doing` on that same branch. A `blocked` task keeps its branch. When the answer arrives, set the status to `released` if a branch exists, and to `todo` if it does not.

Claim order is the oldest `released` task, then the oldest `todo` task. One task per worker session. Set `doing`, the worker, and the branch, and push that queue edit, before writing other code. If that push shows someone else already claimed it, pick again.

### Task fields

Every task uses this heading, with the outcome in ten words or fewer:

```text
### T-<n> [<area>] <outcome>
```

| Field | Required | What it holds |
| --- | --- | --- |
| Status | always | One status above, plus who changed it and the date (`YYYY-MM-DD`) |
| Use case | always | The `UC-<n>` this task implements. One use case per task. A large use case becomes several tasks that cite the same ID and name which criteria each one covers |
| From | always | Who queued the task, and the date |
| Outcome | always | One sentence: the result, not the implementation |
| Acceptance | always | Testable bullets copied from the spec. This is what review checks |
| Constraints | always | Limits for this task. Secrets stay out of the repo. Add any limit from `AGENTS.md` |
| Branch | from `doing` on | Task branch name. Prefix comes from `AGENTS.md` |
| Worker | from `doing` on | Who claimed it |
| Proof | from `review` on | Link to the proof block |
| PR | from `review` on | Pull request URL. On a usage-limit stop this may be a draft URL, and the status stays `released` |
| State | on `released`, send-back, or `blocked` | What is already true |
| Next step | on `released`, send-back, or `blocked` | The single next action |
| Review | on accept or send-back | `accept` or `send back`, the gap or the confirmation, and the date |

The blank task to copy is in [templates/QUEUE.md](templates/QUEUE.md). Finished tasks stay in the file. The history is how the next session sees what already landed.

## Milestone exit

A milestone is not done while the latest flow-walk audit in `product/discovery/audits/` has an open drift finding. Bugs in it become tasks for the orchestrator. Spec gaps and drift go to the coordinator, who changes the model before more work is handed out. Skip the check when the repo has no discovery notes yet.

## Definition of done

A worker calls its task done by moving it to `review`. Both parts are required:

1. **Proof is attached.** Fill in [templates/proof.md](templates/proof.md). Put the block in the pull request, and link it from the queue entry. Proof is evidence a reviewer can check without replaying the session: which acceptance criteria were exercised, what was run, where the evidence is (command output, logs, screenshots, or a short recording), and what failed. Cover the acceptance path from a clean start, and repeat that pass. When the behavior depends on inputs and environments, attach a table of those inputs against those environments with evidence in every cell. A sentence that says the tests passed, with no output and no link, is not proof. List failures in the same detail as passes.
2. **The model is updated.** Run `/update-model` in the same session, before `review`. Every use case the task touched has an honest status and an accurate traceability block. The technical files match what now exists. `python scripts/status.py --check` exits 0.

`done` on the use case means the implementation is in place. `verified` still follows the product-model skill: mapped tests or evals passed, or a human signed off in the use case file. A pull request is not that sign-off. The orchestrator corrects a use case the worker marked `verified` without that evidence.

## Who merges

The human owner merges. A project repo may name a different merger in its `AGENTS.md`. Until that file says otherwise, the owner is the only one who merges.

A worker leaves its own pull request unmerged. The orchestrator does too, unless `AGENTS.md` names the orchestrator as the merger. Acceptance records that the work meets the spec. A new commit after that note needs another review, because the note covers the head it names.

## Usage limit

When a worker hits a usage limit, or stops for any other reason before `review`:

1. Commit the work in progress and push it to the task branch. Include the queue edit in that commit.
2. On the queue entry, record the branch, the commit, what is already done, and the single next step.
3. Set the status to `released`. Leave any pull request as a draft. `released` is not `review`.
4. Stop.

The next worker checks out that branch and does the recorded next step. It does not open a second branch for the same task. The orchestrator publishes the `released` entry to the canonical queue, then dispatches that task before any newer `todo`.

## Review

The orchestrator, or the fresh reviewer when there is a lead, reviews the pull request against the task's acceptance bullets and the spec. Taste is not a criterion.

**Accept** when every acceptance bullet is met, the proof covers those bullets, failures are listed, `/update-model` was run, `scripts/status.py --check` exits 0, and the pull request stays inside the task. On the task branch, set the queue status to `done` and write the review note and the date in that same update. Update the model if the review changed a status. Run `scripts/status.py --check` again. Tell the merger the pull request is ready. Merging is the merger's step, unless `AGENTS.md` names the orchestrator.

**Send back** when any of those are missing. Name the failed criteria and the missing proof or model update as the next step. Set the status to `doing` on the same branch. Do not widen the spec so the pull request passes. If the spec itself is wrong, set `blocked: coordinator` and hand the use case ID back. The coordinator changes the spec or drops the task.

## Procedures

### Coordinator

1. Read the product model and the discovery notes with the owner and choose the next outcome.
2. Add or update the use case, spec, traceability, and milestone.
3. Run `python scripts/status.py --check`.
4. Hand the use case ID to the orchestrator as spec-ready, or write the open question and wait.
5. Before calling a milestone done, follow [Milestone exit](#milestone-exit).

### Orchestrator

1. Read the spec. Send it back if it is not ready.
2. Reconcile the canonical queue with open task branches before adding or dispatching work.
3. Split the spec into tasks one session can finish: one branch, one pull request, a few acceptance criteria. Append them with the next free IDs, status `todo`.
4. Dispatch the oldest `released` task, otherwise the oldest `todo` task, to one worker. Give the worker the task ID, the use case ID, the queue path, and the two commands: start with `/next-uc`, finish with proof and `/update-model`.
5. On a result, accept or send back as above. A lead dispatches a fresh reviewer first and records its result.

### Worker

1. Take the task the orchestrator named. If none was named, take the oldest `released` task, otherwise the oldest `todo` task. For a `released` task, check out the recorded branch before any other edit.
2. Record `doing`, the worker, the branch, and the date. Push that queue edit before writing product code. If the push shows someone else already claimed it, pick again.
3. Run `/next-uc`. The task's use case must be that use case, or a slice of it. If the queue points at a later milestone, set `blocked: coordinator` and stop.
4. On a branch that was `released`, do the recorded next step. Keep the same branch.
5. Implement the task's acceptance criteria and nothing else.
6. Fill in the proof block. Run `/update-model`.
7. Open a pull request. Write the description with the [pr-description](../pr-description/SKILL.md) skill, and summarize the proof and the model there. Set the queue entry to `review` with the proof link and the pull request URL. Push. Stop.
8. If the session must stop early, follow [Usage limit](#usage-limit). Leave the task `released`, not `doing`.

## Rules

- The queue and the product model are the record. Write decisions there before acting on them.
- One task, one branch, one pull request.
- IDs stay stable. Dates are absolute.
- Keep secrets, tokens, and private data out of the queue, the proof, and the model.
- Gaps in the spec go back to the coordinator. A worker does not invent the product behavior.
- Keep a failing test failing until the product behavior is real. Proof that depends on a weakened test does not count.
- A task stays `doing` only while that worker's session is live.

## Templates

Read a template when you are about to write that file.

- [templates/QUEUE.md](templates/QUEUE.md) — queue file and the blank task.
- [templates/proof.md](templates/proof.md) — proof block the worker attaches.
- [templates/AGENTS.md](templates/AGENTS.md) — section to paste into the project repo's `AGENTS.md`.
