<!--
Paste this section into this repo's AGENTS.md and delete this comment.
Fill every blank. The multi-agent-build skill is the contract.
This section only records this repo's choices.
-->

## Multi-agent build

| Choice | This repo |
| --- | --- |
| Queue file | `QUEUE.md` |
| Lead | <!-- the session that talks to the owner, writes specs, and runs the queue. To split it, replace this row with a Coordinator row and an Orchestrator row. --> |
| Reviewer | <!-- a fresh agent per pull request. If the lead is split, write "orchestrator". --> |
| Workers | <!-- Claude Code, Codex, or both --> |
| Who merges | Human owner |
| Branch | `<worker>/T-<n>-<slug>` off the default branch |

The lead owns the product model and the discovery notes in `product/discovery/`, and writes specs. A milestone is not done while the latest flow-walk audit has an open drift finding. The lead splits a ready spec into tasks in the queue file and dispatches one task to one worker. A reviewer that did not write the code checks the result against the spec, and the lead records the outcome and updates the model. A worker starts with `/next-uc`, builds that one task, attaches the proof block, runs `/update-model`, opens a pull request, and stops.

A worker that stops mid-task, including when a Claude Code usage limit hits, commits and pushes the work in progress to its branch, records the state and the next step on the queue entry, sets the task to `released`, and stops. The next worker resumes that branch.

The human owner merges. To name a different merger, replace the "Who merges" row. A worker still does not merge its own pull request.
