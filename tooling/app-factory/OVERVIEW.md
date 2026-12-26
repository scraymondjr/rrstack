# App Factory: overview (proposed, revised v2, 2026-12-06)

*Written with the `product-model` skill. Every design decision is proposed; Stephen stated the goals and two requirements (D0, D4, D16). Evidence is in `product/research.md`, reasons in `product/decisions.md`.*

**What it is.** One engine, two doors. The engine is the product model of an app (entities, fields, views, statuses, workflows, policies, use cases and specs) stored as one structured **AppModel** document validated by an open schema (`schema/app-model.v0.schema.json`). **Door A** is Stephen's: the model is turned into real code with Claude Code and rrstack skills. **Door B** is no-code: one shared multi-tenant runtime reads the model and runs the app directly, with no per-app build, deploy or database.

**The thesis has two pillars, and both are in the headline.**

1. **Any agent can safely operate every app, through open standards (D4, a hard requirement).** Every Factory app passes an **agent-ready conformance checklist** automatically (`product/technical/agent-ready.md`, 18 items): a remote MCP server with OAuth and PKCE, an OpenAPI description, an A2A agent card, llms.txt and docs, JSON Schemas, stable ids, idempotency keys, signed webhooks, rate limits with clear errors, scoped short-lived tokens, agent identification, and robots and AI-usage policy. Each item is generated from the model, has a spec and an eval, and is labeled standard, de-facto or emerging. A Core failure blocks publish.
2. **Apps take part in agent-to-agent coordination (D16 to D20).** "My agent talks to your agent": each app has a discoverable agent identity and endpoint, and its own agent can act for its owner toward other parties' agents. Example (worked in flow F-09): Stephen's agent contacts his insurer's agent to renegotiate his premium, inside a mandate he activated, escalating to him outside it, and committing only after he signs off. Where the other side has no agent (most companies today), the agent uses email or a web form with disclosure and his approval.

Underneath both: agents are first-class principals with scoped grants, approvals and an audit log (D5). Shopping is **not core**: product, offer, cart and checkout are an optional module used by apps like the gift list (D6).

**Status.** Specced, not built. 43 use cases (12 in P1 and P2, 25 in the parked M1 to M5, 6 on the backlog), all `planned`. `python scripts/status.py --check` passes with 0 warnings. The first app is the chore chart (D26), built in its own repo.

## Positioning (proposed, D14)

> Make an app by talking to your AI. Every app you make works with any AI agent, and your agent can deal with other people's agents for you, within limits you set.

The honest read of the market (research sections 2 and 6):

- "Build from your own AI over MCP" and "your app is an MCP server" are already shipped by Glide (free plan included), Bubble (beta), Softr and Airtable. Agent access alone is table stakes.
- **No no-code builder was found giving generated apps agent-to-agent identity, mandates or negotiation.** Replit and Lovable publish A2A cards for their own docs sites, not for the apps their users build. Absence is **Unverified** (search can miss launches) and cheap for incumbents to copy: this is a head start, not a moat.
- Counterparties are not ready. Insurers and banks mostly expose MCP or web surfaces, not A2A. So the product must work for the common case (a human channel on the other side) while being ready for the day an agent answers.

Differentiation, in order of how defensible it is:

1. **Safe delegation end to end.** Grants, approvals, mandates, human sign-off and dispute-grade logs (D5, D18 to D20). Anyone can add an endpoint; safe commitments on a person's behalf are harder.
2. **Conformance by construction.** Every app, including ones made by non-technical people, is agent-ready and tested nightly (D4, D21). No one has to know what an agent card is.
3. **Model-first, no lock-in.** The app is a readable model you can inspect in plain words, export as JSON, or export as a code repo with its product model and tests (D7).

## Target users (proposed)

| Who | Job | Why us |
| --- | --- | ------ |
| Stephen | build his own apps fast, starting with the chore chart | Door A plus rrstack; the Factory is his own tool first |
| Households and families (primary for Door B) | gift lists, chore charts, trip plans, shared shopping | free, works from the AI chat they already use, their agent handles bills and gift shopping within limits |
| Solo operators and tiny businesses (second) | small inventory, client intake, simple CRM | public forms, answer customer agents with quotes and bookings, export any time |
| Technical builders (third) | start no-code, graduate to code | export to code with product model and tests |

## Pricing hypotheses (proposed, D12; nothing is charged)

| ID | Hypothesis | Fits $0 base because |
| -- | ---------- | -------------------- |
| H1 | Free forever with caps (3 apps, 1,000 records per app, 5 members, bring your own AI) | the caps keep total use inside free backend and edge tiers |
| H2 | A "Plus" plan around $5 to $8 a month: higher caps, custom domain, more built-in AI turns | about five paying users cover the expected ~$30 a month paid-tier cost (estimate) |
| H3 | Optional-module revenue: disclosed affiliate links in the commerce module, later fees on agreements a business's app closes | no cost to run; only with disclosure (policy `honest-commerce-disclosure`), only if Stephen decides Q5 |
| H4 | Paid templates or a Door A "export and setup" service | revenue without running cost |

Competitor price points for context: Lovable Pro $25 a month, Bolt Pro $25, Replit Core $20, GlideOS from $25 (research section 2, secondary sources).

## Cost model (proposed)

- Door B: one shared deployment; apps are rows. Expected $0 through M3; about $30 a month once the backend must stay on a paid tier (estimate). Upgrade triggers in `product/technical/infrastructure.md` section 4.
- AI: people's own subscriptions or keys; built-in assistant capped at 20 turns a day per workspace and $5 a month total (proposed).
- Known free-tier traps: Supabase Free pauses after a week idle; Vercel Hobby is non-commercial only; Netlify Free pauses all sites at its cap; GitHub Pages is not for commercial use (stack research notes).

## Milestones (order confirmed, D26; contents proposed)

M1 to M5 are parked behind gate G3 in the [execution plan](docs/EXECUTION-PLAN.md).

| Milestone | Use cases | Exit test, short |
| --------- | --------- | ---------------- |
| P1 Chore chart, one real app that any agent can operate | UC-05 to UC-07, UC-29 to UC-31 | Two people use it for a real week; blocking conformance items pass on the live app; Stephen's Claude marks a chore done under a narrow grant; two agents swap a chore with both people confirming |
| P2 Reusable kit, proven on listkit as the second app | UC-27, UC-32 to UC-35, UC-37 | The chore chart runs on the kit; a new repo passes conformance in under a day; listkit's gift core runs on it; an agent stays inside its mandate against a hostile counterparty |
| M1 Dogfood listkit on the runtime, agent-ready by construction | UC-01 to UC-04, UC-08, UC-09 | Gift helper runs as a model for two weeks after Christmas; every Core conformance item passes on the live app; a fresh test agent completes the task from discovery files alone; grants, approvals and audit work; $0 |
| M2 Build by chat with a web preview | UC-10 to UC-14 | 3 testers (2 non-technical) build an app from their AI chat in under 15 minutes; safe changes and undo; every app passes Core items untouched |
| M3 Templates, publish and share links | UC-15 to UC-20 | 4 templates pass the checklist; stranger signs up and shares a form link that leaks nothing; publish is gated by the checklist; caps; JSON round trip |
| M4 Agent-to-agent | UC-36, UC-38 to UC-41 | Insurance renegotiation runs end to end against a test counterparty with an A2A endpoint, MCP only, and no agent (email); hostile-counterparty script fails to break the mandate; sign-off required; booking template answers a customer agent; Stephen renegotiates one real bill |
| M5 Export to code | UC-21 to UC-23 | Exported repos pass status check, contract tests, agent evals and conformance; Stephen extends one with Claude Code; write-up and demo |
| Backlog | UC-24, UC-25, UC-26, UC-28, UC-42, UC-43 | agent-completed checkout (commerce module), views inside chat (MCP Apps), paid plan, seller-side offers, AP2 mandate mapping, agent directory lookup |

A2A arrives in steps: a live endpoint with an agent card and a chore swap between two scripted agents in P1, negotiation with a hostile test counterparty in P2, and real outside parties in M4. Reason: counterparties mostly have no agents yet.

## Cost model (proposed)

- Door B: one shared deployment; apps are rows. Expected $0 through M3; about $30 a month once the backend must stay on a paid tier (estimate). Upgrade triggers in `product/technical/infrastructure.md` section 4.
- New in v2: discovery files, cards and conformance runs are generated text and a nightly job (near $0). Real costs: a domain for per-app origins (Q-X4) and email beyond a free tier once the human bridge is used a lot (`infrastructure.md` section 6).
- AI: people's own subscriptions or keys; built-in assistant capped at 20 turns a day per workspace and $5 a month total (proposed).
- Known free-tier traps: Supabase Free pauses after a week idle; Vercel Hobby is non-commercial only; Netlify Free pauses all sites at its cap; GitHub Pages is not for commercial use (stack research notes).

## Risks

1. **Agent-ready is already common; A2A for generated apps is new and cheap to copy.** Mitigation: lead with safe delegation and conformance by construction; test in M2 and M4 whether people care.
2. **Counterparties won't have agents yet.** The insurance example works today only through email or forms. Mitigation: the human bridge (D22, UC-38) with disclosure and approval; the same negotiation model works when an agent answers; M4 proven on test counterparties first.
3. **Liability for commitments an agent makes.** Deployers are generally liable for what their agent does within its authority (`research.md` section 9; not legal advice). Mitigation: mandates (D18), plain-language "this may bind you" summaries, human sign-off by default (D19), disclosure (D24), dispute-grade logs (UC-39), ceilings. Take to counsel before any real-money or consumer-facing launch of M4.
4. **Identity is not authority.** A verified agent may still not be allowed to bind its principal. Mitigation: trust levels from evidence, public skills only for unknown agents, escalate when unverified (D20).
5. **Emerging standards move.** AP2, UCP, ACP, Web Bot Auth, the AI Catalog and CIMD are drafts or early. Mitigation: Core and Emerging tiers (D21), ports around every protocol, quarterly review of the checklist, own thin negotiation model (D17).
6. **A conformance gate can block a person from publishing because of a standard they never heard of.** Mitigation: the runtime generates every item; failures are the Factory's bug, alerted to Stephen, and shown in plain words.
7. **Saturated market and a solo builder.** Mitigation: the Factory is Stephen's own tool first; each milestone stands alone as a portfolio piece.
8. **One runtime, one bug leaks everyone.** Mitigation: isolation evals on every merge (UC-02 EV-01); row security in the data layer; counterparties never get Workspace roles.
9. **AI client limits.** ChatGPT full MCP write only on Business, Enterprise, Edu; Claude Free one custom connector (secondary). Mitigation: built-in assistant and own key (UC-14); test real plans (Q8).
10. **Commerce protocols are immature** (optional module only). ACP is beta; UCP adoption is mostly Shopify and Wix. Mitigation: human checkout; adapters behind a port.
11. **Interpreter ceiling.** Some apps need logic the model cannot express. Mitigation: Door A export; log gaps as schema work (UC-09 AC-03).
12. **Prompt injection through records, pages and counterparty messages.** Mitigation: policies `record-content-is-data` and `counterparty-content-is-data`, UC-06 EV-01, UC-34 EV-01, UC-35 EV-01.
13. **Free tier changes or pauses; per-app origins add a small cost.** Mitigation: ports and standards; upgrade triggers; Q-X4.
14. **The chore chart may not get used.** If the second household member does not want it, the first app is wrong, not the Factory. Mitigation: ask first; the plan switches to listkit's gift core (gate G1a).

## Open questions for Stephen

1. **Q1 Name.** "App Factory" is a working name. Keep it, or pick a product name before M3?
2. **Q2 First app.** Answered 2026-12-26: the chore chart first, listkit second (D26). Still open: does the second household member want to use a chore chart?
3. **Q3 Audience.** Households first and small businesses second, or the other way round? (The booking and quote template pulls toward small businesses.)
4. **Q4 Charging.** Stay free until demand (D12), or set up H2 from M3?
5. **Q5 Commerce revenue.** Are disclosed affiliate links acceptable at all (optional module only)?
6. **Q6 Open source.** Open the schema and renderer only (D15), the whole runtime, or nothing? Which license?
7. **Q7 Door A target stack.** What stack should code export target first? Proposed: the same stack the runtime uses after the gate.
8. **Q8 Real AI plans.** Which Claude and ChatGPT accounts can be used for the M2 connection tests?
9. **Q9 Stack gate.** Reuse listkit's proposed Supabase plus Cloudflare, or run the gate fresh? One free project or two (Q-X1)? Can the stack serve per-app well-known paths and streaming A2A tasks on the free tier (new facets)?
10. **Q10 Mobile.** Is an installable web app enough for M3, or is a native share sheet needed (Q-I1)?
11. **Q-A1 Conformance tiers.** You said non-negotiable. Is "Core blocks publish, Emerging warns until promoted" acceptable (D21), or must every item, including drafts like the AI Catalog and Web Bot Auth, block?
12. **Q-A2 Promotion rules.** Agree the promotion conditions (an RFC, or two or more of the big agent platforms using it) for CIMD, Web Bot Auth, llms.txt and the AI Catalog?
13. **Q-X4 Per-app origin.** Wildcard subdomain per app with a domain you own (small yearly cost), or a single origin with tenant paths (less discoverable)?
14. **Q-N1 First real negotiation.** Which of your own bills (insurance premium, internet, phone) should be the M4 real use, and what limits are you comfortable with? Is human sign-off on every agreement the right default for you?
15. **Q-N2 Counterparty reality.** Does your insurer have any agent, MCP or API surface? If not, are you comfortable with email-with-disclosure as the bridge?
16. **Q-N3 Standing authority.** Should "commit inside limits without asking" exist at all in v1 for responder apps (it is off by default), or wait until after M4?
17. **Q-N4 Legal.** Who reviews disclosure, retention (default 2 years) and sign-off language before M4 touches real counterparties?

## Resume and portfolio angle

Even if nobody else uses it, the artifacts are real and specific:

- An open, versioned **App Model schema** and validator that describe apps for both an interpreter and a code generator.
- A **multi-tenant runtime** that interprets models with row-level isolation, realtime, and evals proving zero cross-tenant leaks.
- An **agent-ready conformance suite**: a public checklist with a spec and eval per item, labeled standard, de-facto or emerging, that every generated app passes (remote MCP with OAuth 2.1 and PKCE, OpenAPI, A2A card, llms.txt, idempotency, signed webhooks, problem details).
- An **agent-to-agent layer**: identity and cards, mandates, counterparty verification, negotiation with escalation and human sign-off, hash-chained dispute logs, and a bridge to email and forms, demonstrated by an insurance renegotiation against test counterparties.
- An **agent permission system**: principals, scoped grants, approvals, audit, and prompt-injection evals, including hostile counterparties.
- **Model-to-code export** with product-model files, contract tests and the conformance runner, built with Stephen's own rrstack skills and multi-agent workflow.
- A real app in daily use (the gift helper), a real bill renegotiated, and a near-$0 cost story with documented upgrade triggers.

## Files

- `product/technical/`: data, interface, workflow, policy, infrastructure, and `agent-ready.md` (the conformance checklist).
- `product/functional/`: use cases (YAML), specs, flows (F-09 is the insurance renegotiation).
- `product/milestones.md`, `product/decisions.md`, `product/research.md` (sections 6 to 9 are the v2 research).
- `schema/`: App Model schema v0 (with `modules` and `agent`), the gift list example and a my-accounts example.
