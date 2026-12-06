---
name: brief
description: >-
  Use when the user types /brief or asks to catch up, get a recap, or see where
  a project stands: summarizes the latest findings, results, decisions, and next
  steps for the work in progress.
---
# Brief: catch the user up

Goal: a short, skimmable catch-up on where the work stands, so the user doesn't have to re-read the chat.

## Scope
- If the user names a project or time window ("/brief since Friday", "/brief this repo"), use that.
- Otherwise cover the main active workstream(s) since the user's last brief, or since recent activity if there was none.

## Gather (before writing)
1. Recall what you already know for the workstream (decisions, goals, rules), including notes the client keeps.
2. Check your task list (open and recently closed) for results, links, and what is waiting.
3. Search recent session history for anything decided or delivered that isn't in those notes or the task list yet.
4. If the work lives in a repo or tracker, check its live state (open or merged PRs, queue status) rather than assuming it.
5. If another session or agent owns part of the work, and you can read its record, skim that for results relevant here.

## Write
One message, in this order, using only what you verified:
- **Decisions**: what's settled, each in one line, newest or most important first.
- **Results**: deliverables with links (pages, PRs, files), and their state (merged, waiting on review, draft).
- **Waiting on the user**: decisions, approvals, merges, or info only they can give.
- **Next up**: the next one to three steps you'd take.

Rules:
- Lead with what changed since the last brief when there was one.
- Keep it skimmable: one line per item, no history recap or narration of how you found things.
- Link every result to its real URL; never invent status, numbers, or links.
- Drop empty sections. If nothing changed, say so in one line and give the next step.
- Close by offering to start the top next step, without starting it.
