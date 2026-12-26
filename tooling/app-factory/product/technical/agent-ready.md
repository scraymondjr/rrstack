# Agent-ready conformance

Pillar 1 of App Factory (2026-12-06, v2): **every Factory app MUST be operable by any agent, safely, through open standards and current best practice.** This file is the checklist. The runtime generates every item from the AppModel, and the conformance runner (workflow `conformance-run`) checks every item on every ModelVersion. Evidence for each label is in `product/research.md` section 8. The checklist content is **proposed**; the requirement itself is stated by Stephen (decision D4).

## How to read it

- **Label.** `standard` = published by a standards body or maintained as a stable spec by a standards organization (RFCs, OpenAPI, JSON Schema). `de-facto` = broadly implemented, foundation- or vendor-governed, stable release (MCP, A2A, Standard Webhooks). `emerging` = draft, beta, community proposal, or little evidence of use.
- **Tier.** `Core` items block publishing and public sharing when they fail. `Emerging` items are always generated and always evaluated, but a failure only warns and is tracked, because the spec may still move. An item is promoted to Core when its promotion condition is met (decision D21; Q-A1 asks Stephen to confirm the tiering).
- **Spec and eval.** Each item names the use case and spec criterion that evaluates it. All are `EV-ARnn` criteria in the spec of the owning use case, runnable by the conformance runner (UC-29).
- **Honest note.** A passing checklist proves an agent *can* operate the app through standards. It does not prove any given agent will, and some items (llms.txt, AI Catalog) have little evidence that agents read them today.

## Checklist

### AR-01 Remote MCP server

- **Id:** ar-mcp-server
- **Requirement:** every App exposes a remote MCP endpoint (Streamable HTTP) for the current MCP specification revision, including `server/discover`, cache metadata (`ttlMs`, `cacheScope`) on list and read results, tool names stable across versions, and read-only or destructive hints on every tool.
- **Label:** de-facto. **Tier:** Core. **Evaluated by:** UC-05 EV-AR01.

### AR-02 OAuth authorization for agents

- **Id:** ar-oauth-discovery
- **Requirement:** protected resource metadata (RFC 9728) served by `WWW-Authenticate` challenge and a well-known URI; authorization server metadata (RFC 8414); authorization code with PKCE S256; token audience bound to the App (RFC 8707); the server never forwards a client token to another API; the consent screen names the client, App and scopes.
- **Label:** standard (OAuth 2.1 itself as a final RFC is unverified). **Tier:** Core. **Evaluated by:** UC-05 EV-AR02.

### AR-03 Client identity by metadata document

- **Id:** ar-cimd
- **Requirement:** accept clients that identify with a Client ID Metadata Document URL; show the verified domain on consent; allow dynamic client registration only as a flagged fallback while it remains permitted.
- **Label:** emerging. **Tier:** Emerging. **Promote to Core when:** the CIMD draft is published as an RFC or both Claude and ChatGPT use it for custom connectors (Q-A2). **Evaluated by:** UC-05 EV-AR03.

### AR-04 OpenAPI description

- **Id:** ar-openapi
- **Requirement:** a REST API at parity with the screens, described by a valid OpenAPI 3.1 or 3.2 document at a stable URL, with an `operationId` on every operation, schemas for every body, problem responses, security schemes, and `webhooks` for events. The document is checked against live behavior by contract tests.
- **Label:** standard. **Tier:** Core. **Evaluated by:** UC-05 EV-AR04.

### AR-05 A2A agent card

- **Id:** ar-a2a-card
- **Requirement:** an Agent Card for the current A2A major version at `/.well-known/agent-card.json` on the App's origin, with the required fields, `supportedInterfaces` pointing at a live A2A endpoint, `securitySchemes` that match the real OAuth setup, skills limited to what the owner has approved, a JWS signature over the canonical card, and an authenticated extended card for verified counterparties. The card never states limits, mandates or private data.
- **Label:** de-facto. **Tier:** Core. **Evaluated by:** UC-30 EV-AR05.

### AR-06 Agent-readable docs

- **Id:** ar-llms-txt
- **Requirement:** `/llms.txt` that indexes a generated Markdown docs page for every entity, tool, workflow and policy summary, plus the OpenAPI and MCP URLs; each docs page is also served as Markdown; content comes from the model and never includes private records.
- **Label:** emerging (cheap to generate; reading by AI crawlers is low). **Tier:** Emerging. **Promote to Core when:** a major agent or crawler vendor documents that it reads the file. **Evaluated by:** UC-30 EV-AR06.

### AR-07 Machine-readable schemas

- **Id:** ar-schemas
- **Requirement:** JSON Schema 2020-12 for every entity, event and tool input and output, published in the OpenAPI document and at `/schemas/`, identical to the schemas the MCP tools declare.
- **Label:** standard. **Tier:** Core. **Evaluated by:** UC-30 EV-AR07.

### AR-08 Stable identifiers

- **Id:** ar-stable-ids
- **Requirement:** every record, status, tool and event type has an opaque identifier that is immutable and never reused; renames change labels, not ids; deleted ids return a clear "gone" problem.
- **Label:** de-facto practice. **Tier:** Core. **Evaluated by:** UC-31 EV-AR08.

### AR-09 Idempotency keys

- **Id:** ar-idempotency
- **Requirement:** every non-idempotent write accepts an `Idempotency-Key`; a retry with the same key and body returns the first result; the same key with a different body returns a conflict problem; the retention window (proposed 24 hours) is documented in the OpenAPI description and the tool description.
- **Label:** emerging standard (IETF draft), de-facto practice. **Tier:** Core (the behavior is safe and widely expected even while the header is a draft). **Evaluated by:** UC-31 EV-AR09.

### AR-10 Signed events and webhooks

- **Id:** ar-events
- **Requirement:** an event stream per App with subscriptions; webhook delivery signed in the Standard Webhooks scheme (`webhook-id`, `webhook-timestamp`, `webhook-signature`, five-minute tolerance, key rotation by multiple signatures), retries with backoff, target URL checks against server-side request forgery, event schemas published in OpenAPI `webhooks`. An MCP Events profile is generated where the extension is supported.
- **Label:** de-facto (MCP Events: emerging). **Tier:** Core for webhooks, Emerging for MCP Events. **Evaluated by:** UC-27 EV-AR10.

### AR-11 Rate limits with clear errors

- **Id:** ar-rate-limits
- **Requirement:** per-principal limits; `429` with `Retry-After`; `RateLimit-Policy` and `RateLimit` headers; a problem body naming the violated policy; limits documented in OpenAPI and in `app_describe`.
- **Label:** `429` and `Retry-After`: standard; RateLimit headers: emerging. **Tier:** Core for `429` and `Retry-After`, Emerging for the headers. **Evaluated by:** UC-31 EV-AR11.

### AR-12 Problem-details errors

- **Id:** ar-problem-details
- **Requirement:** every error is RFC 9457 `application/problem+json` with a stable machine-readable `type`, a human `detail`, and, where an agent can fix it, a `fix` hint; MCP tool errors carry the same type and detail.
- **Label:** standard. **Tier:** Core. **Evaluated by:** UC-31 EV-AR12.

### AR-13 Scoped, short-lived agent tokens

- **Id:** ar-scoped-tokens
- **Requirement:** access tokens are short-lived (proposed 1 hour) with refresh; scopes map one-to-one onto AgentGrant tools and entities; incremental scope requests by `WWW-Authenticate` challenge; revocation takes effect on the next call; no long-lived static keys for agents (a human-created API key may exist for scripts, with the same scopes).
- **Label:** standard. **Tier:** Core. **Evaluated by:** UC-31 EV-AR13.

### AR-14 Agent identification

- **Id:** ar-agent-identification
- **Requirement:** every call records which agent made it (OAuth client or client metadata URL, user agent, and a verified signature where present); public endpoints accept and verify HTTP Message Signature based agent identity (Web Bot Auth) as a signal, never as authorization; outbound calls from the App's own agent are signed and carry a disclosure.
- **Label:** emerging. **Tier:** Emerging. **Promote to Core when:** Web Bot Auth is published as an RFC or the largest agent vendors all sign (Q-A2). **Evaluated by:** UC-31 EV-AR14.

### AR-15 Robots and AI usage policy

- **Id:** ar-robots-policy
- **Requirement:** `robots.txt` (RFC 9309) on the App's origin that allows documented agent paths and disallows private paths; a `Content-Signal` line (Cloudflare) and a `Content-Usage` line (IETF AIPREF draft) stating the owner's AI usage preferences; the same policy written in the docs. App data stays behind authentication whatever the file says.
- **Label:** robots.txt standard; Content-Signal de-facto; Content-Usage emerging. **Tier:** Core for robots.txt, Emerging for the usage lines. **Evaluated by:** UC-30 EV-AR15.

### AR-16 AI Catalog index

- **Id:** ar-ai-catalog
- **Requirement:** `/.well-known/ai-catalog.json` listing the App's MCP server, A2A card, OpenAPI and docs endpoints; MCP Server Card published when that extension is stable.
- **Label:** emerging. **Tier:** Emerging. **Promote to Core when:** the AI Catalog specification is published by a standards body or a major agent platform reads it. **Evaluated by:** UC-30 EV-AR16.

### AR-17 Bounded, paginated results

- **Id:** ar-pagination
- **Requirement:** every list returns at most a documented page size with an opaque cursor; filters and sorts are declared in the schema; a response never returns unbounded data to an agent.
- **Label:** de-facto. **Tier:** Core. **Evaluated by:** UC-31 EV-AR17.

### AR-18 Machine-readable "needs a human"

- **Id:** ar-needs-approval
- **Requirement:** when an action needs approval, the response says so in a structured way: an A2A task in `INPUT_REQUIRED` state, an MCP tool result flagged as pending with the ApprovalRequest id, and a REST `202` with a problem type `approval-required`; the agent can poll or subscribe to the decision and can never decide it.
- **Label:** A2A states de-facto; REST problem type is the Factory's own (not a standard). **Tier:** Core. **Evaluated by:** UC-31 EV-AR18.

## Core items per tier summary

Core (block publish): AR-01, 02, 04, 05, 07, 08, 09, 10 (webhooks), 11 (429 and Retry-After), 12, 13, 15 (robots.txt), 17, 18.
Emerging (generated, evaluated, warn only): AR-03, 06, 10 (MCP Events), 11 (RateLimit headers), 14, 15 (usage lines), 16.

## What conformance does not cover

- Whether a particular agent behaves well. Policy (grants, approvals, mandates) covers that.
- Counterparty-side verification and negotiation. That is pillar 2, in `data.md`, `workflow.md` and `policy.md`.
- Payments and checkout. Those belong to the optional commerce module.
