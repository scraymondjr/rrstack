<!--
Paste this section into this repo's AGENTS.md and delete this comment.
Fill every blank. The multi-agent-build skill is the contract.
This section only records this repo's choices.
-->

## Multi-agent build

| Choice | This repo |
| --- | --- |
| Queue file | `QUEUE.md` |
| Lead | <!-- the session that talks to the owner, writes specs, builds work that fits one session, and runs the queue. To split it, replace this row with a Coordinator row and an Orchestrator row. --> |
| Reviewer | <!-- a fresh agent on the lead's model, used when the checks are not enough. If the lead is split, write "orchestrator for worker results, a fresh agent for direct builds". --> |
| Workers | <!-- client and model for workers: the cheapest that can follow a brief, e.g. an open-weights model. Give the command that starts one. --> |
| Escalation | <!-- stronger client and model for a task sent back twice --> |
| Who merges | Human owner |
| Branch | `<worker>/T-<n>-<slug>` off the default branch, or `<lead>/UC-<n>-<slug>` for a direct build with no task |

The lead owns the product model, the discovery notes in `product/discovery/`, and the queue file, and is the only writer of all three. A milestone is not done while the latest flow-walk audit has an open drift finding.

When the ready work fits in one session, the lead builds it directly, with no tasks or workers: a branch, tests, the model update, and a pull request with the proof block. Workers are only for work that does not fit in one session, or that has to survive a usage limit or continue while the owner is away. For that work, the lead splits a ready spec into tasks in the queue file and sends one task to one worker as a brief. Tasks that touch different files run at the same time, each in its own worktree.

A worker builds that one task, runs its checks, opens a pull request with the proof block, and stops. It does not edit the queue or `product/`. The lead reruns the checks, brings in a fresh reviewer when the checks are not enough, records the outcome, and updates the model.

A worker that stops mid-task, including when a usage limit hits, commits and pushes the work in progress with `State:` and `Next step:` lines in the commit message. The lead sets the task to `released`, and the next worker resumes that branch.

The human owner merges. To name a different merger, replace the "Who merges" row. Any other merger means every direct build gets a fresh review first. A worker still does not merge its own pull request.
