# Data

Entities for App Factory (2026-12-06, v2). Everything here is **proposed**; Stephen has not confirmed any of it. Layers in one store: the **model layer** (what an app is), the **runtime layer** (records people and agents create), the **agent-ready layer** (discovery, conformance, safe-write and event support that every app gets), and the **agent-to-agent layer** (identity, mandates, negotiation, agreements, logs). The **commerce module** is optional and is included only by apps that need it (gift list, small inventory). Field lists name what exists, not column types.

## Ownership and visibility in one paragraph

Every row belongs to exactly one Workspace (the tenant). A Workspace has Memberships; a Membership links an Account or an agent Principal to the Workspace with a role. Apps, models and records inherit the Workspace. Read access is decided at read time on every path (screens, REST, MCP, realtime, export, logs) by the same rule set (policy `read-time-visibility`). Agents are Principals, not a side channel: they read and write only through an AgentGrant. Outside parties (Counterparties) are not Principals; they never get a Workspace role, only what a card, a public link or a Mandate lets them see or do.

## Model layer

### Account

- A human who signs in. Fields: display name, email, sign-in methods, created, locale, time zone.
- Owns zero or more Workspaces; belongs to others through Membership.

### Workspace

- The tenant boundary. Fields: name, plan (free for now), owner Account, created, usage counters, region (later).
- Holds Apps, Templates installed into it, AIConnections, AgentGrants, AuditEvents.

### Membership

- Links a Principal (human or agent) to a Workspace with a role: `owner`, `editor`, `member`, `viewer`. App-level overrides per App (for example a viewer on one app).
- Invites are pending Memberships with an expiring token.

### Principal

- Anyone or anything that can act: `human` (an Account) or `agent` (a named AI client connection, a built-in assistant session, or an automation).
- Fields: kind, display name, owning Account (for agents, the human who connected it), client identity (OAuth client id or metadata document URL for MCP clients), status (active, paused, revoked).
- Every write records the Principal that made it.

### AppModel

- The source of truth for one app, stored as structured data validated against the App Model schema (`schema/app-model.v0.schema.json`, proposed). Sections mirror the product-model skill: entities, fields, views, statuses, workflows, policies, use cases and specs.
- Fields: app id, current ModelVersion, schema version, template it came from (if any), included modules (for example `commerce`), visibility defaults, agent defaults (which tools are exposed, default grant), agent identity settings (see AgentIdentity), conformance profile version.
- Markdown files are a rendering of the AppModel (for Door A and the model inspector), never a second source.

### ModelVersion

- An immutable snapshot of an AppModel. Fields: version number, parent version, author Principal, created, change summary, validation result.
- Undo means "make a new version equal to an older one", never deleting history.

### ModelChange

- A proposed edit to an AppModel, before it is applied. Fields: proposer Principal, base version, operations (add entity, rename field, change view, add status, change policy...), computed diff, data impact (rows affected, destructive or not), state (`proposed`, `applied`, `rejected`, `superseded`), approver when one was needed.

### EntityDef

- A kind of record in an app (Gift idea, Chore, Item, Client). Fields: name, plural, description, fields, title field, default status set, whether it is a commerce type (see below).

### FieldDef

- A field on an EntityDef. Kinds: text, long text, number, money, date, boolean, choice, link (URL with unfurl), image, person (a Membership), relation (to another EntityDef), computed (sum, count, formula from a fixed safe set). Fields: label, required, default, visibility (everyone, creator only, hidden from named members).

### ViewDef

- How records appear: `list`, `table`, `board` (by status), `calendar`, `gallery`, `form` (create only), `detail`. Fields: entity, filters, sort, grouping, visible fields, who can see the view.

### StatusSet

- An ordered set of statuses for an EntityDef with allowed transitions and per-transition rules (needs a reason, who may make it, needs approval for agents). Example for gift ideas: idea, favorite, rejected (reason required), claimed, purchased.

### WorkflowDef

- Declarative automation inside an app: trigger (record created, status changed, date reached, agent request), conditions, and actions from a fixed safe set (set field, notify member, create record, request approval, call outbound webhook). No arbitrary code in Door B.

### PolicyDef

- App-level rules: role matrix, agent defaults (scopes, spend limits, approval thresholds), visibility rules, retention. Factory-wide policies in `policy.md` always apply on top and cannot be weakened by a PolicyDef.

### SpecDef

- Use cases and acceptance rules stored with the app (rule plus examples, or Given/When/Then). Used by the model inspector, by template tests, and exported as `product/functional/` files in Door A.

### App

- A runnable instance of an AppModel inside a Workspace. Fields: name, icon, state (`draft`, `published`, `archived`), share settings, origin (the host that serves its discovery files; see infrastructure Q-X4), agent surface state (MCP, REST and A2A endpoints; always on for a published app, and never switchable off for conformance items), created from Template (optional).

### Template

- A reusable AppModel plus sample records and its own specs. Fields: name, audience, description, model, sample data, template tests, version. First four (proposed): gift list, chore chart, small inventory, client intake.

## Runtime layer

### Record

- One row of an EntityDef inside an App. Fields: values by FieldDef, status, creator Principal, created, updated, visibility overrides (hidden from, private to creator), position (for ordering).

### RecordEvent

- An append-only change to a Record: create, update fields, status change (with reason), delete (soft). Fields: Principal, time, before and after values, source channel (screen, REST, MCP, built-in assistant, workflow). Feeds realtime sync, the activity log and undo.

### ShareLink

- A link that grants access to an App or a View: `invite` (becomes a Membership), `public-read` (a read-only view of chosen fields), `public-form` (submit only). Fields: scope, expiry, created by, revoked.

### AgentGrant

- What one agent Principal may do in one Workspace or App. Fields: tools allowed (read, create, update, set status, commerce), entity scope, field scope, spend limit per action and per period, approval threshold, allowed status transitions, expiry, created by (always a human), revoked.
- Default for a new MCP connection: read plus create in the apps chosen at connect time; no status changes that need approval; spend limit 0.

### ApprovalRequest

- A pending decision a human must make for an agent: a status change marked approval-only, a purchase intent above the threshold, a destructive ModelChange. Fields: requester Principal, action, payload summary, amount (if any), expires, decision, decider Account, decided at.

### AuditEvent

- Append-only record of every agent action and every security-relevant human action: Principal, Workspace, tool or screen, inputs summary (no secrets), outcome (allowed, refused and why, pending approval), grant used, time.

### AIConnection

- How a Workspace member uses AI: `mcp-client` (their own Claude, ChatGPT or other client connected to the Factory or an App over OAuth), `own-key` (the member supplies a provider API key, stored encrypted and never shown again), or `built-in` (the Factory's capped assistant). Fields: kind, provider label, owner Account, scopes, created, last used, status.

### UsageCounter

- Counts against free caps per Workspace and per day or month: apps, records, members, built-in assistant turns, storage, MCP calls, public link views. Fields: meter, period, value, cap.

### ExportJob

- A request to export: `model-json` (AppModel plus all versions), `data-json` or `data-csv` (records), `full` (both, plus audit log), or `code` (see CodeExport). Fields: requester, scope, state, file link, expiry.

### CodeExport

- The output of Door A: a repository snapshot generated from one ModelVersion. Fields: source App and version, target stack profile (decided later, see `infrastructure.md`), files manifest, product-model tree included, contract test results, created.

### WaitlistEntry

- A person who asked to try the Factory from the landing page: email, what they want to build (free text), audience self-label, created, consent to be contacted.

### FeedbackItem

- Free-text feedback from any screen or from an agent on a member's behalf: author Principal, App (optional), text, created, triage state.

## Agent-ready layer (every app)

### DiscoveryDocument

- A generated file that lets any agent find and understand an App. Kinds: `agent-card`, `oauth-protected-resource`, `openapi`, `llms-txt`, `docs-page` (Markdown), `schema`, `ai-catalog`, `robots`. Fields: App, kind, path, content hash, ModelVersion it was built from, generated at, validation result.
- Never includes private records, mandates, limits or secrets.

### ConformanceProfile

- A versioned checklist: the items AR-01 to AR-18 in `agent-ready.md`, each with tier (Core or Emerging), label (standard, de-facto, emerging), evaluation, and promotion condition. Fields: version, items, effective date.

### ConformanceCheck

- The result of one item for one ModelVersion. Fields: App, ModelVersion, item id, outcome (`pass`, `fail`, `warn`, `not-applicable` with reason), evidence (URL fetched, response summary, validator output), run time.

### ConformanceReport

- The roll-up for one ModelVersion: counts by tier, list of failing items, publish gate result (`allowed` or `blocked`), badge text ("Agent-ready: 13 of 13 Core, 5 of 7 Emerging"), history.

### IdempotencyRecord

- A remembered write. Fields: Principal, key, request fingerprint (method, path, body hash), stored response, created, expires (retention window, proposed 24 hours).

### RateLimitPolicy

- Per Principal kind and per App: quota, window, burst, and what is returned at the limit. Fields: scope, limit, window, policy name (shown in headers and problems).

### EventSubscription

- A webhook or event-stream subscription. Fields: App, target URL (checked), signing secret (shown once, rotatable, multiple active), event types, state (`active`, `paused`, `disabled-after-failures`), created by Principal.

### EventDelivery

- One attempt to deliver one event. Fields: subscription, event id (also the webhook id used for de-duplication), attempt number, status, response code, time.

### AgentAccessPolicy

- The owner's stated policy for outside agents and crawlers on public paths. Fields: allowed paths, disallowed paths, AI usage preferences (search, ai-input, ai-train), rate limit class for anonymous callers, whether anonymous agents may see the public card skills, contact for questions.

## Agent-to-agent layer (every app)

### AgentIdentity

- The app's own agent as a participant in the outside world. Fields: App, display name, **represents** (the Workspace owner or organization, shown to counterparties), disclosure text ("I am an AI agent acting for ..."), signing keys (public part published, private part held in the secrets store, rotatable), origin and card URL, human contact channel for escalation, state (`draft`, `published`, `suspended`).
- One identity per App; the owner can pause it at any time (suspended identities refuse every inbound interaction and make no outbound ones).

### AgentCard

- The published capability card (A2A Agent Card): what the app's agent can do for outsiders. Fields: version, skills, supported interfaces (A2A, MCP, REST), security schemes, signature, an extended card visible only to verified counterparties, publication history.
- It describes capabilities, never limits, mandates or private data.

### AgentSkill

- One thing the app's agent offers outsiders. Fields: id, name, description, examples, input and output modes, visibility (`public` or `extended`), whether it needs a Mandate (anything that can concede or commit does), owner approved (a skill is never published until a human approves it).

### Counterparty

- Another party an agent interacts with. Fields: kind (`agent`, `human`, `organization`), claimed identity and who it says it represents, **verification evidence** (domain control, signed card, OAuth client identity, Web Bot Auth key directory, directory listing, previous successful agreements), trust level (`unknown`, `identified`, `verified`, `trusted-by-owner`, `blocked`), first seen, owner notes.
- Trust is earned from evidence and set by humans; an agent can lower a trust level but never raise it past `verified`.

### Mandate

- The human's written authorization for what the app's agent may do in one matter, inbound or outbound. Fields: matter and objective, the **limits** (price or terms bounds, allowed concessions in order, things it must never concede), **private bounds** (reservation values never sent to a counterparty), what it may share (a field list), commit authority (`none`: propose only; `conditional`: commit inside limits after human sign-off; `standing`: commit inside limits alone, for responder apps, default off), escalation triggers, allowed counterparty trust levels, round limit, expiry, state (`draft`, `active`, `exhausted`, `expired`, `revoked`), approval evidence (who, when, how, a plain-language summary shown to them).
- Only a human can activate, widen or extend a Mandate. An agent can draft one.

### Negotiation

- One coordinated interaction toward an outcome with a Counterparty. Fields: objective, direction (`inbound`, `outbound`), Mandate, channel (`a2a`, `mcp-or-api`, `email`, `web-form`), linked A2A task and context ids, state (`open`, `awaiting-counterparty`, `awaiting-human`, `agreed`, `declined`, `expired`, `disputed`, `closed`), round count, linked Record (the thing it is about).

### Proposal

- A set of terms put forward by either side. Fields: Negotiation, from (own or counterparty), round, terms (named values with units), valid until, status (`open`, `countered`, `accepted`, `rejected`, `withdrawn`, `expired`), within-mandate check result, evidence (message id, signature check).
- Terms use a small shared vocabulary (amount, period, quantity, date, condition, free text), carried as A2A message parts or artifacts. There is no standard for this yet (see research section 7).

### EscalationRequest

- A question to the human that pauses a Negotiation. Fields: Negotiation, reason (`outside-mandate`, `ambiguous`, `high-stakes`, `untrusted-counterparty`, `deadline`, `dispute`), context summary, options with consequences, deadline, decision, decider, decided at.
- Shown in the same inbox as ApprovalRequests.

### Agreement

- A recorded commitment. Fields: Negotiation, final terms, parties (human principals and the agents that acted), Mandate used, human sign-off (who, when, the exact terms shown), effective dates, state (`pending-signoff`, `active`, `fulfilled`, `breached`, `cancelled`), external confirmation (the counterparty's message or document), provenance chain (every Proposal, message and verification result that led here).

### Commitment

- One obligation inside an Agreement. Fields: who owes what, by when, state (`open`, `done`, `late`, `waived`), evidence of completion.

### InteractionLog

- An immutable record of each message to or from a Counterparty. Fields: Negotiation, direction, protocol (A2A, MCP, REST, email, form), message hash, redacted content, time, signature and verification result, linked Proposal. Chained by hash so edits are detectable.
- Agents cannot edit or delete rows; retention is a Workspace setting (proposed default 2 years; counsel to confirm).

### DisputeCase

- A flagged disagreement over an Agreement or Negotiation. Fields: raised by, reason, evidence bundle (InteractionLogs, Proposals, verification evidence, hashes), state, resolution note. The bundle exports as one file.

### HumanChannelMessage

- A message the app's agent sends to or receives from a human-facing channel when the counterparty has no agent. Fields: Negotiation, channel (`email` or `web-form`), address or URL, subject, body, disclosure included (always), approval mode (`pre-approved template`, `approve each`), approval, send time, replies parsed into proposed Proposals (shown to the human as extracted values with the source text).

## Optional module: commerce

Demoted in v2 (decision D6): shopping is not core. An AppModel lists `commerce` in its modules to get these types; most apps do not. An AppModel can then mark an EntityDef as one of these types, or link to them, so an app such as a gift list or a small inventory can be shopped through by an agent. These are buyer-side and seller-side shapes, chosen to map onto the open checkout protocols (UCP, ACP, AP2) without depending on any one of them. See `research.md` section 3.

### Product

- Something that can be bought or sold. Fields: title, description, images, canonical URL, merchant or brand, identifiers (GTIN, SKU, store product id, cleaned URL), category, attributes. Buyer side: a Product is often created by unfurling a link. Seller side (backlog): the app's own catalog.

### Offer

- (Commerce module.) A price for a Product from a seller at a time. Fields: seller, price and currency, availability, shipping estimate, observed at, source (unfurl, merchant protocol, manual), protocol capability (handoff link only, cart link, agent checkout available).

### Cart

- A set of Offers a person or agent intends to buy together from one seller. Fields: seller, lines (Offer, quantity), totals as last quoted, state.

### PurchaseIntent

- An agent's or person's request to buy, before any money moves. Fields: requester Principal, target Record (for example the gift idea), Offer or Cart, max amount, reason, state (`draft`, `needs-approval`, `approved`, `handed-off`, `purchased`, `cancelled`, `expired`), ApprovalRequest link.
- This is the boundary object between an app and agentic checkout. In v1 it always ends in a human-completed checkout.

### CheckoutHandoff

- A link or protocol session that sends the human to finish buying in the seller's own checkout: product page, prefilled cart link, or a protocol `continue_url`. Fields: PurchaseIntent, URL or session reference, protocol used, created, opened at.

### Order

- A confirmed purchase. Fields: PurchaseIntent, seller, amount paid, currency, order reference (optional), buyer Account, confirmed by (always a human in v1), confirmed at, status (placed, shipped, delivered, returned), tracking (later).
- An agent may record an Order as `pending-confirmation`; it counts toward budgets only when a human confirms (policy `no-autonomous-order-v1`).

## Open questions (data)

- Q-D3: Which terms vocabulary for Proposals is enough for the two A2A templates (amounts, periods, dates, conditions)? Proposed: start with those four and free text, grow by template.
- Q-D4: How long should InteractionLogs be kept by default, and who may delete them? Counsel.

- Q-D1: Should seller-side Products in an app (small inventory) publish to agent protocols from day one, or only after the buyer side works? Proposed: later (UC-28, backlog).
- Q-D2: Do public-read share links ever include commerce data (prices, offers)? Proposed: only when the owner turns it on per view.
