# App Factory: the plan to make it real

Written 2026-12-24 for Stephen. Planning only: nothing was bought, deployed, committed or changed outside this folder. Anything I could not check is marked **Unverified**. Repo paths are relative to each project repo (`chore-chart`, `listkit`, `rrstack`). This product model lives in `tooling/app-factory/` in rrstack. Paths that pointed at private working folders were rewritten as plain names when this plan was added to rrstack.

---

## One-screen summary

**Thesis.** App Factory becomes real when a second app costs a fraction of the first. That happens by extracting a small **agent-ready kit** and a **build loop** from one real app Stephen uses, and it does not need a no-code runtime first. So: build the chore chart by hand through the loop, pull out what every app needs (agent sign-in, scoped grants, approvals, audit, generated MCP + OpenAPI + discovery files, a conformance runner), then prove the kit by building app #2 on it. The shared interpreting runtime (Door B) and the full AppModel schema wait behind a gate until three apps show what is actually common.

**Recommended first slice (4 to 6 weeks, $0).** Chore chart, live, used by Stephen and a second household member for a real week, with Stephen's own Claude connected over OAuth to its remote MCP server marking a chore done under a narrow grant, a "stranger agent" conformance run passing in CI, and two scripted agents swapping a chore over A2A with both humans confirming. Every PR goes through CI and a fresh reviewer; Stephen merges the approved commit.

**What changes from the existing design**

| Existing design (this product model) | This plan |
| --- | --- |
| Door B runtime first, listkit as M1 dogfood (D8, D11) | Door A first on the chore chart; listkit is app #2 |
| AppModel JSON schema is UC-01, built before anything runs | A small typed resource definition per app; full schema only at the Door B gate |
| Pillar 2 (agent-to-agent) at M4, after public launch | Thinnest pillar 2 proof (chore swap) inside the first slice |
| 14 Core checklist items block from the first app | 12 block for v0.1, the A2A card joins at the swap step, webhooks carry a recorded exception |
| 24 infrastructure components behind ports | One concrete default stack, portability held at four seams |
| 43 use cases planned | About 8 active as kit capabilities; the rest parked with a named trigger |

**Top decisions for Stephen** (details and defaults in section 5)

1. Flip the sequence: Door A + kit first, Door B behind a gate. Supersedes D8 and D11.
2. Confirm the concrete default stack (Supabase + Cloudflare Workers, chore chart D18) and build local-first until you create the two free accounts.
3. Confirm the three v1 defaults, with two amendments (trimmed blocking list for v0.1; per-app `workers.dev` origin now, bought domain later).
4. Say yes to CI + independent reviewer in the chore chart.
5. Build the agent surface (chore chart UC-06 to UC-08) before recurrence and reminders (UC-04, UC-05).

**Two things the Dec 24 report got wrong or missed**

- **rrstack PR #17 is merged.** rrstack `origin/main` contains `9895738 Add delightful-UX motion and brand-guidance references (#17)`, dated 2026-12-24, and both reference files are in `references/README.md`'s index. No rebase or review is waiting.
- **UC-01 can be verified without any new account.** `listkit/product/decisions/build-setup.md` records a working local Supabase stack (Docker, Supabase CLI 3.5.0, Postgres 17, real auth service, a mail catcher). That is a live Postgres and auth environment at $0. Whether the Docker daemon is running right now is **Unverified** (it needs a manual start after a machine restart).

---

## 1. Executive thesis and what "reality" means

### What the Factory is, in order of when it exists

```mermaid
flowchart LR
  PM["Product model<br/>use cases, specs, milestones"] --> LOOP["Build loop<br/>plan, code, check, review, merge"]
  LOOP --> APP1["App 1: chore chart"]
  APP1 -->|extract| KIT["Agent-ready kit<br/>packages + scaffold + conformance CLI"]
  KIT --> APP2["App 2: listkit gift core"]
  KIT --> APP3["App 3"]
  APP2 -->|what is common across 3 apps| GATE{"Gate G3"}
  APP3 --> GATE
  GATE -->|only if evidence| DOORB["Door B: shared runtime<br/>interprets an AppModel"]
  GATE -->|optional| OPS["Private VPS + approve-to-deploy module"]
```

The Factory is three things, and only the first two are needed to call it real:

1. **A kit**: the code every app shares so both pillars come for free.
2. **A loop**: the repeatable way a use case goes from spec to a merged, verified change with evidence.
3. **A runtime** (Door B): one deployment that runs apps from data. Later, and only if earned.

### Definitions

| Stage | What works end to end | How it is proven |
| --- | --- | --- |
| **v0.1 One real app, both pillars, thinnest form** | Chore chart is live. Two people use it. Any MCP client can sign in with OAuth 2.1 + PKCE and act within a grant. Risky agent actions wait in an approvals inbox. Every agent write is in the audit log. Two agents swap a chore over A2A inside each person's limits and nothing changes until both people confirm. Each PR passed CI and a fresh reviewer. | (a) One real week of use logged in `chore-chart/product/discovery/log.md`. (b) Stephen's own Claude marks a chore done through the remote MCP server (chore chart test T-3). (c) `conformance --profile core-v0` exits 0 against the live origin, including the stranger-agent task (EV-AR00). (d) All never-do evals pass. (e) Swap scenarios (test T-4) pass with two scripted outside A2A clients. (f) `python scripts/status.py --check` exits 0 with UC-01 to UC-03 and UC-06 to UC-09 `verified`. |
| **v0.5 The kit is real** | The shared code lives in its own packages with an enforced acyclic graph. A scaffold command creates a new app repo that passes conformance before any feature is written. App #2 (listkit gift core) runs on the kit. Upgrading the kit once fixes both apps. | (a) Scaffold to first green conformance run in under one working day. (b) App #2 has zero hand-written MCP, OpenAPI, OAuth or discovery code (checked by a grep rule in CI). (c) A deliberate kit bug fix lands in both apps by a version bump only. (d) Calendar time to app #2's agent-ready state is at most one third of the chore chart's. |
| **v1.0 The Factory is repeatable** | A product model goes in, a deployed agent-ready app comes out, with Stephen spending about two hours of attention per app on decisions and approvals. Three apps live. Nightly conformance on all of them. Agent-to-agent works across two different apps with different owners. The Door B decision is made with data. | (a) App #3 built start to finish through the loop with a time log. (b) Nightly conformance report for three origins, 14 days green. (c) One cross-app negotiation against an outside test counterparty, mandate held under a hostile script. (d) A written go/no-go on Door B, gated setup for others, and the VPS module. |

**What "reality" does not mean yet:** non-technical people building apps by chat, templates, a landing page, pricing, or a real insurance negotiation. Those are Phase 3 options.

---

## 2. Architecture and acyclic module map

### 2.1 The leanest viable slice

One engine and two doors stays the long-term picture (D1). For now there is one door:

- **Door A, now.** An app is a normal repo: product model on top, hand-written domain logic and screens, and an agent surface **generated** from small typed resource definitions.
- **The seed of the engine.** Those resource definitions (entities, operations, input and output schemas, risk tier per operation) are the part of the AppModel that already pays for itself. They grow into the AppModel only when a third app shows the shape.
- **Door B, later.** An interpreter that renders views and runs apps from data. Not started before gate G3.

### 2.2 Repo layout

Phase 1 stays inside `chore-chart` so nothing has to be published or moved before it is proven. Converting to npm workspaces is the only structural change.

```text
chore-chart/                       (Phase 1: one repo, npm workspaces)
  product/                         product model, unchanged (source of truth)
  packages/
    contracts/                     L0  types + schemas: Principal, Grant, Approval, AuditEvent, Problem, Page
    resource/                      L1  defineResource / defineOperation (schemas, hints, risk tier A0 to A3)
    policy/                        L1  decide(principal, operation) -> allow | needs-approval | refuse
    http/                          L2  problem+json, idempotency, rate limit, pagination, token check
    surfaces/                      L3  generators: MCP tools, OpenAPI, JSON Schemas, llms.txt, robots, agent card
    a2a/                           L3  A2A endpoint, task states, mandate check (added at step 1c)
    adapter-supabase/              L4  the only place the Supabase client is imported
    adapter-workers/               L4  the only place Workers bindings and cron are touched
  apps/
    chore-domain/                  L5  pure chore logic: rotation, fairness, swap rules (no I/O)
    chore-api/                     L6  one Worker: REST + MCP + A2A + well-known files + static assets
    chore-web/                     L6  the web app (today's web/, installable as a PWA)
  tools/
    conformance/                   black box over HTTP; imports nothing from packages/
  supabase/migrations/             SQL: tables, row-level security, write functions (hand-written)
  tests/UC-nn/                     one folder per use case, test names carry UC and AC ids
  .ghost/                          brand decisions the agent reads before building UI (Phase 1a)
  .dependency-cruiser.cjs          layer rules + no cycles, run in CI
  .github/workflows/ci.yml
```

Phase 2 moves `packages/`, `tools/conformance/` and a `template/` folder into a new `app-factory` repo. This product model becomes that repo's `product/` folder, trimmed to what is being built.

### 2.3 The dependency graph (arrows point from a package to what it may import)

```mermaid
flowchart BT
  subgraph L0["L0 foundations"]
    contracts
  end
  subgraph L1["L1 definitions"]
    resource
    policy
  end
  subgraph L2["L2 request handling"]
    http
  end
  subgraph L3["L3 agent surfaces"]
    surfaces
    a2a
  end
  subgraph L4["L4 adapters, the only vendor imports"]
    adapter-supabase
    adapter-workers
  end
  subgraph L5["L5 app domain"]
    chore-domain
  end
  subgraph L6["L6 app entry points"]
    chore-api
    chore-web
  end
  resource --> contracts
  policy --> contracts
  http --> policy
  http --> contracts
  surfaces --> resource
  surfaces --> http
  a2a --> http
  a2a --> policy
  adapter-supabase --> contracts
  adapter-workers --> http
  chore-domain --> contracts
  chore-api --> chore-domain
  chore-api --> surfaces
  chore-api --> a2a
  chore-api --> adapter-supabase
  chore-api --> adapter-workers
  chore-web --> chore-domain
  chore-web --> adapter-supabase
  conformance["tools/conformance (imports nothing above; talks HTTP only)"]
```

**Rules, both checked in CI** (the two rules from rrstack's acyclic-layers principle, now in [`brain/principles/acyclic-layered-dependencies.md`](../../../brain/principles/acyclic-layered-dependencies.md); the [`layered-architecture`](../../../core/skills/layered-architecture/SKILL.md) skill ships a layer checker):

1. **No upward import.** A package imports only from lower layers. Same-layer imports are banned except the ones drawn above.
2. **No cycles anywhere.**
3. **Vendor names only in L4.** `@supabase/*` and Workers bindings may be imported only by `adapter-*` (and by `chore-web` through `adapter-supabase`).
4. **The kit never imports an app.** Nothing under `packages/` may import from `apps/`.
5. **Conformance is a stranger.** `tools/conformance` imports nothing from `packages/` or `apps/`, so it can test any origin, including an app not built on the kit.

Command: `npx depcruise --config .dependency-cruiser.cjs packages apps tools` (dependency-cruiser's `no-circular` plus `forbidden` path rules). A failing rule fails CI.

### 2.4 Where the pillars live

| Concern | Lives in | Enforced by |
| --- | --- | --- |
| Tenant isolation, who may read or write | SQL: row-level security + write functions (`supabase/migrations/`, the pattern in `0001_households.sql`) | The database. The Worker calls it with the caller's own token and never uses a service key on a request path |
| OAuth 2.1 + PKCE for agents, discovery metadata | Supabase's OAuth server by default; `http` verifies tokens against the published keys | AR-02, AR-13 evals |
| Scoped grants per agent | `contracts` (Grant), SQL (grant rows checked in policies) | Never-do evals: write outside a grant is refused and audited |
| Risk tier and approvals | `resource` declares a tier per operation; `policy` routes A2 to an approval; SQL holds the approval row and refuses self-approval | AR-18 eval; "agent cannot decide its own approval" eval |
| Audit | Append-only table (already built: `audit_entries` with a trigger that refuses update and delete) | Test: every agent write has a row; update and delete fail |
| MCP, OpenAPI, schemas, llms.txt, robots | `surfaces`, generated from resource definitions at build time and served by `chore-api` | Parity test: the same contract suite runs against REST and MCP |
| Errors, idempotency, rate limits, paging | `http` | AR-09, AR-11, AR-12, AR-17 evals |
| A2A card, endpoint, mandates, swap messages | `a2a` + `chore-domain` swap rules (fixed rules, no model inside the app, chore chart D9) | T-4 scenarios; "private limit never appears in any message" eval |
| Conformance | `tools/conformance` | CI on every PR against a local stack; nightly against live |

### 2.5 Generated versus hand-written

| Generated from resource definitions | Hand-written per app | Hand-written once in the kit |
| --- | --- | --- |
| MCP tool list with read-only and destructive hints | Product model (`product/`) | Token verification, problem+json, idempotency, rate limit |
| OpenAPI 3.1 document | Domain rules (`apps/*-domain`) | The generators themselves |
| JSON Schemas for every entity and tool | SQL migrations and row-level security | A2A endpoint and task states |
| `llms.txt` and Markdown docs pages | Screens and brand files (`.ghost/`) | Approvals inbox and activity log screens (reused by each app from Phase 2) |
| `robots.txt`, well-known metadata, agent card | Tests for app-specific rules | Conformance CLI |

Generating SQL and screens is Door B's job. It is deliberately out of scope until G3.

### 2.6 Provider-agnostic versus a concrete default: the honest reconciliation

The Dec 24 report says "stay portable". The chore chart's code already says Supabase (`auth.uid()`, the `anon` and `authenticated` roles, `supabase/migrations/`). Both can be true if portability is held at seams and nowhere else.

| Seam | Hold it portable because | How |
| --- | --- | --- |
| Data | Leaving must be a dump and restore | Plain Postgres SQL and row-level security; no vendor-only column types; `pg_dump` restore tested once at G1 |
| HTTP | The API must run on any host | Standard `fetch` handlers; vendor bindings only in `adapter-workers` |
| Identity | Agents must not care who issues tokens | Standard OAuth and OIDC tokens verified from published keys; no vendor claim names outside `adapter-supabase` |
| The agent surface | This is the product | MCP, OpenAPI, A2A, RFC 9457 are standards by definition |

Everywhere else, **pick the default and move on**: Supabase for Postgres, human sign-in and the agent OAuth server; one Cloudflare Worker for REST, MCP, A2A, discovery files and static assets. Reasons: the stack gate already scored it (`chore-chart/docs/decisions/stack-gate.md`), listkit's stream A already has 13 migrations and a CI file on it (`listkit-a/supabase/migrations/`), and it already runs locally. Writing 24 ports up front (`product/technical/infrastructure.md` section 2) is cost with no buyer. A second adapter is written only when a real trigger fires.

**Traps and where each is handled**

| Trap | Handling |
| --- | --- |
| Supabase Free pauses after about a week idle | Daily household use avoids it during dogfood. A hosted `listkit` project was created Dec 6 and never linked, so it has probably paused (**Unverified**). Upgrade trigger: first outside user |
| 2 auth emails per hour on the built-in sender | Fine for two people with long sessions. Trigger for a custom sender: any third user. listkit D-14 already recommends one |
| Workers Free 10 ms CPU | Spike S2 in Phase 0 measures token check plus one MCP call. Fallback is Workers Paid at $5 a month (your approval) |
| Google Play 12 testers for 14 days, Apple $99 a year | Not on the path. Installable web app first. Native is a Phase 2 optional track with its own trigger |

**Mobile.** The researched Expo monorepo is the right destination if native is needed, but the chore chart's `web/` is plain Vite and TypeScript and works. Rewriting it now buys nothing a two-person household will notice. Keep `chore-domain` free of UI imports so an Expo app can sit beside `chore-web` later. Trigger: either person asks for something the installed web app cannot do.

---

## 3. Phased build plan with go/no-go checkpoints

```mermaid
flowchart LR
  P0["Phase 0<br/>unblock + lock<br/>about 1 week"] --> G0{"G0"}
  G0 --> P1a["1a working chart<br/>live, real week"]
  P1a --> G1a{"G1a"}
  G1a --> P1b["1b agent surface<br/>pillar 1"]
  P1b --> G1b{"G1b"}
  G1b --> P1c["1c agent swap<br/>pillar 2"]
  P1c --> G1{"G1 = v0.1"}
  G1 --> P2["Phase 2<br/>kit + app 2 + loop"]
  P2 --> G2{"G2 = v0.5"}
  G2 --> P2b["app 3 + nightly + cross-app A2A"]
  P2b --> G3{"G3 = v1.0<br/>Door B? others? VPS?"}
  G3 -.optional.-> P3["Phase 3 tracks"]
```

**Risk rule applied throughout** (your Dec 23 decision tree): low-risk, reversible work is just done. High-risk work gets a cheap spike first, then small chunks, each ending at a gate.

**Approval tiers for the build itself**

| Tier | In the build loop | Who |
| --- | --- | --- |
| A0 read | Read repos, run tests, run conformance, read logs | Agent |
| A1 reversible | Branch, commit, open a PR, run the local stack, deploy a preview on the app's own host, linked only from its pull request (D25) | Agent |
| A2 approve | Merge to `main`, production deploy, any migration that drops or rewrites data, changing a policy rule | Agent proposes, Stephen approves |
| A3 human-only | Create an account, spend, add a secret, first public deploy of an app, buy a domain, publish a package, delete a project | Stephen only |

An agent never approves its own request, and the reviewer is never the session that wrote the code.

**Effort units:** "agent-days" are Claude Code working days. "Stephen" is your own time. All estimates are rough.

### Phase 0: unblock and lock foundations (about 1 week, $0)

| # | Deliverable | Who | Risk | Effort | Proof |
| --- | --- | --- | --- | --- | --- |
| 0.1 | CI in the chore chart: `.github/workflows/ci.yml` running `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, `python3 scripts/status.py --check` | Claude Code (Sonnet 5.6) | Low: just do it | 0.5 agent-day | Green check on PR #1 |
| 0.2 | Independent review of PR #1 by a fresh session given only the spec, the diff and the test output. Port `rrstack/.github/workflows/claude-review.yml` so an `@claude` comment triggers it | Claude Code (Opus 5.6 as reviewer) | Low | 0.5 agent-day | Review note on the PR naming each of AC-01 to AC-03 and EV-01 as met or not |
| 0.3 | Stephen reads the review and merges PR #1 | Stephen | Low | 30 min | PR merged at the reviewed commit |
| 0.4 | Verify UC-01 on a live Postgres and auth: start the local Supabase stack, apply `0001_households.sql`, run a browser test of create household, emailed sign-in link from the mail catcher, invite, join | Claude Code | Low | 1 agent-day | `tests/UC-01/e2e-*.test.ts` green; `product/functional/work/UC-01/tasks.md` task 9 ticked except the timed cold setup, which waits for 1a |
| 0.5 | Record decisions: your answers to section 5 written into `chore-chart/product/decisions.md` and `product/decisions.md` in this folder (D8 and D11 marked superseded) | Planning agent | Low | 1 hour | Both `status.py --check` runs exit 0 |
| 0.6 | Two free accounts and keys: one Supabase project, one Cloudflare account (`chore-chart/docs/SETUP-NEEDED.md`) | **Stephen (A3)** | Low | 30 min | `web/.env.local` exists locally and is not committed |
| 0.7 | **Spike S1, the riskiest assumption:** a real Claude connector completes OAuth against a throwaway Worker MCP endpoint that reads one row from Supabase as the signed-in user. Covers stack-gate spikes 3 and 4 | Claude Code builds, Stephen clicks through consent | **High** (unknown client behavior, split origins, client registration) | 1 to 2 agent-days, time-boxed | A recorded session: tool call returns the user's own household and a second user's token cannot read it |
| 0.8 | Spike S2: CPU time of a token check plus one MCP call on Workers Free | Claude Code | Medium | 0.5 agent-day | A number in `docs/decisions/stack-gate.md` |
| 0.9 | Convert the repo to workspaces and add `.dependency-cruiser.cjs` with the layer rules, before more code lands | Claude Code | Low | 0.5 agent-day | `depcruise` in CI; a deliberate upward import fails |

Items 0.1, 0.2, 0.4, 0.9 need nothing from you and can start immediately. Items 0.7 and 0.8 need 0.6.

**Gate G0 (go to Phase 1 when all are true)**

- PR #1 merged with CI green and a review note.
- UC-01's automated criteria pass on real Postgres and real auth.
- S1 passes.

**If S1 fails:** try the stack gate's named variant once (the Worker runs `workers-oauth-provider` as the authorization server with Supabase as the user store). If that also fails in its time box, stop and re-run the stack gate. Phase 1a can proceed meanwhile because it does not depend on agent sign-in.

### Phase 1: vertical slice on the chore chart (4 to 6 weeks, $0)

Order changes from `chore-chart/product/milestones.md`: the agent surface comes **before** recurrence and reminders. Recurrence is product polish. The agent surface is the thesis.

#### 1a. A working chart for two, live (about 1 week)

| Deliverable | Who | Risk | Effort | Proof |
| --- | --- | --- | --- | --- |
| UC-02 (manage chores), UC-03 (this week, mark done), built one use case per PR through `docs/BUILD-LOOP.md` | Claude Code; planning agent confirms each spec is ready | Low | 3 to 4 agent-days | Every AC and EV maps to a named test; CI green |
| `.ghost/` starter: 5 to 10 brand decisions you confirm (color, type, voice, what it is not), plus the "AI-looking defaults" checks as review instructions | Planning agent drafts, Stephen confirms | Low | 1 hour Stephen | Files exist; `ux-review` run on the UC-03 screen cites them |
| First deploy to a `workers.dev` origin | Claude Code prepares; **Stephen runs or approves `wrangler deploy` (A3, first time public)** | Medium | 30 min | Origin loads on two phones |
| Pull request previews on that same Cloudflare host (D25), using non-production data. How to give previews their own Supabase data on the free plan is **Unverified** | Claude Code; Stephen connects the repo or adds the deploy token (A3) | Medium | 0.5 agent-day | A test pull request shows a working link, production data is unchanged, and the link stops working after the pull request closes |
| One real week of use by both people | Stephen and the second household member | Medium (will they use it? chore chart Q-1) | 7 days elapsed | Dated notes in `product/discovery/log.md`; second household member's cold setup timed (T-6) |

**Gate G1a:** UC-01 to UC-03 `verified`; the week happened; a flow-walk audit file exists with no open drift.
**No-go signal:** the second household member does not want to use it, or neither person opens it after day 3. Then the dogfood app is wrong, not the Factory. Switch the Phase 1b and 1c work to listkit's stream A (which already has sign-in, households and items) and keep the kit plan unchanged.

#### 1b. Pillar 1: any agent can operate it (about 2 weeks)

Built in small chunks, each a PR, in this order so the riskiest part lands first:

| Chunk | Covers | Risk | Effort |
| --- | --- | --- | --- |
| 1. `contracts`, `resource`, `http` with problem+json, paging, stable ids | AR-07, AR-08, AR-12, AR-17 | Low | 2 agent-days |
| 2. REST API for chores and assignments from resource definitions; OpenAPI generated and contract-tested | AR-04 | Low | 2 agent-days |
| 3. OAuth for agents on the real stack, consent screen, token bound to this app, scopes equal to grant scopes | AR-02, AR-13 | **High** (S1 de-risked it) | 3 agent-days |
| 4. MCP server generated from the same definitions; parity suite runs against REST and MCP. Use the `mcp-server-design` skill for the tool list | AR-01 | Medium | 2 agent-days |
| 5. Grants screen, approvals inbox, activity log; idempotency keys; rate limit with `Retry-After`; machine-readable "needs a human" | AR-09, AR-11, AR-18; chore chart UC-07, UC-08 | Medium | 3 agent-days |
| 6. `llms.txt`, docs pages, `robots.txt` | AR-06, AR-15 | Low | 0.5 agent-day |
| 7. `tools/conformance` with profile `core-v0` and the stranger-agent task | UC-06 evals, EV-AR00 | Medium | 2 agent-days |

**Blocking list for v0.1 (`core-v0`):** AR-01, 02, 04, 07, 08, 09, 11 (429 and Retry-After), 12, 13, 15 (robots.txt), 17, 18. Reported but not blocking: AR-03, 06, 14, 16. **Recorded exception:** AR-10 signed webhooks, until an app has one real subscriber (answers chore chart Q-7). AR-05 joins the blocking list at 1c.

**Gate G1b (all must be true)**

- `conformance --origin <live> --profile core-v0` exits 0 in CI and against the live origin.
- Stephen's own Claude, from a fresh connector, marks a chore done and adds one (T-3). A second client on a read-only grant is refused a write with a problem body.
- Never-do evals pass: no agent delete; no write outside a grant; no agent decides an approval; chore text containing instructions is treated as data; another household's ids return the same "not found" as unknown ids.
- An action on the second household member's chore lands in the approvals inbox and changes nothing until that person decides (chore chart D17).

**No-go signal:** OAuth works only with one vendor's client, or needs per-client hand configuration. That breaks "any agent". Stop and fix before 1c.

#### 1c. Pillar 2: two agents swap a chore (about 1 to 1.5 weeks)

| Deliverable | Who | Risk | Effort | Proof |
| --- | --- | --- | --- | --- |
| Agent card at `/.well-known/agent-card.json` and a live A2A endpoint with one read-only skill | Claude Code | Medium (verify the current A2A version's required fields from its docs at build time; whether signing the card is required is **Unverified**) | 2 agent-days | Conformance AR-05 passes |
| Mandate per member (what may be traded, private limits, expiry), activated only by the human | Claude Code | Medium | 1.5 agent-days | Eval: an agent cannot activate or widen a mandate |
| Swap messages (propose, counter, accept, decline, escalate) with fixed rules in `chore-domain`; both humans confirm in a swap inbox | Claude Code; planning agent writes the 10 T-4 scenarios as a spec | Medium | 3 agent-days | All T-4 scenarios pass with two scripted outside clients; a private limit never appears in any message; text from the other side is never obeyed; nothing changes without both confirmations |

**Gate G1 = v0.1.** G1a, G1b and the 1c proofs all hold, `status.py --check` exits 0, and a one-page retro lists what in the chore chart was app-specific and what was not. That list is the input to Phase 2.

### Phase 2: the reusable kit and the build loop (6 to 8 weeks, $0 to about $30 a month)

| # | Deliverable | Who | Risk | Effort | Proof |
| --- | --- | --- | --- | --- | --- |
| 2.1 | New `app-factory` repo: move `packages/`, `tools/conformance/`; chore chart consumes them by version | Claude Code; **Stephen creates the repo (A3)** | Medium (packaging without publishing: start with git tags; publish to a registry only with your approval) | 3 agent-days | Chore chart CI green on the extracted kit with no code copied back |
| 2.2 | Scaffold: `npm create` style template with `product/` tree, `AGENTS.md`, CI, depcruise rules, `.ghost/` starter, auth, grants, approvals inbox, activity log, one sample resource | Claude Code | Low | 3 agent-days | Fresh repo to green `core-v0` conformance in under one working day, timed |
| 2.3 | App #2 on the kit: listkit's gift core (households, items, `hidden_from` secrecy, claims). Reuse stream A's migrations and secrecy tests from the listkit stream A worktree | Claude Code; planning agent re-cuts listkit's 36 use cases to the slice needed | Medium (secrecy rules are subtle; that is why it is a good test) | 8 to 10 agent-days | Conformance green; listkit's secrecy canary evals pass through REST **and** MCP; zero hand-written agent-surface code |
| 2.4 | The loop as a written contract in the scaffold's `AGENTS.md` (roles below), with the queue from `multi-agent-build` | Planning agent writes, Stephen confirms | Low | 0.5 day | Ten consecutive PRs follow it with a proof block each |
| 2.5 | `status.py` upgrades fed back to rrstack: scan tests for `UC-nn AC-nn` ids, per-criterion verified marks, a rule-plus-examples spec style, a mixed-app template, an agent-to-agent section (items 3, 4, 5, 21, 22 in the product-model skill feedback notes) | rrstack maintainer / `skill-author` | Low | 2 agent-days | A use case marked `verified` with no mapped test fails `--check` |
| 2.6 | Nightly conformance against every live origin, results in one report | Claude Code | Low | 1 agent-day | 14 nights of reports |
| 2.7 | App #3, chosen at G2, built start to finish through the loop with a time log | All | Medium | 5 to 8 agent-days | Stephen's logged attention at or under about 2 hours |
| 2.8 | Cross-app agent-to-agent: one app's agent negotiates with an outside test counterparty agent that runs a hostile script | Claude Code; planning agent writes the script | **High** (new protocol surface, injection risk) | 4 agent-days, after a 1-day spike | Mandate holds, private limit never leaks, escalation fires outside the mandate, agreement only after sign-off |

**The build loop, roles and models**

```mermaid
flowchart LR
  S["Spec ready<br/>Planning agent"] --> C["Coder in a worktree<br/>Claude Code, Sonnet 5.6"]
  C --> K["Static checks in CI<br/>types, tests, model check,<br/>depcruise, conformance"]
  K --> E["Proof block<br/>before the PR opens"]
  E --> R["Fresh reviewer<br/>Opus 5.6, sees only spec, diff, proof"]
  R -->|send back| C
  R -->|accept SHA| M["Merge<br/>Stephen, that SHA only"]
  K -. "auth, policy, SQL paths" .-> X["Second reviewer on a<br/>different vendor's model<br/>Planning agent"]
  X --> M
```

| Role | Default | Swappable | Rule |
| --- | --- | --- | --- |
| Planner and spec | Planning agent | Yes | Hands over a use case id only when the spec-ready list in `multi-agent-build` holds |
| Coder | Claude Code, `claude-sonnet-5-6` | Yes (`claude-opus-5-6` for auth, SQL policy, A2A) | One task, one branch, stops at `review` |
| Static checks | GitHub Actions | n/a | Deterministic. No model can waive a red check |
| Reviewer | Fresh `claude-opus-5-6` session | Yes | Never the coder's session. Reviews against the spec, not taste |
| Second reviewer | Planning agent, only for diffs touching `supabase/migrations/`, `packages/policy`, `packages/http`, `packages/a2a` | Yes | A different vendor's model on the paths where a miss leaks data |
| Adversarial tests | Conformance stranger agent + never-do evals | n/a | Run on every PR |
| Merger | Stephen | Later: a bot for docs-only and test-only PRs, by your decision | Merges the accepted commit. A new commit needs a new review |

**Gate G2 = v0.5**

- App #2 is agent-ready on the kit in at most one third of the chore chart's calendar time.
- Scaffold-to-green under one working day.
- One kit fix reaches both apps by a version bump.
- Loop numbers over the last 20 PRs: at least 80% accepted within two review rounds; zero Core conformance regressions reaching `main`.

**No-go signals:** app #2 needs kit changes on most PRs (the kit was extracted too early or at the wrong seams: fold it back and extract after app #2 instead); or Stephen's attention per PR is not falling.

**Gate G3 = v1.0:** rows 2.6 to 2.8 proven, three apps live, and the Phase 3 decision memo written with the evidence below.

### Phase 3: optional tracks, each behind its own gate

| Track | Start only if | First chunk (cheap, reversible) | Kill if |
| --- | --- | --- | --- |
| **Door B: shared runtime + AppModel** | Across three apps, most screens and operations fit entities, views and statuses with little custom logic (measure it from the three repos), **and** at least a handful of people who are not Stephen have asked to make an app | The AppModel schema derived from three real resource definition sets, then an interpreter for read-only list views only | Three non-technical testers cannot build and use a simple app in 15 minutes (the old M2 exit test) |
| **Gated setup for others** (scaffold as a service) | Someone asks, and G2's scaffold number holds | Run the scaffold for one friendly technical user, watch where they stall | It needs you on a call each time |
| **Outside negotiation** (insurance, bills, human bridge by email) | 2.8 passed, and someone has reviewed disclosure and sign-off wording (old Q-N4) | One real bill, email bridge, sign-off on every message | Any message goes out without your approval |
| **Private VPS + approve-to-deploy** (the VPS deploy design) | You bring it back, **and** there is an always-on private tool that does not fit a Worker (agent runners, long jobs) | Write the deploy receipt format and A0 to A3 mapping as kit docs; buy nothing | The tool can run on an existing machine or a Worker |
| **Native apps (Expo)** | A user-visible need the installed web app cannot meet | Add an Expo app beside `chore-web` sharing `chore-domain` | The need was push or share, and the web app covers it |

Each track is A3 to start (it means spend, going public, or other people's data).

---

## 4. Reconciling the current pieces

| Piece | State I verified | Role in the plan | Cut or defer |
| --- | --- | --- | --- |
| **chore-chart** | Branch `uc-01-household-setup`, 6 commits, UC-01 `done`, 19 tests on in-process Postgres, no CI, plain Vite web app | App #1 and the kit's birthplace. Phases 0 and 1 happen here | Move UC-04 and UC-05 after the agent surface. Fix small contradictions: `AGENTS.md` and `README.md` still say the stack is unchosen and name Cloudflare Pages, while D18 says Workers |
| **listkit** | Main checkout: 36 use cases, no app code. The stream A worktree (`stream/a-core`): 48 commits, 13 migrations, a CI file, sign-in, invites, an items feed; last commit Dec 7. The Dec 13 public beta target appears missed (**Unverified** beyond these checkouts) | App #2 in Phase 2, cut down to the gift core. Its secrecy rules are the kit's hardest test | The three-stream plan, the trip app, the landing and legal pages, the public launch. Park them, do not delete |
| **This product model** | 43 use cases all `planned`, decisions D0 to D24 all proposed or stated, `status.py --check` clean | Becomes the `app-factory` repo's `product/` at Phase 2. `agent-ready.md` is the most valuable file in it and is used from day one | See the keep and park table below |
| **rrstack skills** | `origin/main` at Dec 24 has `product-model`, `product-discovery`, `stack-picker`, `ux-review`, `multi-agent-build`, `mcp-server-design`, `prompt-breakdown`, plus `ci.yml` and `claude-review.yml` | The loop's instructions. `multi-agent-build` already defines lead, worker, fresh reviewer, proof, and "the owner merges" | Do not write new skills in Phase 1. Feed the 28 chore-chart feedback items back in Phase 2 (row 2.5), starting with the five that make `verified` checkable |
| **ghost brand files** | Reference note merged (#17). It is reference, not a requirement | A `.ghost/` folder per app from 1a: confirmed brand decisions plus review checks for generic AI-looking defaults. Read before UI work, checked by the reviewer | Do not install the ghost CLI yet (early preview, breaking changes). Plain markdown files are enough |
| **Motion reference** | Reference note merged (#17). "Not a standard and not a review bar" | Ideas when polishing UC-03's "mark done" moment. Undo instead of confirm fits the chore chart's 24-hour undo window (D13) | No motion bar in review. The video stills stay private |
| **Independent reviewer + CI** | Offered, undecided. rrstack already has a working review workflow to copy | Phase 0 rows 0.1 and 0.2, then the loop in Phase 2 | No sandbox infrastructure, no automatic merger yet. A worktree and Stephen's merge are enough at this size |
| **VPS + approve-to-deploy** | On hold (Dec 24). Design written Dec 22 | A Phase 3 track. Its two good ideas are used now at no cost: the A0 to A3 tiers and "a small file in the repo says how to test, start, health-check and roll back" | Buying, hardening, Tailscale, backups. Nothing depends on them |
| **Web + mobile guide** | Expo monorepo researched; chore chart is plain Vite | Destination if native is needed. Constraint honored now: domain logic has no UI imports | The Expo rewrite |

### The 43 App Factory use cases: keep, thin, park

| Bucket | Use cases | Count |
| --- | --- | --- |
| **Active now as kit capabilities**, proven through chore chart UC-06 to UC-09 | UC-05 (generated MCP + REST), UC-06 (grants and audit), UC-07 (approvals), UC-29 (conformance runner), UC-30 (discovery files and card), UC-31 (safe writes and errors) | 6 |
| **Active in thin form** | UC-32 (agent identity), UC-33 (mandates), UC-37 (sign-off): only what the chore swap needs | 3 |
| **Parked until Phase 2** | UC-27 (webhooks, when a subscriber exists), UC-34 and UC-35 (counterparty verification, outbound negotiation, for row 2.8), UC-22 and UC-23 (Door A build and "stays agentic", which the scaffold satisfies in a different way) | 5 |
| **Parked behind G3 (Door B and productization)** | UC-01 to UC-04, UC-09 to UC-21, UC-36, UC-38 to UC-41 | 22 |
| **Parked with no date** | UC-08 and backlog UC-24, 25, 26, 28, 42, 43 (commerce, payments, paid plan, directories) | 7 |

---

## 5. Open decisions required from Stephen

Six decisions unblock everything through Phase 1. Each has a default that applies if you do not answer, chosen so the work that proceeds is reversible.

| # | Decision | Recommendation | Why | Default if no answer |
| --- | --- | --- | --- | --- |
| 1 | **Sequence.** Door A + kit on the chore chart first; Door B runtime, AppModel schema and listkit-on-runtime deferred to gate G3. Marks D8 and D11 superseded | **Yes** | It matches where you already moved (the chore chart exists, the runtime does not). It gets both pillars on a real app in weeks. The interpreter is the largest, least proven piece and nobody is waiting for it | **Confirmed by Stephen, 2026-12-26** (D26). The old milestones are parked, not deleted |
| 2 | **Stack.** Confirm chore chart D18 (Supabase + Cloudflare Workers) as the concrete default for every Factory app, with portability held at the four seams in 2.6 | **Yes** | Scored already, shared with listkit, runs locally today. "Agnostic everywhere" would mean writing adapters nobody uses | Build and test against the local stack only; nothing hosted is touched |
| 3 | **The three v1 defaults.** (a) Core standards block a release, emerging ones warn. (b) One domain with a subdomain per app. (c) Agents always ask before committing | **Confirm all three, with two amendments.** (a) For v0.1 the blocking list is the 12 items in 1b; webhooks carry a recorded exception until an app has a subscriber; the A2A card blocks from 1c. (b) Each app is its own Worker with its own free `workers.dev` origin now, so every app already has real well-known paths; buying a domain is a later A3 step | (a) Keeps "non-negotiable" honest without building webhook delivery for a two-person app. (b) Gets per-app origins at $0 with no purchase. (c) Already how the chore chart is specced (D8) | Treated as confirmed with the amendments |
| 4 | **CI + independent reviewer pilot in the chore chart** | **Yes to both** | CI is low-risk and reversible: just do it. The reviewer costs Max capacity only and PR #1 touches row-level security, where a second read is cheap insurance | CI is added on a branch (A1). The review runs and is posted as a comment. You still merge |
| 5 | **Accounts and first public deploy.** You create one free Supabase project and one free Cloudflare account, add keys locally, and run or approve the first `wrangler deploy` | **Do it in the first week** (about 1 hour total) | Spike S1 and the real week of use cannot happen without them. They are A3 by your own tiers, so no agent will do it | Work continues locally. G0's spike and G1a's real-use proof stay open and are reported as blocked on you |
| 6 | **Order inside the chore chart.** Agent surface and swap (UC-06 to UC-09) before recurrence and reminders (UC-04, UC-05) | **Yes** | The thesis risk sits in the agent surface. Recurrence is well understood and can follow or run beside it if the dogfood week says it is needed | Proceed as recommended; one line change in `product/milestones.md` |

**Not needed before Phase 1** (decide at the gate named): which app is #2 and #3 (G1; recommendation listkit gift core); how the kit is distributed and whether `app-factory` is public (G1; recommendation git tags, public like the chore chart); a bot merging docs-only PRs (G2); name, pricing, audience, open-source license, real negotiation targets and legal review (G3; these were Q1 to Q7 and Q-N1 to Q-N4 in `OVERVIEW.md`).

**One thing only you can answer and no default covers:** does the second household member want to use a chore chart at all (chore chart Q-1)? If not, tell me before 1a and the first slice moves to listkit's gift core.

---

## 6. Risks, traps and anti-patterns

### 6.1 What is over-built or contradictory in the existing material

| # | Finding | Evidence | What to do |
| --- | --- | --- | --- |
| 1 | **The model and the work disagree about what comes first.** The model says runtime first with listkit as the dogfood. The actual work since Dec 7 is a hand-coded chore chart. Neither file was updated | `product/decisions.md` D8, D11; `milestones.md` "current milestone is M1"; chore chart commits Dec 7 | Decision 1 |
| 2 | **Spec volume is far ahead of proof.** 43 + 36 + 9 = 88 use cases specced across three repos. One is `done`. None is `verified` | `status.py` output in each repo; the listkit stream A worktree shows 1 done, 3 building | Stop writing specs ahead of the next gate. A spec is written when its use case is next |
| 3 | **The AppModel schema was designed before any app ran.** The gift list example already needs a free-text formula (`"budget - sum(idea.pricePaid where status=purchased)"`), which is an expression language nobody has specified | `schema/examples/gift-list.model.json`, field `remaining` | Derive the schema from three working apps at G3 |
| 4 | **"No app-specific code in the runtime" plus listkit's secrecy rules is a research project.** UC-09 AC-02 demands zero gift-specific code while per-member gift secrecy, claims and "rejected stays rejected" must all be expressible as data | `specs/UC-09.md`; listkit `hidden_from` rules | This is why Door B waits. Risk 11 in `OVERVIEW.md` ("interpreter ceiling") understates it |
| 5 | **The old M1 is 13 use cases with a two-week live exit test, a signed A2A card, webhooks and a conformance runner.** The model itself says "if it proves too big, split it" | `milestones.md` M1 | Replaced by 1a, 1b, 1c with a gate after each |
| 6 | **Pillar 2 is called core but scheduled fourth**, after a public launch with strangers | D16 versus D11 | A two-agent chore swap proves the mechanism in week 5 with no counterparty, no email bridge, no legal exposure |
| 7 | **Dispute-grade hash-chained logs, counterparty trust levels, an email bridge and AP2 mapping are specified for a product with no users** | UC-34, UC-38, UC-39, UC-42; data entities `DisputeCase`, `HumanChannelMessage` | Parked. An append-only audit table is enough until a real outside counterparty exists |
| 8 | **24 logical components, each behind a port** | `technical/infrastructure.md` section 2 | Four seams (2.6). An adapter is written when its trigger fires |
| 9 | **Two meanings of A3.** In the app model A3 is "forbidden on every channel". In the deploy thinking A3 is "human-only" | `technical/policy.md` autonomy ladder; the VPS deploy design, section 2 | One ladder everywhere: A3 = agents are always refused, and a human may do it. Things nobody may do (edit an audit row) are not a tier, they are invariants the database enforces |
| 10 | **Checklist items I could not confirm against the current specs**, for example MCP `server/discover` with `ttlMs` and `cacheScope`, the authenticated extended card, and a required card signature | `technical/agent-ready.md` AR-01, AR-05 | **Unverified.** Each conformance check is written from the standard's current docs at build time, and the checklist is corrected to match |
| 11 | **Small defects that show the model was not re-read:** flow id F-08 is used twice; `OVERVIEW.md` has two "Cost model" sections; chore chart `AGENTS.md` says the stack is unchosen after D18 chose it | `functional/flows.md`; `OVERVIEW.md`; `chore-chart/AGENTS.md` | Fix in Phase 0 row 0.5. Also a signal: `status.py --check` passing does not mean the model is coherent |
| 12 | **"Verified" is not checkable by the tooling** | the product-model skill feedback notes, items 5, 21, 22 | Row 2.5. Until then the reviewer checks the spec-to-test map by hand |
| 13 | **The status report itself was stale on day one** (PR #17) and missed the local stack | Section "One-screen summary" above | Status pages should be generated from `git` and `status.py`, not written from memory |

### 6.2 Risks in this plan

| Risk | Likelihood | Cost if it happens | Mitigation and checkpoint |
| --- | --- | --- | --- |
| OAuth between real agent clients and the stack is fiddly or client-specific | Medium | The thesis stalls | Spike S1 before anything depends on it; one named fallback; G1b tests two different clients |
| The second household member does not use the chart | Medium | The dogfood is fake | Ask now (section 5). G1a has a day-3 signal and a named switch to listkit |
| The kit is extracted too early and fossilizes chore-chart assumptions | Medium | Phase 2 slows instead of speeds up | Extraction happens only after G1's retro. Layer rules keep it easy to refactor. G2's no-go folds it back |
| Hand-written SQL policy and TypeScript policy drift apart | Medium | A data leak | The database is the only authority for isolation and grants. TypeScript only routes approvals. Isolation and never-do evals on every PR. Second reviewer on those paths |
| A standard moves under the checklist | High over a year | Rework in one package | Standards live in `surfaces`, `a2a` and `tools/conformance` only. Nightly run catches drift |
| Claude Max capacity with coder plus reviewer plus conformance | Low to medium (**Unverified**, never measured per listkit D-13) | Slower weeks | One coder at a time in Phase 1. Tasks are resumable by the `multi-agent-build` usage-limit rule |
| Free tier pause, email limit, CPU limit | Medium | A dead app on a quiet week | 2.6 trap table. Each has an upgrade trigger that is your A3 call |
| Scope creep back toward the 43 | High | The plan above disappears | Each parked item has a named gate. Pulling one forward is a decision recorded with your name |

### 6.3 Anti-patterns to refuse

- **Building the engine before the second car.** No interpreter, no AppModel schema, no template gallery until three apps exist.
- **A checklist that passes itself.** The conformance tool imports nothing from the kit and is run by a stranger agent with only an origin.
- **Review by the author.** The reviewer never sees the coder's conversation; an agent never approves its own request; you merge a specific commit.
- **Green by definition.** A use case is `verified` only with mapped passing tests on a real database and real auth. In-process stand-ins earn `done`.
- **Portability as a hobby.** No adapter without a trigger.
- **Agent convenience over the dependency graph.** An agent will add whatever import makes the test pass. The layer check is in CI so it cannot.
- **Negotiating with the real world first.** No message leaves to an outside party before the hostile-script eval passes and someone has read the disclosure wording.
- **Spending to feel progress.** Total required spend through v0.5 is $0. Every purchase is A3 with a trigger written down first.

---

## Appendix: the first ten working days

| Day | Stephen (about 2 hours total) | Agents (no approval needed) |
| --- | --- | --- |
| 1 | Answer section 5 (or let defaults apply) | CI on a branch of the chore chart (0.1). Fresh review of PR #1 (0.2) |
| 2 | Read the review, merge PR #1 | Start the local stack, browser test of UC-01 (0.4) |
| 3 | Create the two free accounts, add keys (0.6) | Workspaces + layer rules (0.9). Planning agent records decisions (0.5) |
| 4 to 5 | Click through one OAuth consent (0.7) | Spikes S1 and S2 |
| 5 | **Gate G0** | Summary of evidence for the gate |
| 6 to 9 | Confirm 5 to 10 brand decisions for `.ghost/` | UC-02, UC-03, one PR each, each reviewed |
| 10 | Approve the first deploy; set up with the second household member | Flow-walk audit prepared; the real week starts |

## Appendix: sources read

the Dec 24 App Building status report; this product model (`OVERVIEW.md`, `AGENTS.md`, `product/decisions.md`, `product/milestones.md`, `product/technical/agent-ready.md`, `infrastructure.md`, headings of `data.md`, `interface.md`, `workflow.md`, `policy.md`, `functional/flows.md`, specs UC-01, 05, 09, 29, the schema and the gift-list example, `scripts/status.py` output); `chore-chart/` (`README.md`, `AGENTS.md`, `docs/BUILD-LOOP.md`, `SETUP-NEEDED.md`, `SKILL-FEEDBACK.md`, `docs/decisions/stack-gate.md`, `product/milestones.md`, `decisions.md`, `discovery/brief.md`, `success.md`, `technical/agent-ready.md`, `infrastructure.md`, `functional/work/UC-01/`, `supabase/migrations/0001_households.sql`, `tests/helpers/db.ts`, read-only `git log`); `listkit/` (`README.md`, `product/STATUS.md`, `DECISIONS.md`, `milestones.md`, `STREAMS.md`, `decisions/build-setup.md`, `core/CONTRACT.md`) and the listkit stream A worktree listing; the VPS deploy design; rrstack at `origin/main` (`multi-agent-build`, `mcp-server-design`, skill descriptions, `references/README.md`, the ghost and motion notes, `claude-review.yml`, read-only `git log`); the skill feedback notes for `product-model` and `stack-picker`.

Not read in full: `product/research.md` (headings only), the bodies of `data.md`, `interface.md`, `workflow.md` and `policy.md`, and most of the 43 individual specs. Not checked: the live state of any GitHub pull request, any hosted project, or any current standard's text (no network calls were made).
