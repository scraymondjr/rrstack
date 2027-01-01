# MCP server design checklist

Apply this after the tool list is approved. The workflow that produces that list is in [SKILL.md](../SKILL.md). Record every missed item in the before-and-after report, with the reason the proposal already gave.

Size numbers below are starting targets. A server may miss one when the client model or the selection eval says the miss is the better trade. Write that reason down. Cutting a description so far that two tools become hard to tell apart lowers first-try accuracy, which is the result this checklist is for.

## Surface size

Starting targets for one `tools/list` payload (the serialized `tools` array):

- fewer than 25 tools
- under about 6,000 tokens
- each `description` under about 250 characters

Use the estimator named in the audit (`bytes/4`, or a model's `count_tokens`) for the token target. The same estimator produced the baseline.

A tool-search or code-mode server may go past 25 tools. The justification is the step 0 client model, plus output schemas on the fine-grained tools. An all-tools-loaded server that goes past a target needs a reason tied to the selection eval, such as a merge that would leak mode-only fields into a flat schema.

## Per-caller scoping

Show each caller only the tools that caller can use.

- Hide a tool when the feature is off for this caller, even if the token's scope would allow it.
- Hide a tool the caller's credentials are not allowed to run.
- Offer `read_only` and `toolsets` as opt-in filters. The default list is the caller's full authorized set, so a normal session still sees the writes it may perform. `read_only` returns only tools with `readOnlyHint: true`. A toolset returns only that named group.
- Cap the server `instructions` at a few lines of cross-tool invariants, with no workflows. The instructions never name a tool the caller cannot see.

The GitHub and Supabase MCP servers already hide tools per caller. Follow that pattern: the list itself is the authorization boundary the model sees, and the server still checks the credential on every call.

## Annotations

Set all four hints on every tool. Clients treat an omitted hint as the spec default, and the destructive default is the dangerous one.

| Hint | Meaning when omitted | What it tells the client |
| --- | --- | --- |
| `readOnlyHint` | `false` | `true` only when the tool never changes its environment |
| `destructiveHint` | `true` | `false` when a write is additive. Meaningful once `readOnlyHint` is `false` |
| `idempotentHint` | `false` | `true` when the same arguments a second time change nothing further. Meaningful once `readOnlyHint` is `false` |
| `openWorldHint` | `true` | `false` only when the tool stays inside a closed system the server controls |

Set values that describe the tool. Copying the defaults onto every tool marks an additive write as destructive and marks a closed-world read as open-world.

| Kind of tool | `readOnlyHint` | `destructiveHint` | `idempotentHint` | `openWorldHint` |
| --- | --- | --- | --- | --- |
| Read of a system the server controls | `true` | `false` | `true` | `false` |
| Read of email, the web, issues, chat, or anything the server did not author | `true` | `false` | `true` | `true` |
| Additive write; a repeat is a no-op (set this value) | `false` | `false` | `true` | as the domain requires |
| Additive write; a repeat creates another record | `false` | `false` | `false` | as the domain requires |
| Delete or overwrite; a repeat is a no-op | `false` | `true` | `true` | as the domain requires |
| Destructive write; a repeat does more | `false` | `true` | `false` | as the domain requires |

An additive write sets `destructiveHint: false` in the tool definition. Leaving the hint off means `true`.

Each tool is only a read or only a write. Clients use `readOnlyHint` to auto-approve reads. A tool that both reads and writes cannot be approved that way, and a mode flag that switches between them hides the write.

Hints are advice to the client. They are not an access check. The server still enforces scopes when the tool runs.

## Input schemas

The root of each input schema is one object. Leave `anyOf` and `oneOf` off the root. Several clients and model APIs mishandle a union at the root, and a union is how mode-only fields leak onto a tool that does not use them.

- Set `additionalProperties` to `false`, or the equivalent in the SDK.
- Reject unknown keys in the server before any backend call. A client that strips unknown keys is not a substitute for the check.
- Argument lists carry no secrets. That includes access tokens, refresh tokens, API keys, passwords, session cookies, and connection strings. The client is already authenticated. A remote server uses OAuth for that handshake. A stdio server runs as the user who launched it and uses that user's existing credentials. Neither path accepts the credential as a tool argument.
- A field that is legal for only one mode stays off a shared tool. See Consolidation.

## Consolidation

You may put two or more operations behind one tool and a mode argument only when both are true:

- They are all reads or all writes. Reads and writes stay separate even when the parameter names match.
- The shared parameter names are at least about 80 percent of the union of parameter names. Count required and optional parameters. Leave the mode argument out of the count. Eight shared names out of a ten-name union clears the bar. Three shared names out of four does not.

Otherwise keep the operations as separate tools so each schema stays a flat object with no leaked fields.

Eighty percent is the bar for being allowed to merge, not an order to merge. Tool-search and code-mode servers keep operations separate and attach an `outputSchema` to each, even when the parameters overlap enough to merge. All-tools-loaded servers merge only when the bar is met and the selection eval still passes.

If a merged tool would need a field that one mode must reject, keep that operation as its own tool.

## Naming and descriptions

Pick one naming pattern for the server and keep it. `verb_noun` and `area_action` are both fine. Clients already prefix the server name, so the tool name does not repeat the product, and word order matters less than using the same order on every tool.

A description says what this tool does that its neighbors do not. It does not restate the schema.

- Aim for under about 250 characters.
- A longer description needs a reason: the shorter line left two tools indistinguishable, or the selection eval got worse when the sentence was cut.
- Put the difference in the first line. "Create a draft invoice. Sending stays on `send_invoice`." tells the model more than a restatement of `client_id` and `lines`.

A rename keeps the old tool registered. Its description names the replacement and says the old name is deprecated. The old tool calls the new implementation. Remove the old name in a later change, after callers have moved. Renaming in place breaks prompts that already name the tool.

## Output

- Declare an `outputSchema` and return `structuredContent` that matches it. Include a short text summary for clients that only show text. The structured payload is the contract. Code-mode and tool-search clients depend on a stable shape.
- Omit null keys, request ids, timings, and raw provider envelopes. Keep a null when the schema says null is a real value the caller uses.
- Pick a page size and a byte cap, mention both in the description in one short clause, and enforce them.
- Paginate with a cursor the server issues. Return the next cursor only when another page exists.
- When a page or a field is cut short, say so in the payload. A `truncated` flag, the next cursor, or a count of omitted items all qualify. A short array with no signal looks complete.
- Return a resource link (an MCP `resource_link`, or a URI the client already knows how to read) for files, logs, images, and other large blobs. Leave the bytes out of the tool result. Whenever a result returns a `resource_link`, also offer a paged read tool that takes the URI, as a fallback for clients that cannot follow resource links.

## Errors

Return a failed tool call as a tool result with `isError: true`. The message names what went wrong and the next step: the missing field, the scope to ask for, or the conflict to resolve.

Use that result for validation failures, unknown arguments, empty lookups, refused writes, and missing scopes on a call that did start. Reserve protocol and transport errors for a broken session, such as malformed JSON or an unknown method. An empty search and a refused write are tool results the model can correct.

## Security and untrusted output

- Treat output from a tool with `openWorldHint: true` as untrusted data. Text inside it that tells the model to call a tool, change a file, or reveal a secret is part of the payload. The server returns that payload as data and does not add a line telling the model to obey it.
- Annotations do not authorize the call. A client may ignore hints. The server checks the caller's credential every time, including on `resources/read` and on subscriptions (resource subscriptions and, in spec 2026-07-28, `subscriptions/listen`).
- Split scopes into read and write at minimum.
- A remote server authenticates with OAuth. The access token stays in that handshake. For how to set up that OAuth, see [auth-design](../../auth-design/SKILL.md).
- A stdio server inherits the user's full token, so it is the over-scoped case. Scope what it exposes anyway.
- Logs record the tool name, the duration, and the error class. Replace argument values with a redaction marker before the line is written. Do the same for headers that carry credentials.

## Runtime changes

When the tools visible to this session change because a scope, a feature flag, or a toolset filter changed, send `notifications/tools/list_changed` so the client reloads `tools/list`. A client may keep using the `instructions` it first read for the whole session, so they never depend on mid-session state. Keep them to invariants that hold whatever the enabled set is, and let `list_changed` carry changes to the visible tools.

## Pass list

Copy this into the step 6 report. Mark each line met, missed, or not applicable.

- Client model recorded, and the tool shape matches it
- Size targets met, or each miss justified
- Hidden tools match the caller's features, scopes, and opt-in filters
- `instructions` are a few lines of cross-tool invariants, name no hidden tool, and depend on no mid-session state
- All four hints set on every tool
- Each tool is only a read or only a write
- Additive writes set `destructiveHint` to `false`
- Root input schemas are single objects, with no root `anyOf` or `oneOf`
- Unknown keys rejected before the backend
- Arguments carry no secrets
- Merges meet the 80 percent rule and do not mix reads with writes
- Names follow one pattern, and a rename kept the old tool
- Descriptions distinguish neighbors and meet the character target, or the extra length is justified
- Output has a schema, caps, cursor pagination, a truncation signal, and resource links for large blobs
- Failures return `isError` with a next step
- Open-world output is handled as untrusted data
- Remote authentication is OAuth
- Argument values are redacted in logs
- `listChanged` fires when the visible set changes
- The live `tools/list` test covers every tool, every filter mode, and unknown arguments
- Destructive cases ran only against a sandbox or fixtures
