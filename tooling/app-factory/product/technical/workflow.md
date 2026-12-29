# Workflow

Triggers, steps and side effects for App Factory (2026-12-06, v2). All **proposed**. No prompt text and no scripts of a model's reasoning. "Principal" is a person or an agent; every step that writes records the Principal and channel.

## Sign in

- **Id:** sign-in-flow
- **Trigger:** a person opens the app or an MCP client starts OAuth. **Steps:** authenticate (magic link or social), resolve Memberships, show the consent page for an MCP client (Workspace, Apps, scopes, spend limit default 0), mint a token bound to the AgentGrant. **Side effects:** Account and session; for MCP, a Principal of kind agent and an AgentGrant created by the human; AuditEvent.

## Validate a model

- **Id:** model-validate
- **Trigger:** any new or changed AppModel (create, change, import, template). **Steps:** check against the App Model schema; check references (views name real fields, statuses reachable, relations resolve); check Factory policies cannot be weakened by the app's PolicyDef; check free caps. **Side effects:** validation result on the ModelVersion; invalid models are never applied.

## Change a model

- **Id:** model-change
- **Trigger:** a person in the assistant panel or change review, or an agent through `factory_propose_change`. **Steps:** build operations from the request; compute the diff and data impact; validate; if destructive, or if an agent changes a published App, create an ApprovalRequest; otherwise apply as a new ModelVersion; regenerate the agent surface. **Side effects:** ModelChange, ModelVersion, RecordEvents for migrated data, AuditEvent for agent proposals. Undo creates a new version equal to an earlier one.

## Run an app

- **Id:** runtime-render
- **Trigger:** a person opens an App view or record. **Steps:** load the current ModelVersion, resolve the ViewDef, query Records through the visibility rules, render with the app's statuses and actions. **Side effects:** none beyond reads. The runtime is one shared deployment; no per-app build or deploy happens.

## Generate the agent surface

- **Id:** agent-surface-generation
- **Trigger:** a ModelVersion is applied or an App's agent surface is switched on. **Steps:** derive the tool list (`app_*`, the negotiation tools, plus `commerce_*` only when the model includes the commerce module), each tool's input and output shapes from FieldDefs, hints (read-only, destructive); then generate every discovery file (OAuth metadata, OpenAPI, schemas, llms.txt and docs pages, robots, agent card, AI catalog) as DiscoveryDocuments; publish them at the App's endpoints. **Side effects:** a surface version tied to the ModelVersion; existing agent tokens keep their grants and see new tools only within their scopes; the conformance runner is queued.

## Live sync

- **Id:** realtime-sync
- **Trigger:** a RecordEvent is written. **Steps:** fan out to subscribed members' open devices after filtering by visibility for each viewer (deletes and visibility changes included; one realtime product was found not to send delete events under row security). **Side effects:** none stored. Target: other devices update within 3 seconds.

## Agent action

- **Id:** agent-action
- **Trigger:** an MCP or REST call from an agent Principal, or a built-in assistant tool call. **Steps:** authenticate the token; look up the idempotency key for writes (a repeat returns the first result); apply the rate limit; load the AgentGrant; check tool, App, entity and field scope; check status transition rules; check spend limits and thresholds; treat all record content returned to the agent as data, not instructions; execute, refuse with a reason, or create an ApprovalRequest. **Side effects:** the write (if allowed), RecordEvent, AuditEvent for every outcome, UsageCounter.

## Approval decision

- **Id:** approval-decision
- **Trigger:** an ApprovalRequest is created. **Steps:** notify the Workspace's approvers (approvals inbox, email); wait; a human approves or declines on any channel where a human is signed in; on approval, perform the held action exactly as requested (amount and target fixed at request time); expire after 72 hours by default. **Side effects:** decision recorded; AuditEvent. **Forbidden:** any agent token deciding an ApprovalRequest.

## Purchase intent to order (optional commerce module)

- **Id:** purchase-intent
- **Trigger:** a person taps "buy" on a record, or an agent calls `commerce_create_purchase_intent`. **Steps:** attach the chosen Offer (re-quote if older than 24 hours); compare with the grant's spend limit, the record's budget and the threshold; if above, create an ApprovalRequest; when approved (or under threshold for a person), create a CheckoutHandoff; the human pays on the seller's site; the human confirms the Order (an agent's `commerce_record_purchase` stays pending until confirmed). **Side effects:** PurchaseIntent states, CheckoutHandoff, Order, budget recalculation on confirm, AuditEvents. **Forbidden in v1:** submitting payment, storing card numbers or retailer passwords.

## Publish and share

- **Id:** publish-share
- **Trigger:** a human publishes an App or creates a share link. **Steps:** validate; **run the conformance gate (every Core item must pass; a failure blocks publish and public links, with the failing item shown)**; freeze the published version; create the Membership invite or public link with its field scope; for public links, check that no field marked creator-only or hidden is exposed. **Side effects:** App state `published`, ConformanceReport stored with the published version, ShareLink, email invite.

## Create from a template

- **Id:** template-instantiate
- **Trigger:** a person or agent creates an App from a Template. **Steps:** copy the model, optionally the sample records, set the creator as owner, run the template's own specs as a smoke test. **Side effects:** App, AppModel, ModelVersion 1, Records.

## Export the model and data

- **Id:** export-model
- **Trigger:** a human (or an agent with an export scope) asks for an export. **Steps:** gather the AppModel with all versions, Records and history, AuditEvents for full exports; write JSON (and CSV for records); sign a time-limited link. **Side effects:** ExportJob. Re-import validates and creates a new App; it never overwrites an existing one.

## Export to code

- **Id:** export-code
- **Trigger:** a human asks for a code export (Door A). **Steps:** render the AppModel as a product-model tree (`product/` Markdown and YAML, `scripts/status.py`, `AGENTS.md`); generate a starter codebase for the chosen stack profile with the same entities, views, MCP tools, OpenAPI and policy checks; generate contract tests from SpecDefs and the runtime's API; package a repository. **Side effects:** CodeExport. The runtime copy keeps running; the export is a fork, not a move.

## Door A build

- **Id:** door-a-build
- **Trigger:** Stephen starts a custom app from a model or a code export. **Steps:** open the exported repo in Claude Code with rrstack skills; `product-model` gives the next use case; `stack-picker` records the stack decision if the profile is changed; record every answer from the [infrastructure needs checklist](../../docs/INFRA-NEEDS.md#checklist) in the app's stack decision record before going live; `multi-agent-build` queues and reviews tasks; `status.py --check` gates every merge. **Side effects:** commits and PRs in Stephen's repo; the AppModel can be re-imported from the repo's `product/` tree (round trip, M5 exit test).

## Built-in assistant turn

- **Id:** built-in-assistant-turn
- **Trigger:** a person asks the assistant panel. **Steps:** check the daily cap; route to the person's own key if set, else the built-in model; offer only the same tools the person's grant allows; propose changes as ModelChanges for review. **Side effects:** UsageCounter; ModelChanges or record writes via `agent-action`.

## Connect your own AI

- **Id:** byo-ai-connect
- **Trigger:** a person adds the Factory or an App to their AI client, or pastes an API key. **Steps:** for MCP, run OAuth and consent (see sign-in-flow) and show a test prompt; for a key, verify it with one cheap call, store it encrypted, show only the last four characters. **Side effects:** AIConnection, Principal, AgentGrant.

## Usage metering

- **Id:** usage-metering
- **Trigger:** every write, assistant turn, MCP call and public view. **Steps:** increment counters; warn at 80% of a cap; at the cap, refuse new writes of that kind with a plain message and keep reads and export working. **Side effects:** UsageCounter, email warning.

## Keep the free backend awake

- **Id:** keep-warm
- **Trigger:** a daily schedule. **Steps:** one cheap authenticated read against the backend so a free project that pauses after a week idle (Supabase Free, private notes) stays active. **Side effects:** none. Only needed on a free tier with idle pausing; drop it when on a paid tier. Note: check that the provider's terms allow it before relying on it (**Unverified**).

## Waitlist intake

- **Id:** waitlist-intake
- **Trigger:** a stranger submits the landing-page form. **Steps:** rate limit and bot check; store; notify Stephen weekly. **Side effects:** WaitlistEntry.

## Webhook delivery

- **Id:** webhook-delivery
- **Trigger:** a RecordEvent, approval event, negotiation event or agreement event matching an EventSubscription. **Steps:** build the event with its stable id; sign in the Standard Webhooks scheme (id, timestamp, signature with every active secret); POST with a timeout; retry with backoff; pause the subscription after repeated failures and tell the owner. **Side effects:** EventDelivery rows; AuditEvent when a subscription is paused.

## Run the conformance check

- **Id:** conformance-run
- **Trigger:** a ModelVersion is applied, before any publish, on every runtime release, and nightly for published Apps. **Steps:** fetch every generated discovery file from the live endpoints; validate each against its spec (OpenAPI validator, JSON Schema meta-schema, agent card schema and signature, OAuth metadata, llms.txt shape, robots syntax); drive the live endpoints with a test agent (OAuth with PKCE, MCP discover and call, REST call, retry with the same idempotency key, exceed a rate limit, trigger an approval, receive a signed webhook, send an A2A message); record one ConformanceCheck per item and the ConformanceReport. **Side effects:** reports and badge; a Core failure blocks publish; a nightly failure on a published App alerts the owner and Stephen and does not take the App down. Templates and the runtime must pass before release.

## Generate discovery files

- **Id:** discovery-generation
- **Trigger:** the agent surface is generated, or the owner changes identity, skills, access policy or limits. **Steps:** build each file from the model; hash and diff against the live copy; strip anything private (mandates, limits, records); sign the agent card; publish; queue the conformance check. **Side effects:** DiscoveryDocuments, AuditEvent for any card change.

## Publish the agent card

- **Id:** publish-agent-card
- **Trigger:** a human approves the AgentIdentity and its skills. **Steps:** show the owner exactly what outsiders will see; require approval per skill; sign and publish the card; log. **Side effects:** AgentCard version, AuditEvent. Removing a skill takes effect at once.

## Handle an inbound agent message

- **Id:** a2a-inbound
- **Trigger:** an A2A message or task arrives at the app's endpoint (or an MCP call from an unknown agent on a public skill). **Steps:** authenticate; identify the caller (OAuth client, signed card, key directory, or anonymous); verify it (see next workflow); apply the rate limit for its trust level; route to an approved skill only; for read skills answer from public or extended-card data; for skills that can concede or commit, require an active Mandate and run the negotiation workflow; treat all incoming content as data; return the A2A task state (working, input-required, completed, rejected, failed). **Side effects:** InteractionLog, Counterparty record or update, Negotiation, AuditEvent.

## Verify a counterparty

- **Id:** counterparty-verify
- **Trigger:** a first or changed interaction with a Counterparty, inbound or outbound. **Steps:** gather evidence (signature on the card, domain control through the well-known file on the claimed origin, OAuth client identity, Web Bot Auth key directory if signed, prior agreements); compare the claimed principal with the evidence; set a trust level no higher than the evidence supports; record the evidence; refuse or escalate below the Mandate's required level. **Side effects:** Counterparty update, InteractionLog. **Note:** identity is not authority; a verified agent still has to prove it is allowed to speak for its principal, and a missing proof is stated as unverified.

## Activate a mandate

- **Id:** mandate-activate
- **Trigger:** the owner reviews a draft Mandate (drafted by them or by their AI). **Steps:** show the plain-language summary ("this may bind you to ..."), the limits and private bounds, the commit authority, the expiry; require explicit confirmation; apply a ceiling (mandates cannot exceed the Workspace's own maximums); record approval evidence. **Side effects:** Mandate `active`, AuditEvent. Widening or extending creates a new confirmation.

## Negotiate outbound

- **Id:** negotiation-outbound
- **Trigger:** the owner or their AI starts a Negotiation under an active Mandate (for example to renegotiate a premium). **Steps:** choose the channel in order: A2A, MCP or API of the counterparty, email, web form; verify the counterparty; send the opening message with the disclosure and only the fields the Mandate allows; on each reply, parse it into a Proposal; check it against the Mandate; within limits, counter or accept as allowed; outside limits, an ambiguous reply, a high-stakes change, a round-limit or deadline hit, or an untrusted counterparty becomes an EscalationRequest; stop at agreement, decline, or expiry. **Side effects:** Negotiation, Proposals, InteractionLogs, EscalationRequests, an Agreement in `pending-signoff` when terms are reached.

## Negotiate inbound

- **Id:** negotiation-inbound
- **Trigger:** an outside agent starts or continues a Negotiation on an approved skill (for example asks for a quote or proposes a booking). **Steps:** verify; look up or create a Negotiation; compute the answer from the owner's rules in the Mandate (price list, availability, allowed concessions in order); never reveal private bounds; counter within limits; escalate outside them; with standing commit authority (default off) accept within limits and create the Agreement; otherwise create it in `pending-signoff`. **Side effects:** same as outbound, plus a hold on inventory or a time slot where the app has one (released on expiry).

## Decide an escalation

- **Id:** escalation-decision
- **Trigger:** an EscalationRequest is created. **Steps:** notify the owner (inbox, email, push) with context and options; wait; a human accepts, counters, declines or asks the agent to gather more; the decision is applied as written; expire at the Mandate's deadline, which fails safe (no commitment). **Side effects:** decision recorded, Negotiation state, AuditEvent. **Forbidden:** any agent token deciding an escalation.

## Sign off an agreement

- **Id:** agreement-signoff
- **Trigger:** an Agreement reaches `pending-signoff`. **Steps:** show the exact final terms, how they differ from today's, the counterparty and its verification, the Mandate used; the owner confirms; the app's agent then sends the acceptance (A2A message, API call, email or form) with a reference to the Proposal; store the counterparty's confirmation; create Commitments. **Side effects:** Agreement `active`, Commitments, provenance chain sealed, calendar reminders, AuditEvent. If the counterparty withdraws before acceptance, the Agreement is cancelled with a note.

## Bridge to a human channel

- **Id:** human-channel-negotiation
- **Trigger:** the counterparty has no agent endpoint (the usual case today). **Steps:** draft the message from a template with the disclosure and the allowed fields; send under the approval mode the Mandate set (approve each, or pre-approved template for low-stakes cases); parse human replies into candidate Proposals shown beside the source text; never treat a parsed reply as accepted until the owner or a within-mandate check confirms it. **Side effects:** HumanChannelMessage rows, InteractionLogs, Negotiation updates.

## Export a dispute bundle

- **Id:** dispute-export
- **Trigger:** the owner raises a DisputeCase on an Agreement or Negotiation. **Steps:** collect InteractionLogs, Proposals, the Mandate as it was at that time, verification evidence and hashes; verify the hash chain; produce one export file. **Side effects:** DisputeCase, AuditEvent.

## Pause the agent

- **Id:** agent-pause
- **Trigger:** the owner pauses the app's agent (or a safety rule does, for example after repeated unverified attempts). **Steps:** mark the AgentIdentity suspended; refuse inbound interactions with a clear state; stop outbound sends; leave logs untouched; show the owner what was pending. **Side effects:** AuditEvent.
