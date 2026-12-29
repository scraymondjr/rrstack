# Logical architecture

What the parts of a Factory app are and how they connect, whoever hosts them. All **proposed** (split out of `infrastructure.md` on 2026-12-28; the components are from 2026-12-06, v2). No host or hosting vendor is named here. Where each part runs is in [`infrastructure.md`](infrastructure.md) and [`docs/DEPLOYMENT-PATHS.md`](../../docs/DEPLOYMENT-PATHS.md).

![A person, their AI agent and someone else's agent enter through the web app, the front door and agent-to-agent. Requests pass through permissions to the app rules, which use the data and files. Sign-in, live updates and scheduled jobs support them. Email, AI models and shops are outside services.](../../docs/logical-architecture.png)

The picture's editable source is [logical-architecture.html](../../docs/logical-architecture.html).

## The ten parts

Each part keeps the same name and color in the deployment diagrams. The numbers point at the components below.

| Part | Job | Components |
| --- | --- | --- |
| **Web app** | The screens | 1 |
| **Front door** | The API and the agent tools, on one origin | 2, 9, 20, 23 |
| **Agent-to-agent** | Talks to other people's agents | 19, 21, 22, 24 |
| **Permissions** | Allows, refuses or asks for approval, and logs it | 10, 11 |
| **App rules** | What this app does. Hand-written per app now; read from a model in Door B | 7, 8 |
| **Sign-in** | Who the person or agent is | 4 |
| **Data** | The one home for the app's data | 3 |
| **Live updates** | Shows changes at once | 5 |
| **Files** | Pictures and exports | 6 |
| **Scheduled jobs** | Reminders and nightly checks | 14 |

- **Outside services:** the AI model (12), shops (13, optional) and email (15). The app depends on them wherever it runs.
- **Tools around the app, not drawn:** code export (16), observability (17) and the conformance runner (18).

## Components

Each has a port (the contract the rest of the system depends on) and the open standard it speaks. For the first app these are held at four seams, not 24 ports ([execution plan](../../docs/EXECUTION-PLAN.md), section 2.6).

| # | Component | Port (what callers rely on) | Standard |
| - | --------- | --------------------------- | -------- |
| 1 | Static web app (Factory + runtime UI, PWA) | static assets over HTTPS, service worker | Web App Manifest, PWA |
| 2 | Edge API (REST, MCP endpoints, OAuth callbacks) | HTTP handlers, stateless | OpenAPI 3.1, MCP Streamable HTTP |
| 3 | Relational store with row security | SQL with per-request identity; row-level policies | Postgres-compatible SQL |
| 4 | Identity and OAuth 2.1 authorization server | OIDC sign-in; OAuth 2.1 + PKCE for MCP clients; client identity by CIMD | OIDC, OAuth 2.1, MCP auth (spec 2026-07-28: CIMD preferred, DCR deprecated) |
| 5 | Realtime fan-out | subscribe to changes filtered per viewer | WebSocket or SSE |
| 6 | Object storage | put/get with signed URLs | S3-compatible API |
| 7 | Model registry and validator | validate, version, diff AppModels | JSON Schema 2020-12 |
| 8 | Interpreter (runtime engine) | render views, enforce statuses and policies from a ModelVersion | the App Model schema |
| 9 | Agent surface generator | tools, OpenAPI, schemas, llms.txt, robots, AI catalog and agent card from a ModelVersion | MCP tools, OpenAPI 3.x, JSON Schema, A2A card, llms.txt, RFC 9309 |
| 10 | Policy and grant engine | authorize(principal, action, resource) → allow, refuse, needs approval | own contract; tokens as OAuth scopes |
| 11 | Audit log | append-only events | OpenTelemetry-compatible fields |
| 12 | Model gateway (built-in assistant) | chat with tools, per-call budget | provider-neutral chat + tools API |
| 13 | Commerce adapters (optional module) | offers(product) → Offer[]; handoff(intent) → URL | UCP, ACP, Shopify Shop MCP; link unfurl |
| 14 | Scheduler | daily and hourly jobs | cron expression |
| 15 | Email | transactional send | SMTP |
| 16 | Code export builder | AppModel → repo archive | git, product-model tree |
| 17 | Observability | logs, error reports, usage | OpenTelemetry |
| 18 | Conformance runner | run every checklist item against the live endpoints with a test agent; store the report | the validators and specs named per item in `agent-ready.md` |
| 19 | A2A server | message send and stream, task state, extended card, push notifications | A2A (current major version) over HTTP, JSON-RPC and REST bindings |
| 20 | Origin and discovery host | serve `/.well-known/*`, `robots.txt`, `llms.txt` for each App on its own origin | HTTPS, well-known URIs (RFC 8615) |
| 21 | Signing and key service | sign agent cards and outbound messages; publish keys; rotate | JWS (RFC 7515), HTTP Message Signatures (RFC 9421), key directories |
| 22 | Event delivery | signed webhooks, retries, event stream | Standard Webhooks, SSE |
| 23 | Rate limiter and idempotency store | per-principal limits; stored idempotent responses | RateLimit headers draft, Idempotency-Key draft |
| 24 | Counterparty and log store | Counterparty evidence, hash-chained InteractionLogs, Mandates, Agreements | none; own contract; exports as JSON |
