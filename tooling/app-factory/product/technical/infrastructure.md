# Infrastructure

Technology-agnostic design for App Factory (2026-12-06, v2). All **proposed**. This file covers where things run, what they cost, and how to stay portable. What the parts are, independent of any host, is in [`components.md`](components.md). Vendors appear only as illustrations with the facts already verified in Stephen's private notes. **No stack is chosen here.** The stack decision is a gate run with the `stack-picker` skill (D9).

## 1. Cost principle

One shared deployment serves every customer's apps. Adding an app adds rows, not infrastructure: no per-app build, deploy, database or domain. That is what makes "$0 to run" possible for Door B. AI reasoning is paid by the person's own AI subscription or key (policy `byo-ai-default`), and the built-in assistant has a global ceiling (policy `built-in-ai-capped`).

## 2. Where each component could run

The components, their ports and standards are in [`components.md`](components.md), which names no host. This table holds the vendor facts. The pictures of each option are in [`docs/DEPLOYMENT-PATHS.md`](../../docs/DEPLOYMENT-PATHS.md#where-each-part-runs).

| # | Component | Free-tier illustration (verified 2026-12-05 unless noted) |
| - | --------- | ---------------------------------------------------------- |
| 1 | Static web app (Factory + runtime UI, PWA) | Cloudflare static assets: unlimited free requests; Pages free 500 builds a month (private notes) |
| 2 | Edge API (REST, MCP endpoints, OAuth callbacks) | Cloudflare Workers Free 100,000 requests a day, 10 ms CPU each; Supabase Edge Functions (private notes) |
| 3 | Relational store with row security | Supabase Free 500 MB DB, 2 projects, pauses after 1 week idle; Neon Free 100 projects, scale to zero, no weekly pause (private notes) |
| 4 | Identity and OAuth 2.1 authorization server | Supabase Auth OAuth server with MCP guide (DCR documented, CIMD completeness **Unverified**); Neon Managed Better Auth with CIMD on by default (private notes) |
| 5 | Realtime fan-out | Supabase Realtime honors RLS; gap on DELETE events (private notes); Neon Realtime beta rejects RLS tables |
| 6 | Object storage | Supabase Storage 1 GB free; Cloudflare R2 free tier (**Unverified** limits in this pass) |
| 7 | Model registry and validator | part of component 2 and 3; no vendor |
| 8 | Interpreter (runtime engine) | shared code in components 1 and 2 |
| 9 | Agent surface generator | shared code |
| 10 | Policy and grant engine | shared code plus row security |
| 11 | Audit log | a table in component 3 |
| 12 | Model gateway (built-in assistant) | any provider with a small cheap model; global ceiling $5 a month (proposed) |
| 13 | Commerce adapters (optional module) | no cost to read; protocol access rules vary (`research.md` section 3) |
| 14 | Scheduler | Workers cron triggers or database cron (**Unverified** free limits) |
| 15 | Email | free transactional tiers exist (**Unverified** which) |
| 16 | Code export builder | runs in component 2 or on Stephen's machine |
| 17 | Observability | free tiers (**Unverified**) |
| 18 | Conformance runner | a scheduled job in component 14 plus a test client; no vendor |
| 19 | A2A server | shared code in component 2; long-running tasks need component 14 |
| 20 | Origin and discovery host | a wildcard subdomain on one domain; custom domains optional (cost: domain fee only; Q-X4) |
| 21 | Signing and key service | keys in the platform secrets store; no HSM; **Unverified** free-tier secret limits |
| 22 | Event delivery | a queue table plus cron in component 14 |
| 23 | Rate limiter and idempotency store | a table with expiry in component 3 |
| 24 | Counterparty and log store | tables in component 3; storage small, text only |

## 3. Portability rules

- Every component sits behind its port; the interpreter and generator never call a vendor SDK directly.
- Data is Postgres-compatible SQL plus S3-compatible files, so `pg_dump` plus a bucket copy moves everything.
- Auth tokens follow OAuth 2.1 and OIDC so MCP clients do not care which provider issues them.
- The App Model schema is open and versioned; exports are the schema plus data, so a person can leave the Factory entirely.

### Pull request previews (D25)

This is about previewing a **code change** (a Door A app, or the runtime itself). Previewing a draft app model in Door B is UC-11 and needs no deploy.

- **Same host:** the preview comes from the host that runs the app in production. An app with no host yet has no preview; choose its host first.
- **One link per pull request:** it is posted on the pull request, updates on each push, and is removed after the pull request closes.
- **Works for agent-written pull requests:** including private repos where the commit author is an agent. Some hosts check the commit author, so test this once per host.
- **No production data or secrets:** a preview uses its own database, or a shared non-production one, with sample data. It never writes to production.
- **Access:** assume anyone with the link can open it, unless the host requires sign-in.

## 4. Free tier map and upgrade triggers (proposed)

| Limit | Where it bites first | Trigger to upgrade | Cost after trigger (illustration) |
| ----- | -------------------- | ------------------ | --------------------------------- |
| Backend pauses after 1 week idle (Supabase Free) | quiet weeks before launch | first outside user, or any week the keep-warm job cannot be relied on | Supabase Pro $25 a month (private notes), or a provider without idle pause |
| 500 MB database | about 200,000 small records across all tenants (estimate) | 70% of quota | paid tier |
| Edge requests 100,000 a day, 10 ms CPU (Workers Free) | MCP traffic from many agents | 70% of daily quota on 3 days in a week | Workers Paid $5 a month for 10 million requests (private notes) |
| Built-in assistant ceiling | demo days | ceiling reached twice in a month | raise ceiling only if revenue covers it |
| Commercial-use terms | taking money or affiliate revenue | before the first paid plan or affiliate link | avoid hosts whose free tier forbids commercial use: Vercel Hobby (personal or non-commercial only) and GitHub Pages (private notes) |

Expected running cost: $0 through M3 for Stephen plus a few dozen testers; about $30 a month once the backend must stay on a paid tier (estimate: one $25 backend plan plus one $5 edge plan).

## 5. Stack decision gate

- **When:** before UC-02 (sign-in and isolation) starts; UC-01 (schema and validator) does not need a stack.
- **How:** run the `stack-picker` skill with these facets: row security that covers REST, realtime and MCP; OAuth 2.1 server for MCP with CIMD; realtime with per-viewer filtering including deletes; free tier with no idle pause or a reliable keep-warm; commercial use allowed on the free tier; export path; agent tooling (Claude Code plugin, MCP). **v2 facets:** serves well-known paths and `robots.txt` on a per-app origin (wildcard subdomain) for the agent card and discovery files; long-lived or streaming A2A tasks within free request and CPU limits; inbound email and outbound email with a reply route for the human bridge; secrets store for signing keys; scheduled jobs for conformance, event retries and expiry. **Preview facet (D25, required):** the host can serve a preview for each pull request as described in section 3, and the data store can give previews non-production data. A host that fails this is ruled out.
- **Starting point:** listkit's proposed decision, Supabase for data, auth, realtime and MCP with Cloudflare Pages for static hosting. Reusing it means the Factory runtime and listkit share one stack, which is what M1 needs.
- **Shortlist (D27):** the four deployment paths and the mix in [`docs/DEPLOYMENT-PATHS.md`](../../docs/DEPLOYMENT-PATHS.md).
- **Output:** a decision record in `decisions.md` and Stephen's private notes, with the migration checklist from `stack-picker`.

## 6. Cost of the v2 layers

Near $0 holds: discovery files, card, OpenAPI and docs are generated text served from the same deployment; the conformance runner is a scheduled job (a few dozen requests per app per night); negotiation messages are small text rows. Real costs: a domain (about a year's registration fee, estimate) for per-app origins on a wildcard subdomain, and email sending beyond the free transactional tier once the human bridge is used a lot (**Unverified** free limits). A2A streaming and long tasks may press on edge CPU limits (**Unverified**); the stack gate checks it.

## 7. Open items (infrastructure)

- Q-X1: Can one free backend project hold both listkit and the Factory runtime, or should they be two projects (Supabase Free allows 2 active)? Proposed: two, merged at M1.
- Q-X2: Cloudflare free-plan terms for commercial sites were not checked (**Unverified**).
- Q-X3: Does the keep-warm job comply with each provider's terms? (**Unverified**.)
- Q-X4: Per-app origin. The A2A card path is `/.well-known/agent-card.json` on a host; a wildcard subdomain per app (`app-name.factory-domain`) gives each App a real card, robots and OAuth metadata. The alternative is one origin with A2A's `tenant` field and an AI Catalog. Proposed: wildcard subdomain, custom domain later; Stephen to confirm the domain and cost.
- Q-X5: Which free email provider supports inbound parsing and outbound with reply routing for the human bridge? (**Unverified**; stack gate facet.)
