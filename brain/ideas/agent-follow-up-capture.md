---
type: idea
title: Agent follow-up capture
status: seed
tags:
  - agents
  - feedback
  - backlog
  - mcp
related:
  - "[[patterns/agent-tool-feedback]]"
  - "[[principles/planner-vs-builder-separation]]"
  - "[[principles/empirical-behavioral-proxies]]"
related_skills:
  - multi-agent-build
---

# Agent follow-up capture

**Status: seed.** An idea filed to be tested. Nothing below is settled.

## The notion

Give a working agent one cheap call to report something it noticed but should not handle now: a bug, a refactoring opportunity, a missing test, a stale doc. It files the item and returns to its task. Someone else decides later whether the item matters.

Prompted by [a post from @kgoedecke](https://x.com/kgoedecke/status/2136333012002570669) describing an MCP server where agents report refactoring opportunities and bugs they find mid-task, with the hypothesis that it improves code quality. The post was relayed by the owner; its replies and any results were not read.

[[patterns/agent-tool-feedback]] covers friction with the agent's *tools*. This covers findings about the *work*.

## Candidate angles

- **Scope control.** Without an outlet, an agent either widens its change or drops the finding. Smaller diffs may be a bigger gain than the findings themselves.
- **Capture is easy, triage is the product.** Items need deduplication, a check that they are still true, and a decision. Without that, this is a second backlog nobody reads.
- **MCP is one transport.** A command that appends to a file or opens an issue may do the same job. MCP earns its place when agents run in several clients, repos, or machines.
- **Evidence at the source.** The reporting agent has the context. Ask for the file, the commit, what was seen, and why it was left alone.

## Where it may break

- Agents over-report when reporting is free, so volume hides the few items that matter.
- An agent files a problem it caused or was asked to fix, and calls its task done.
- Items go stale as the code moves.
- Reports can carry secrets or private details into a shared or public tracker.

## Cheapest test

Before building a server, tell agents in one active repo to append findings to a plain file for a week, then triage them all.

- **Worth building if** at least half are accepted as real and worth doing, and triage takes under 10 minutes a day.
- **Drop it if** most are noise, or the file goes unread.

These thresholds are starting guesses.

## Open questions

- Who triages: the person, a lead agent, or a scheduled agent that verifies each item first?
- Do accepted items go to the project's queue, its milestone backlog, or an issue tracker?
- Can the [ADE](../../tooling/ade/CHARTER.md) activity log hold these as entries, so no separate store is needed?

---

## Timeline

- **2026-12-25:** Seeded from a post about an MCP server for agent-reported bugs and refactoring opportunities.
