---
name: stack-picker
description: >-
  Use when choosing the backend/hosting/auth stack for a new app or product (or
  re-evaluating one before a paid upgrade or migration): compares candidate
  providers on the facets that matter, verifies current facts from official
  docs, and produces a decision record with a free-to-paid and exit plan.
  Picking only; building or running on a chosen stack belongs to that stack's
  own skill.
---
# Stack picker

Pick the stack an app is built on. This skill holds the *questions, opinions and candidate names*; current facts (pricing, limits, beta status, features) change monthly and MUST be re-verified from official docs on every run. Building and operating on a chosen stack is out of scope: hand off to a per-stack skill (e.g. `stack-<provider>`), and suggest creating one if none exists.

## Inputs to gather first
- What the app is, who uses it, and the first deadline (a date changes everything: prefer bought over built).
- Hard requirements: privacy/secrecy rules, realtime, offline, mobile, AI/agent access (MCP), payments, data residency.
- Team: who builds it (one engineer, coding agents), languages they and their agents are fluent in, stacks already in use elsewhere.
- Budget: $0 target? Monthly ceiling? Who pays?
- Product horizon: throwaway, personal tool, or future product (raises the weight of lock-in and exit cost).

## Workflow
1. **Frame**: write the inputs above in 5-10 bullets. Rank the facets below for this app; mark 1-3 as deciding.
2. **Shortlist** 3-5 candidates from the catalog below plus anything the user names. Include at least one Postgres option and one non-Postgres option unless ruled out.
3. **Verify**: for each candidate x each deciding facet, read the current official docs/pricing/changelog. Label every claim Verified (with URL + fetch date) / Reported / Unverified. Check for disqualifiers first (signups closed, EOL notice, acquisition, feature in alpha/beta).
4. **Score**: compact table, rows = facets, cols = candidates. Call out conflicts between features (e.g. realtime that does not honor row-level security).
5. **Pick**: a proposed pick, a runner-up and when to choose it instead, and why the others lost. Stay PROPOSED until the user confirms.
6. **Plan the money path**: free-tier fit, upgrade triggers, and exit plan (sections below).
7. **Spike list**: the 3-6 things a half-day spike must prove on real accounts/devices before committing (the riskiest deciding facets).
8. **Record**: save a decision record in the project (e.g. `product/decisions/stack-comparison.md` or an ADR) with sources, so it can be revisited at upgrade time. If the user keeps a knowledge wiki, add durable findings there too. If the project uses the [product-model](../product-model/SKILL.md) skill, leave this comparison out of the model's technical files. Those stay at what exists, not frameworks or vendor names. After the user confirms the pick, the model can say what the product can do. Provider names, prices, rejected options, and sources stay in the decision record.

## Facets, with opinions
- **Authorization at the data layer**: prefer enforcement the database applies to every read path (row-level security, permission rules) over checks repeated in each function. Verify it also covers realtime subscriptions, server/agent (MCP) access acting as the user, and deletes. Admin/service keys bypass it: keep them out of agent-facing code.
- **Realtime**: built-in beats hand-rolled. Check it respects authorization and its maturity (GA vs beta).
- **Offline / local-first**: matters for lists, field apps, mobile. Usually an add-on sync layer (e.g. PowerSync, ElectricSQL) unless the platform is local-first.
- **Auth**: managed login; social providers; passkeys. For AI/agent access, can it act as an **OAuth 2.1 authorization server for remote MCP** (PKCE, metadata discovery, client ID metadata docs or DCR)? If not, name the add-on.
- **Hosting fit**: where the web app, API, background jobs and MCP endpoint run; edge vs region; cold starts/scale-to-zero wake time.
- **Client SDKs**: web/PWA, React Native/Expo, native. For a deadline, a PWA first is usually enough.
- **Agent ecosystem**: official MCP server, agent skills/plugins, how fluently coding agents write it. This is now a real productivity factor.
- **Data model and queries**: relational (budgets, reports, joins) vs document/reactive. SQL keeps the most options open.
- **Maturity and vendor health**: GA status, changelog cadence, funding/acquisition news, EOL notices.
- **Lock-in and export**: standard Postgres dump vs proprietary export; self-host option; how much app code is vendor-specific (SDK calls, auth tokens, realtime APIs).
- **Cost**: see below.

## Free vs paid (opinionated)
- For a new product, **free matters**: start on a free tier when it covers real use, so the idea can be validated with zero carrying cost. Do not pay for scale you do not have.
- But read the free-tier traps: **project pausing after inactivity**, **scale-to-zero wake latency**, hard caps that fail requests instead of throttling, missing backups/point-in-time restore, no custom domains, limited log retention, fewer projects.
- Prefer a provider whose **paid tier on the same platform** is a clean step (same project, no migration) at a price you'd accept, so success does not force a move.
- **Upgrade triggers** (write them down at pick time): real users depend on it (backups/uptime matter), you hit a cap or pause hurts, you need a paid-only feature (PITR, SSO, branching, more projects), or support response matters. Upgrade on the same provider by default.
- **Migrate instead** when: the provider is EOL, acquired with a bad roadmap, pricing jumps beyond your ceiling, a deciding feature never ships, or lock-in is about to deepen.

## Migration checklist (when moving providers)
1. Inventory what is vendor-specific: data, auth users and password hashes, OAuth clients/tokens, storage objects, realtime channels, functions/cron, RLS/permission rules, env vars and secrets, webhooks, DNS/custom domains.
2. Pick the target with this same workflow; spike the riskiest piece (usually auth and authorization rules).
3. Data: schema + data export/import; verify row counts and checksums; plan for IDs and timestamps.
4. Auth: can users be migrated with their hashes and social links, or must they re-login? Re-issue MCP/OAuth client registrations; plan token invalidation.
5. Authorization: port rules and re-run the security test suite (e.g. secrecy tests) against the new stack before cutover.
6. Cutover plan: freeze or dual-write window, DNS/TTL, rollback path, communication to users.
7. After: monitor errors, then decommission the old project and rotate all secrets.

## Candidate catalog (names only; verify everything)
- Postgres platforms: Supabase, Neon, Nhost, Xata, AWS RDS/Aurora, Google Cloud SQL
- Reactive / local-first backends: Convex, InstantDB, Firebase/Firestore, PocketBase, Triplit, Jazz
- Edge platforms: Cloudflare (Workers, D1, Durable Objects, R2), Vercel, Netlify, Fly.io, Render, Railway
- Auth: Supabase Auth, Better Auth, Clerk, Auth0, WorkOS, Stytch, Firebase Auth
- Offline sync add-ons: PowerSync, ElectricSQL, Replicache/Zero
- Mobile: PWA, Expo/React Native, native

## Output
- Chat: a short verdict, the compact table, pick + runner-up, money path, spike list. Prose paragraphs short; bullets for facts.
- File: the decision record with every source URL and fetch date.
- Next step pointer: the per-stack skill to load for building, or an offer to create one.
