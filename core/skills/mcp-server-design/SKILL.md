---
name: mcp-server-design
description: >
  Use when building a new MCP server, or when auditing or slimming an
  existing server's tool surface. Walks the client model, a tools/list
  audit, a small selection eval, a stop for approval, and the design
  checklist for schemas, annotations, scoping, output, and errors.
---

# MCP server design

Use this when you build an MCP server or when you change the tools an existing server exposes. It applies in any client that can read a skill, including Claude Code, Codex, Cursor, Gemini CLI, and Grok bots. The steps do not depend on one vendor's tool loader.

The aim is that a model picks the right tool, with the right arguments, on the first call. A shorter tool list helps clients that load every tool into the prompt. It can hurt clients that search tools or call them from code. Step 0 picks the clients. That pick decides whether to merge tools or keep them fine-grained.

Aim for agent delight too: tools that are straightforward, predictable, and accessible, covering all the jobs the server's tools are meant to do in its domain, so it never has to fight the tool surface or use awkward workarounds. This is the agent side of delight in the rrstack repo, [product UX pillars](https://github.com/scraymondjr/rrstack/blob/main/brain/principles/product-ux-pillars.md).

Client config examples live in `core/mcp/`. This skill is about the server.

## Step 0 — Client model

Name the clients this server must work with, and how each one loads tools.

| Client model | What the model sees | Tool shape |
| --- | --- | --- |
| All tools loaded | Every tool definition is in the prompt on each turn | A short list. Merge tools only when the checklist allows it |
| Tool search | The client searches a catalog and loads a tool when the model asks | Fine-grained tools, each with an `outputSchema` |
| Code mode | The model writes code that calls tools and reads schemas on demand | Fine-grained tools, each with a strict `outputSchema` |

Write down which row you are designing for.

For each target client, also record whether it supports:

- resources the model can read by itself
- server `instructions`
- Skills over MCP (SEP-2640)
- Events (SEP-3415)

Nothing outside Tools is load-bearing unless every target client supports it. Every required capability must work in a tools-only client.

- When every target client searches tools or calls them from code, keep one tool per operation and give each an output schema. The size of `tools/list` matters less, because the model does not read every definition on every turn.
- When any target client loads the full list into the prompt, design the shorter surface. A long list crowds out the task. Still attach output schemas so a code-mode client can use the same server.
- When you do not know the clients, ask before you merge or split tools.

Carry this choice into the proposal in step 3. Changing the client model later means a new proposal.

## Step 1 — Audit

Measure the server you have before you change it. For a server that does not exist yet, skip the dump and write the workflow map at the end of this step.

Call `tools/list` and record the following from the serialized `tools` array. Step 6 measures that same JSON.

- Tool count.
- JSON size, in UTF-8 bytes.
- Token count. Name the estimator and use it again after the change. `bytes/4` is enough when you have no tokenizer. A model's `count_tokens` endpoint is enough when you do. Use one estimator for the whole before-and-after pair.
- Average description length and maximum description length, in characters, counted on the `description` string alone. Name the tool that holds the maximum.
- Annotation coverage: how many tools set all four of `readOnlyHint`, `destructiveHint`, `idempotentHint`, and `openWorldHint`. List the tools that omit any hint.
- Schema problems: tools whose input schema uses `anyOf` or `oneOf` at the root, and tools that expose a leaked field (a property that applies only to some modes). List the tool and the field.

When call logs exist, rank tools over the last 30 days by call count, error rate, and retries. If the logs cover a shorter window, record the window you have. If retries are not logged, say so and rank by call count and error rate. Call out tools nobody calls, tools that fail often, and tools the model retries because the first call had the wrong shape.

For a new server, list the workflows the server must support. Tag each one as a *fixed sequence* (the server does it in one tool, which counts as one operation under every client model and as a write if any step writes) or *judgment* (a skill or prompt, shipped outside the server for now). Map each workflow to the smallest set of tools that covers it under the client model from step 0. For an all-tools-loaded client, smallest means merging operations the checklist allows you to merge. For tool search or code mode, smallest means a tool for each operation and no tool that no workflow uses. Every workflow, including a judgment one, is covered by tools. That map is the audit.

## Step 2 — Selection eval

Write about 20 tasks a real caller would ask, in the caller's words. Use fewer only when the server has fewer distinct operations, and say why. Include tasks where two neighboring tools are easy to mix up.

For each task record:

- the task text
- the tool the model should call
- the arguments that make the call right (leave out volatile fields such as timestamps)
- the neighbor tool a model is most likely to pick by mistake

Run each task once against the current server, at the client's default settings, and record the model name. First-try accuracy is the share of tasks whose first tool call used the expected tool and the expected arguments. A retry is a miss. This number is the baseline. The size figures from step 1 do not replace it.

On a new server, give the model the proposed tool list and the tasks, and record first-try accuracy before you write the server.

Keep the tasks beside the server's tests. Step 6 runs this same list.

## Step 3 — Propose the tool tree and stop

Show the person who owns the server:

- the client model from step 0
- the audit from step 1
- the proposed tools: name, one line on what the tool does, whether it reads or writes, and which current tool or workflow it replaces
- any size target the proposal misses, and the reason
- the baseline first-try accuracy from step 2

Then stop. Wait for an explicit yes on this list before you write or edit server code. If they change the list, update the proposal and wait again.

## Step 4 — Apply the checklist

Change the server so it matches the approved list. Apply every section of [references/checklist.md](references/checklist.md). That file is the design rules: size targets, per-caller scoping, annotations, flat schemas, when a mode flag is allowed, names and descriptions, output, errors, untrusted results, and `listChanged`.

A rule you leave unmet goes in the step 6 report with the reason the proposal already recorded.

## Step 5 — Tests

Add an integration test that reads the live `tools/list` when it runs and fails when a listed tool has no case. Read the live list inside the test so a newly added tool fails until it has a case.

Cover:

- Every tool the live list returns, under each filter mode the server exposes.
- `read_only`: the list contains only read-only tools, and the test calls each of them.
- `toolsets`: for each toolset, the list is that set alone, and the test calls each tool in it.
- Scopes: for each scope that changes the visible list, tools outside the scope are absent, and the test calls each tool that remains.
- One unknown argument on every tool. The server rejects it before any backend call.

Assert the backend, fixture, or spy received no call for the unknown-argument case. The test should see a clear rejection, not a dropped session.

Name any filter the approved proposal left out, and skip that filter. A filter the server exposes and the test ignores is a failure.

Run a tool that creates, updates, deletes, sends, or charges only against a sandbox or fixtures. If the only environment on hand is production or shared real data, fail the test and do not make the call.

## Step 6 — Report

Report before and after, with the estimator named in step 1:

- tool count, JSON bytes, and token count
- average and maximum description length
- annotation coverage
- first-try accuracy on the step 2 tasks

Also name any size target the new surface still misses, the reason from the approved proposal, which destructive tools ran, and which sandbox or fixture they used.

## Done

The owner approved the tool list, the checklist items that apply are true in the server, the integration test reads the live tool list, and the report shows size and accuracy side by side. Keep tokens, private hostnames, and employer material out of the audit, the tasks, and the report.
