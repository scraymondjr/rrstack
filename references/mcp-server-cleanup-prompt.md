---
title: MCP Server Cleanup Prompt
url: https://x.com/jacobkieser/status/2133620477575020601
author: Jacob Kieser (@jacobkieser)
saved: 2026-12-17
tags: mcp, tool-design, context-engineering
related_skills:
---

# MCP Server Cleanup Prompt

Jacob Kieser (@jacobkieser) on X. This note cites the reply that holds the prompt. It continues the [parent post](https://x.com/jacobkieser/status/2133619483843432788). Saved 2026-12-17.

## Summary

- Before changing a server, record the live tool list: how many tools, how large the payload is, one consistent token estimate, how long each description is, which annotations are set, and which schemas are loose or overlapping. If call logs exist, rank tools by use, errors, and retries.
- Keep the default tool set small. Leave reads, writes, and search as separate tools. Combine two tools only when they are one operation and share most of their parameters.
- Expose only the tools a given caller can use. Offer an opt-in read-only switch and named toolsets, and generate the server instructions from the tools that are actually enabled.
- Annotate every tool so a client can auto-approve a read. An additive write sets `destructiveHint` to false, since an omitted hint means true, and sets `idempotentHint` as well.
- Use one flat, strict schema per tool. Reject unknown keys before any backend call, and keep secrets out of tool arguments.
- Write a short description that says how this tool differs from the ones beside it, and keep each response small.
- Show the audit and the proposed tool list before writing code. Cover every tool on the live list with a generated test, and report the size before and after.

## Review notes (Claude Opus)

A review on 2026-12-17 kept the measure-first shape and corrected the points below. Apply these with the note.

- `destructiveHint` defaults to `true` in the MCP spec, along with `readOnlyHint: false`, `idempotentHint: false`, and `openWorldHint: true`. An additive write needs an explicit `destructiveHint: false`. Set `idempotentHint` on that tool as well.
- Collapsing tools behind a mode flag conflicts with a flat schema unless those tools share most of their parameters. Collapsing also depends on the clients you serve. Tool search and code mode make the size of `tools/list` matter less, and a fine-grained tool with its own output schema can be the better fit there.
- The 25-tool, 6k-token, and 250-character figures are soft starting targets. Pair any size check with a small tool-selection eval: a handful of tasks, each with the tool and arguments you expect, run before the change and after it.
- Run destructive end-to-end tests in a sandbox only. Account for output schemas, pagination, and truncation. Return failures as `isError` results with an actionable message. Treat output from an `openWorldHint` tool as untrusted. Use OAuth for a remote server. Keep a deprecation path when a rename would break existing prompts.

## How we use it

Source material for a future `mcp-server-design` skill. That skill should apply the corrections in the review notes.
