---
type: pattern
title: Agent tool feedback
status: active
tags:
  - mcp
  - tools
  - feedback
related:
  - "[[principles/empirical-behavioral-proxies]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
related_skills:
  - mcp-server-design
---

# Agent tool feedback

Provide a lightweight, structured feedback tool alongside the tools and MCP servers LLMs use, such as `report_tool_issue` or `submit_feedback`. Agents can then report friction, confusing schemas, missing parameters, broken responses, or workarounds at the moment they hit them, instead of silently retrying or burying the failure in a transcript.

Keep the tool fire-and-forget, low-friction, and non-blocking so calling it does not derail the agent's main task. Strip secrets and PII before logging.

The procedure for designing the surrounding tool surface lives in [mcp-server-design](../../core/skills/mcp-server-design/SKILL.md).

Related: [[principles/empirical-behavioral-proxies]], [[patterns/verification-ladder-and-banned-patterns]].

Related skills: `mcp-server-design`.

---

## Timeline

- **2026-12-20:** Seeded as the in-the-moment feedback channel for agent tool friction.
