# Interface

Screens, channels and tools for App Factory (2026-12-06, v2). All **proposed**. One web app, responsive and installable on phones (PWA), serves both the Factory screens and every app's runtime screens. Each App also gets its own agent surface (MCP and REST/OpenAPI) generated from its model. The Factory itself has a builder MCP server so a person can build apps from the AI chat they already use.

## Architecture in one picture

```
                 Door B (no-code)                         Door A (Stephen / technical)
  person ── web/PWA ──┐                               ┌── Claude Code + rrstack skills
  person's AI ── Factory MCP ──► AppModel (JSON) ──── export-code ──► repo with product/ + code
                                 │
                       Shared runtime (interprets the model)
                       records · views · statuses · realtime · policy · audit
                                 │
   PILLAR 1: agent-ready by conformance            PILLAR 2: agent-to-agent
   ANY agent ─► OAuth (PKCE, CIMD) ─► MCP + REST/OpenAPI     outside agent ─► A2A card + endpoint ─┐
   llms.txt · schemas · idempotency · events · rate limits   verify · mandate · negotiate · escalate ├► Agreement + logs
   conformance runner gates publish                          app's own agent ─► counterparty agent ┘
                                                                      └─► (no agent there) email / web form, human sign-off
   optional module: commerce ─► checkout handoff / merchant protocols
```

## Screens: public

### Marketing landing

- **Id:** marketing-landing
- **Shows:** the promise ("make an app by talking to your AI; every app is ready for AI agents to use and shop through"), the four templates, "bring your own AI, free", "export everything, including the code", a waitlist form (email plus what you want to build). Free-alpha notice. No checkout.
- **Actions:** join waitlist; open a template demo (public-read sample app).

### Sign in

- **Id:** sign-in
- **Shows:** email magic link and one social sign-in (provider decided at the stack gate). Also the OAuth consent page that MCP clients send people to: which AI client, which Workspace and Apps, which scopes, spend limit (default 0).
- **Actions:** sign in; approve or deny an AI client connection.

## Screens: Factory

### Workspace home

- **Id:** workspace-home
- **Shows:** my Apps (draft, published), recent activity by people and agents, pending approvals count, AI connection state, usage against caps.
- **Actions:** create an app (from chat, from a template, blank), open an app, switch workspace.

### App preview

- **Id:** app-preview
- **Shows:** a live preview of a draft App on a short link that opens on a phone, with sample data, banner "draft vN".
- **Actions:** try it; publish (goes to share-settings); open the change review.

### Model inspector

- **Id:** model-inspector
- **Shows:** the app in plain words, for a non-technical person: "This app has Gift ideas with these fields; ideas move idea → favorite → claimed → purchased; agents may add ideas but not mark purchased; rules: rejected needs a reason." Generated from the AppModel and its SpecDefs. Version history.
- **Actions:** read; jump to a change; download as Markdown (the product-model tree).

### Change review

- **Id:** change-review
- **Shows:** a proposed ModelChange as a plain-language diff, the data impact ("3 records lose the Size field"), destructive flag, who proposed it (person or agent).
- **Actions:** apply, reject, undo the last applied change.

### Template gallery

- **Id:** template-gallery
- **Shows:** templates with a one-line job, a screenshot-free description, what agents can do in it, and a "try sample" link.
- **Actions:** create app from template.

### Share settings

- **Id:** share-settings
- **Shows:** members and roles, invite links, public-read and public-form links per view with exactly which fields show.
- **Actions:** invite, change role, create or revoke a link, publish or unpublish.

### Agent access

- **Id:** agent-access
- **Shows:** each connected agent Principal, its AgentGrant (tools, apps, fields, spend limit, approval threshold, expiry) and last activity.
- **Actions:** edit grant, pause, revoke, connect a new client (shows the MCP URL and a copyable setup prompt).

### Approvals inbox

- **Id:** approvals-inbox
- **Shows:** pending ApprovalRequests with amount, reason, record, requester, expiry.
- **Actions:** approve, decline (with optional note). Approval is a human-only action on any channel.

### Activity log

- **Id:** activity-log
- **Shows:** RecordEvents and AuditEvents, filterable by person, agent, app, outcome (allowed, refused, pending).
- **Actions:** filter; undo a record change (where reversible).

### AI settings

- **Id:** ai-settings
- **Shows:** AI connections: MCP clients, own key (masked), built-in assistant usage today versus cap.
- **Actions:** add or remove an own key, disconnect a client, choose default.

### Export center

- **Id:** export-center
- **Shows:** export options (model JSON, data JSON/CSV, full, code), past ExportJobs, re-import.
- **Actions:** export; import a model JSON into a new App.

### Usage and plan

- **Id:** usage-and-plan
- **Shows:** each UsageCounter against its cap, what happens at a cap, the (future) paid plan as information only.
- **Actions:** read; join paid-plan waitlist (no checkout in this model).

### Assistant panel

- **Id:** assistant-panel
- **Shows:** the built-in assistant chat beside an app or the builder, the remaining daily turns, and the tools it will use (same tools as MCP).
- **Actions:** ask; accept or reject a proposed change.

### Agent identity

- **Id:** agent-identity
- **Shows:** the app's agent as outsiders will see it: name, who it represents, the disclosure line, the skills it offers (each opt-in), the card preview, the verification keys, and whether it is paused.
- **Actions:** approve or remove a skill, edit disclosure and contact channel, rotate keys, pause or resume the agent. Publishing the card is a human action.

### Mandates

- **Id:** mandates
- **Shows:** each Mandate in plain language: objective, limits, what it may share, whether it can commit, expiry, who it may deal with, and a "this may bind you" summary. Private bounds are shown only to the owner.
- **Actions:** create or edit from a draft (including drafts prepared by the person's own AI), activate, extend, revoke.

### Negotiations

- **Id:** negotiation-inbox
- **Shows:** open and past Negotiations by state, the proposal timeline (each round, which side, within mandate or not), counterparty and its verification evidence, the channel, escalations waiting for the owner.
- **Actions:** answer an escalation (accept, counter, decline, ask for more), take over a thread, close.

### Agreements

- **Id:** agreement-ledger
- **Shows:** Agreements with terms, sign-off, commitments and their state, external confirmations, and the provenance chain; DisputeCases.
- **Actions:** sign off a pending Agreement, mark a Commitment done or late, raise a dispute, export the evidence bundle.

### Counterparties

- **Id:** counterparties
- **Shows:** known counterparties with trust level and the evidence behind it.
- **Actions:** trust, block, or reset to unknown; add a note.

### Conformance report

- **Id:** conformance-report
- **Shows:** the agent-ready checklist for this App and ModelVersion: each item with label (standard, de-facto, emerging), tier, outcome and the evidence, the publish gate result, and a copyable "agent-ready" badge.
- **Actions:** re-run, open the generated discovery files (card, OpenAPI, llms.txt), see why an item failed.

## Screens: runtime (every app)

### App view

- **Id:** app-view
- **Shows:** a ViewDef of an App: list, table, board by status, calendar, gallery. Live updates from other members and agents with who made them.
- **Actions:** create, edit, change status (with reason where required), filter, switch view.

### Record detail

- **Id:** record-detail
- **Shows:** one Record: fields, status history, linked Product and Offers, PurchaseIntents and Orders, comments, who changed what.
- **Actions:** edit, change status, ask an agent ("find offers under $50"), start a checkout handoff, confirm a purchase.

## Channels

### Web and installable app

- **Id:** web-pwa
- **What:** one responsive web app, installable on iOS and Android home screens. Native wrappers are backlog. Works for Factory and runtime screens.

### Mobile share target

- **Id:** share-target
- **What:** share a link from a phone browser or store app into an App (creates a Record with an unfurled Product). Android supports a web share target for installed PWAs; iOS support is limited (**Unverified** for current iOS; open question Q-I1).

### Factory MCP server

- **Id:** factory-mcp
- **What:** one remote MCP server for building and editing apps from the person's own AI client. OAuth 2.1 with PKCE; client identity by Client ID Metadata Document where the client supports it (see `llm-wiki/topics/mcp-remote-auth.md`). Tools: the `factory_*` set below.

### App MCP server

- **Id:** app-mcp
- **What:** a remote MCP endpoint per App (or one endpoint scoped by App id), generated from the AppModel. Same OAuth as the Factory MCP; the AgentGrant decides what the token can do. Tools: the `app_*` set below, the negotiation set, and the `commerce_*` set only when the commerce module is included. Tools carry read-only or destructive hints (checklist AR-01).

### App REST API

- **Id:** app-rest
- **What:** REST with an OpenAPI description generated from the same AppModel, at parity with the screens and the App MCP (policy `surface-parity`). For scripts, automations and any agent that prefers HTTP.

### Built-in assistant

- **Id:** built-in-assistant
- **What:** the Factory's own small assistant, used when a person has no AI client or key. Uses the same tools as MCP and the same grants. Daily capped.

### Checkout handoff links

- **Id:** checkout-handoff-links
- **What:** (Optional commerce module.) outbound links to a seller's product page, a prefilled cart link where the seller supports one, or a protocol `continue_url`. The human completes payment on the seller's site.

### Agentic checkout adapters

- **Id:** agentic-checkout-adapters
- **What:** (Optional commerce module.) a port for merchant protocols: UCP profiles (`/.well-known/ucp`), ACP discovery (`/.well-known/acp.json`), Shopify Shop MCP. v1 uses them only to read offers and get a handoff link; agent-completed checkout is backlog (UC-24). Seller-side publishing is backlog (UC-28).

### Outbound webhooks

- **Id:** outbound-webhooks
- **What:** signed event delivery (Standard Webhooks scheme) on record, status, approval, negotiation and agreement events, configured per App; plus an event stream and, where supported, an MCP Events profile. Part of the agent-ready checklist (AR-10, UC-27).

### Email notifications

- **Id:** email-notifications
- **What:** sign-in links, invites, approval requests, cap warnings. Low volume; a free transactional tier is enough at first (**Unverified** which provider).

### OAuth discovery

- **Id:** oauth-discovery
- **What:** protected resource metadata and authorization server metadata served per App, the `WWW-Authenticate` challenge, the consent page, token and revocation endpoints. Backs checklist items AR-02, AR-03 and AR-13.

### OpenAPI description

- **Id:** openapi-doc
- **What:** the generated OpenAPI 3.x document at a stable URL, with schemas, problem responses, rate-limit documentation and `webhooks`. Backs AR-04, AR-07, AR-09, AR-11, AR-12.

### Agent docs

- **Id:** agent-docs
- **What:** `/llms.txt`, Markdown docs pages, `/schemas/`, and the optional `/.well-known/ai-catalog.json`, all generated from the model. Backs AR-06, AR-07, AR-16.

### Robots and agent access policy

- **Id:** robots-policy
- **What:** `robots.txt` with the owner's AgentAccessPolicy, including AI usage preference lines. Backs AR-15.

### A2A endpoint and agent card

- **Id:** a2a-endpoint
- **What:** the app's A2A server (message send and stream, task get, list and cancel, extended card) plus the signed Agent Card at `/.well-known/agent-card.json`. From M1 it answers read-only questions through the same grant checks as the MCP tools; from M4 it also carries negotiation skills. Interfaces follow the card's `supportedInterfaces`. Backs AR-05, AR-14, AR-18 and the whole agent-to-agent layer.

### Human channel bridge

- **Id:** human-channel-bridge
- **What:** outbound email and web-form submissions to a counterparty that has no agent, inbound email replies, each carrying the disclosure; replies are parsed into proposed Proposals that a human sees as extracted values beside the source text.

## Tools: Factory MCP (builder)

### factory_list_apps

- **Id:** factory_list_apps
- **Does:** list Apps in Workspaces the caller can see. Read-only.

### factory_get_model

- **Id:** factory_get_model
- **Does:** return an App's AppModel (current or a given version) and its plain-language summary. Read-only.

### factory_create_app

- **Id:** factory_create_app
- **Does:** create a draft App from a description, a Template, or a model JSON. Returns the model, validation result and a preview link. Never publishes.

### factory_propose_change

- **Id:** factory_propose_change
- **Does:** create a ModelChange from operations or a description; returns the diff and data impact. Does not apply it.

### factory_apply_change

- **Id:** factory_apply_change
- **Does:** apply a ModelChange. Non-destructive changes on a draft App apply directly for the App's owner or editor. Destructive changes, or any change on a published App made by an agent Principal, become an ApprovalRequest (policy `safe-schema-change`).

### factory_preview_link

- **Id:** factory_preview_link
- **Does:** return the preview link for a draft version.

### factory_publish

- **Id:** factory_publish
- **Does:** request publishing. An agent's request creates an ApprovalRequest; a human publishes from share-settings or approves.

### factory_export

- **Id:** factory_export
- **Does:** start an ExportJob (model JSON, data, full, or code) and return its link when ready.

## Tools: App MCP (generated from each AppModel)

### app_describe

- **Id:** app_describe
- **Does:** the app's entities, fields, statuses, allowed transitions and the caller's own grant, so the agent knows what it may do. Read-only.

### app_list_records

- **Id:** app_list_records
- **Does:** list or filter Records of an entity, returning only fields the caller may see. Read-only.

### app_get_record

- **Id:** app_get_record
- **Does:** one Record with its history, filtered by visibility. Read-only.

### app_search

- **Id:** app_search
- **Does:** text search over visible Records, including near-duplicate matching on links and titles. Read-only.

### app_create_record

- **Id:** app_create_record
- **Does:** create a Record (including from a pasted link with unfurl). Duplicate warnings are returned, not skipped.

### app_update_record

- **Id:** app_update_record
- **Does:** change fields the grant allows.

### app_set_status

- **Id:** app_set_status
- **Does:** move a Record through its StatusSet; transitions that need a reason require one; transitions marked approval-only create an ApprovalRequest instead.

### app_request_approval

- **Id:** app_request_approval
- **Does:** ask a human to approve an action the agent may not take alone; returns the ApprovalRequest id. The agent can read the decision later; it can never decide it.

## Tools: negotiation (App MCP, also surfaced as A2A skills the owner approves)

### app_draft_mandate

- **Id:** app_draft_mandate
- **Does:** create a draft Mandate from the person's description (the person's own AI calls this). A draft does nothing until a human activates it on the mandates screen.

### app_start_negotiation

- **Id:** app_start_negotiation
- **Does:** start an outbound Negotiation toward a Counterparty under an active Mandate; chooses the best channel (A2A, MCP or API, email, web form) and refuses without a Mandate.

### app_send_proposal

- **Id:** app_send_proposal
- **Does:** put a Proposal or counter-Proposal on the table. Checked against the Mandate first; outside it becomes an EscalationRequest instead of a send.

### app_respond_to_proposal

- **Id:** app_respond_to_proposal
- **Does:** accept, reject or counter an incoming Proposal. Accepting creates an Agreement in `pending-signoff` unless the Mandate has standing commit authority and the owner enabled it.

### app_escalate_to_human

- **Id:** app_escalate_to_human
- **Does:** pause a Negotiation and ask the owner, with context and options.

### app_list_negotiations

- **Id:** app_list_negotiations
- **Does:** list Negotiations, their states, and pending escalations. Read-only.

### app_get_agreement

- **Id:** app_get_agreement
- **Does:** return an Agreement with its provenance chain. Read-only. There is no tool that signs off, activates a Mandate or edits a log.

### factory_conformance_report

- **Id:** factory_conformance_report
- **Does:** return the ConformanceReport for an App (and re-run it on request). Read-only apart from the run.

## Optional module: commerce tools

Included in an App's MCP only when the AppModel lists the commerce module (decision D6).

### commerce_find_offers

- **Id:** commerce_find_offers
- **Does:** for a Record or Product, gather Offers from link unfurls and supported merchant protocols, filtered by the record's budget rules. Read-only toward sellers.

### commerce_create_purchase_intent

- **Id:** commerce_create_purchase_intent
- **Does:** create a PurchaseIntent for an Offer or Cart. Above the grant's threshold or the record's budget it becomes `needs-approval`.

### commerce_checkout_handoff

- **Id:** commerce_checkout_handoff
- **Does:** for an approved PurchaseIntent, produce the CheckoutHandoff link for the human. Never submits payment.

### commerce_record_purchase

- **Id:** commerce_record_purchase
- **Does:** record an Order. From an agent it is `pending-confirmation` until a human confirms.

## Open questions (interface)

- Q-I4: Should the A2A skills the owner approves be a subset of the MCP tools, or can they differ (an outsider-facing "ask for a quote" skill that has no MCP twin)? Proposed: skills may differ, each backed by a workflow, never by raw tools.
- Q-I5: Does the human channel bridge send email from the app's own address or from the owner's? Proposed: the app's own address on the Factory domain, replies routed back, with the owner copied.

- Q-I1: Is iOS share-to-PWA good enough, or does M3 need a thin native wrapper for the share sheet? Needs a device test.
- Q-I2: One MCP endpoint per App, or one endpoint with an App selector? Proposed: one endpoint, scoped by grant; per-App URLs as aliases for non-technical sharing.
- Q-I3: Should views also render inside Claude and ChatGPT as MCP Apps UIs (UC-25, backlog)?
