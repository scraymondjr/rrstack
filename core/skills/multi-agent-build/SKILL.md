---
name: multi-agent-build
description: >
  Use when several agents build one repo: a lead owns the product model
  and the queue, writes specs, and builds work that fits one session.
  Larger work goes to workers on a cheaper model, one task each, and the
  lead's checks or a fresh reviewer accept each result. Larger projects can split the lead into a coordinator and an
  orchestrator. Also use when deciding whether a build needs more than
  one agent, writing the queue, briefing a worker, reviewing a worker
  result, or resuming a task stopped by a usage limit.
---

# Multi-agent build

A lead and its workers share one repo. The product model is what the product is. The queue is the work still to do. A pull request is how a task leaves a worker.

This skill is the handoff contract. It does not name a repo, a queue path, or which assistant, bot, or coding session fills a role. Those choices belong in the project repo's `AGENTS.md`. Copy [templates/AGENTS.md](templates/AGENTS.md) into that file and fill it in.

The coordinator keeps the model with the [product-model](../product-model/SKILL.md) skill: technical files for data, interface, and workflow (and policy when an agent can act), functional files for use cases, specs, and flows, and milestones. The coordinator also owns the discovery notes in `product/discovery/` and follows the [product-discovery](../product-discovery/SKILL.md) skill. Discovery does not edit code. It changes the model through the coordinator. Workers do not edit the model or the queue. They list what they added in the proof, and the lead writes it down.

## Build it or hand it out

Decide this first, for the ready work as a whole. Every added agent costs tokens, time, and a handoff. In this skill's own evals, one agent built specs of one to three use cases at the same quality for a quarter of the cost of a lead with workers.

**The work fits in one session: the lead builds it.** This is the default. No tasks, workers, or briefs. Follow [Direct build](references/lead.md#direct-build).

**It does not fit: the lead hands it out.** Either it is larger than one context can hold, or it has to survive a usage limit or continue while the owner is away. The lead queues tasks for workers, and the rest of this skill applies. Tasks that could run at the same time, or a cheaper worker model, are ways to save once that is true. Neither is a reason on its own.

If a direct build turns out not to fit, push the branch, queue what is left, and hand it out from there.

## Roles

**Lead.** The default. One session that talks to the human owner and does both the coordinator's and the orchestrator's work below. It builds work that fits in one session itself and hands out the rest. It leaves a dispatched task to its worker. Wherever this skill names the coordinator or the orchestrator, that is the lead, and `blocked: coordinator` and `blocked: orchestrator` both wait on the lead. The queue, the [spec-ready](references/lead.md#spec-ready) checklist, and the review still apply.

**Reviewer.** The lead runs the task's checks itself. A fresh agent reviews the pull request only when [Review](references/review.md) says the checks are not enough, because the lead wrote the spec and may review against what it meant instead of what it wrote. Give the reviewer only the task, the spec, the proof, and the pull request, not the lead's conversation. It follows [Review](references/review.md) and reports accept or send back with the gaps. The lead records the result. The reviewer is never the agent who wrote the code.

### When to split the lead

Use a separate coordinator and orchestrator when at least one of these is true:

- Tracking workers crowds out product discussion with the owner.
- Several repos or queues run at once.
- Work continues for hours without the owner.

Otherwise keep one lead. Record the choice in `AGENTS.md`.

**Coordinator.** The assistant that talks to the human owner. It owns the product model and the discovery notes, decides what is next, and writes specs. It does not implement tasks.

**Orchestrator.** An assistant bot or a lead Claude Code session. It splits a ready spec into small tasks in the queue, dispatches one task to one worker, reviews the result against the spec, and does any [direct build](references/lead.md#direct-build). It is the only writer of the queue. The coordinator decides what the model should say about future work, and the orchestrator updates it to match what was built. When it is separate from the coordinator, it is the second reader of the spec and can review results itself.

**Worker.** A coding session on any client or model. Sessions stop when a usage limit hits, so every task must be resumable. A worker builds one task, attaches proof, opens a pull request, and stops.

### Models

The lead and the reviewer run on the strongest model the project has. Workers run on the cheaper model `AGENTS.md` names, which can be an open-weights model in another client. Assume a worker has not loaded this skill and has no slash commands. The [brief](templates/brief.md) carries everything it needs.

When the same task has been sent back twice, dispatch it on the escalation model `AGENTS.md` names.

## Read for your role

Read only the files for the work in front of you.

| You are about to | Read |
| --- | --- |
| Build work that fits in one session | [Direct build](references/lead.md#direct-build) |
| Write a spec, queue tasks, dispatch a worker, or close a milestone | [references/lead.md](references/lead.md) and [references/queue.md](references/queue.md) |
| Build a task, attach proof, or stop early | Your brief. [references/worker.md](references/worker.md) has the same rules with the reasons |
| Review a pull request | [references/review.md](references/review.md) |
| Record a review round, or answer a finding before the merge | [references/review-record.md](references/review-record.md) |
| Write one of the project files | The template, listed under [Templates](#templates) |

## Who merges

The human owner merges. A project repo may name a different merger in its `AGENTS.md`. Until that file says otherwise, the owner is the only one who merges.

A worker leaves its own pull request unmerged. The orchestrator does too, unless `AGENTS.md` names the orchestrator as the merger. When the merger is anyone but the owner, a fresh reviewer must accept every direct build first. Acceptance records that the work meets the spec. A new commit after that note needs another review, because the note covers the head it names. The orchestrator's own model-only commit does not.

## Rules

- The queue and the product model are the record. Write decisions there before acting on them.
- One task, one branch, one pull request.
- IDs stay stable. Dates are absolute.
- Keep secrets, tokens, and private data out of the queue, the proof, and the model.
- Gaps in the spec go back to the coordinator. A worker does not invent the product behavior.
- A check the worker wrote or changed is not independent evidence.
- Every review finding, minor included, gets an [answer](references/review-record.md) before the merge.
- Keep a failing test failing until the product behavior is real. Proof that depends on a weakened test does not count.
- A task stays `doing` only while that worker's session is live.

## Templates

Read a template when you are about to write that file.

- [templates/QUEUE.md](templates/QUEUE.md) — queue file and the blank task.
- [templates/brief.md](templates/brief.md) — brief the orchestrator sends a worker.
- [templates/proof.md](templates/proof.md) — proof block the worker attaches.
- [templates/AGENTS.md](templates/AGENTS.md) — section to paste into the project repo's `AGENTS.md`.
