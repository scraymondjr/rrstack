# Research

Evidence behind the App Factory design (2026-12-06, revised v2 after Stephen's clarified thesis: agent-to-agent commerce plus safe operability by any agent; shopping is an optional module). Labels: **Verified** (official docs or the vendor's own page read in this pass or in Stephen's wiki on 2026-12-05), **Secondary** (a third party summarizing), **Unverified** (not checked). Prices are as read on the dates shown and change often.

## 1. Reused from Stephen's wiki (verified 2026-12-05)

| Finding | Label | Source |
| ------- | ----- | ------ |
| Remote MCP uses OAuth 2.1; PKCE required; Client ID Metadata Documents preferred; Dynamic Client Registration deprecated in spec 2026-07-28 | Verified (as recorded) | `llm-wiki/topics/mcp-remote-auth.md` |
| Supabase: RLS covers REST, realtime and user-scoped MCP; gap on DELETE events; OAuth 2.1 server with MCP guide; Free: 500 MB DB, 50k MAU, 2 projects, pauses after 1 week idle; Pro from $25 a month | Verified | `llm-wiki/stacks/supabase.md` |
| Neon: Free 100 projects, scale to zero, no weekly pause; Managed Better Auth as OAuth server with CIMD; Realtime beta rejects RLS tables | Verified | `llm-wiki/stacks/neon.md` |
| Convex authorization is per function; its MCP package is alpha. InstantDB cloud signups closed; service ends 2027-08-31 | Verified | `llm-wiki/stacks/convex.md`, `stacks/instantdb.md` |
| ChatGPT: full MCP including write on Business, Enterprise, Edu; Pro read and fetch only per Help Center; OpenAI's pages conflict | Verified, with conflict Reported | `llm-wiki/topics/ai-client-mcp-write-access.md` |
| Vercel Hobby is personal or non-commercial only (Terms section 4); Cloudflare Pages free 500 builds a month, static requests unlimited, Workers Free 100,000 requests a day; Netlify Free pauses all sites at the credit cap; GitHub Pages not for commercial use | Verified | `llm-wiki/stacks/hosting.md` |
| No general way for a third-party planner app to place orders; handoff plus human-confirmed record is the launch path; Shopify Shop MCP is the best direct-buy path found | Verified (concept and Shop MCP) | `llm-wiki/topics/agentic-commerce.md` |

## 2. Competitive landscape (new in this pass, 2026-12-06)

| Product | What it does now | Agent support | Price shape | Label and source |
| ------- | ---------------- | ------------- | ----------- | ---------------- |
| Lovable | prompt to code web apps with hosting | builds with its own agent | Free 5 build credits a day up to 30 a month; Pro $25 a month for 100 credits; hosting and in-app AI draw on the same credits since Aug 2026 | Secondary: https://stackbinary.io/insights/lovable-bolt-replit-prototype-to-production-cost , https://dev.to/saasradarai/lovable-bolt-and-replit-in-2026-three-25-seats-and-three-different-meters-1b0a |
| Bolt | prompt to code | own agent | Free 1M tokens a month; Pro $25 a month for 10M tokens | Secondary: same sources |
| Replit | prompt to code with database, auth, deploys | own agent, 11 models | Core $20 a month; new-user free Starter closed Nov 2026 (3-day Core trial) | Secondary: https://tailkits.com/compare/lovable-vs-replit/ |
| Glide | GlideOS (Aug 2026), AI-first apps | Glide MCP "bring your own agent": your Claude or ChatGPT builds and edits apps; included on every plan including Free | GlideOS from $25 a month for 100 credits | Verified (vendor page): https://www.glideapps.com/byoa/llms.txt ; plans Secondary: https://startupstead.com/compare/bubble-vs-softr-vs-glide |
| Softr | portals and internal tools on your data | Softr MCP server for databases; "App as MCP" lets each app's users reach it from Claude or ChatGPT with their own permissions; Softr Agents | Free 5 app users; Pro $99 a month yearly (secondary) | Verified (vendor docs): https://docs.softr.io/mcp-server , https://docs.softr.io/apps/add-ai.md |
| Airtable | databases and interfaces | official MCP server, read and write, OAuth | per seat | Verified (vendor docs): https://support.airtable.com/docs/using-the-airtable-mcp-server |
| Bubble | full web and native mobile apps, visual editor | Agent 2; Bubble MCP (beta, Oct 2026) builds and edits apps from Claude Code, Codex, ChatGPT; uses CIMD; no request limits even on Free; does not use Bubble AI credits | AI credits on every plan | Verified (vendor pages): https://bubble.io/blog/agent-2/ , https://manual.bubble.io/help-guides/ai/bubble-mcp |

**What this means (revised v2).** "Build an app from your own AI over MCP" and "your app is an MCP server" are no longer differentiators: Glide, Bubble, Softr and Airtable all ship them, some on free plans. See section 6 for the A2A-specific check, which is the revised wedge question.

## 3. Agentic commerce protocols (optional module only; demoted in v2)

These matter only to apps that include the optional commerce module (gift list, small inventory). They are not the core thesis any more. Payment and mandate protocols that also matter to agent-to-agent commitments are in section 7.

| Protocol | Who | Status | What it means for the Factory | Label and source |
| -------- | --- | ------ | ----------------------------- | ---------------- |
| UCP (Universal Commerce Protocol) | Google and Shopify; Tech Council adds Amazon, Meta, Microsoft, Salesforce, Stripe (Apr 2026) | Current release 2026-08-25; profile at `/.well-known/ucp`; catalog, cart, identity, checkout, orders; Google Universal Cart US launch 2026-10-15; about 17,800 stores with a valid profile by Sep 2026, mostly Shopify or Wix | Read offers and get a `continue_url` handoff from UCP merchants; seller-side profile for small-inventory apps later | Secondary: https://agentsurface.dev/docs/agentic-commerce/checkout-protocols , https://sombrerostudio.com/en/blog/ucp-vs-acp/ , https://agenticcommerceprotocol.info/observatory |
| ACP (Agentic Commerce Protocol) | OpenAI, Stripe, Meta | Beta; latest snapshot 2026-04-17 adds carts, order tracking, delegated auth, MCP transport; discovery at `/.well-known/acp.json`; ChatGPT Instant Checkout scaled back 2026-03-24 | Adapter for discovery and handoff; not a role a planner app fills today | Secondary: https://veliu.com/en/blog/agentic-commerce-protocol-comparison , https://turva.dev/guides/agent-commerce-discovery |
| AP2 (Agent Payments Protocol) | Google, donated to FIDO Alliance | v0.2 (2026-04-28); signed mandates proving who authorized a payment; usable as a UCP extension | Future: an ApprovalRequest decision could become a signed mandate | Secondary: same sources |
| Shopify Shop MCP | Shopify | Live (2026-10-13): search, carts, Shop Pay checkout after the shopper confirms; WebMCP checkout tools (2026-09-28); `/buy` permalinks support UCP (2026-10-28) | The most realistic first agent-completed checkout (UC-24, backlog) | Verified via wiki for Shop MCP; others Secondary: agentsurface.dev |
| Visa Intelligent Commerce, Mastercard Agent Pay | card networks | approved-participant onboarding; early access | Not feasible for a solo app | Secondary (wiki) |

## 4. AI client facts that shape "chat is the editor"

| Finding | Label | Source |
| ------- | ----- | ------ |
| MCP Apps (interactive UI inside chat) is a stable MCP extension since 2026-01-26; ChatGPT supports it; Claude web and desktop on every plan | Verified (OpenAI developer docs) and Secondary | https://developers.openai.com/apps-sdk/mcp-apps-in-chatgpt , https://fastero.com/blog/mcp-apps-explained |
| Claude Free accounts get one custom connector | Secondary | https://fastero.com/blog/mcp-apps-explained |
| ChatGPT custom MCP servers are added under Plugins on the web; full support needs Business, Enterprise or Edu | Secondary, consistent with the wiki | https://felloai.com/chatgpt-connectors/ |
| ChatGPT app submissions to the directory are open (Apps SDK in preview) | Verified | https://help.openai.com/en/articles/12515353-build-with-the-apps-sdk |

**Implication.** A non-technical person on Claude Free can connect the Factory as their one custom connector. A ChatGPT Plus or Pro user may only get read access, so the built-in assistant and own-key paths are not optional (D3). A live test on real accounts is still required (Q8).

## 5. Not researched

- Whether non-technical people actually want "agent-ready" apps, versus just an easy app. Needs the M2 tester sessions.
- Email, object storage, scheduler and observability free tiers (labeled Unverified in `infrastructure.md`).
- Legal: terms of service, privacy, and consumer protection for agent-initiated purchases. Take to counsel before any paid plan or affiliate revenue.

## 6. Does anyone in no-code offer A2A endpoints for generated apps? (new in v2, 2026-12-06)

| Finding | Label | Source |
| ------- | ----- | ------ |
| Replit and Lovable each serve an A2A agent card, but only for their **documentation sites** (protocol 0.3, one skill with a truncated description, endpoint is the docs site). Neither serves one on its main domain. Vercel serves no card (it has MCP and llms.txt). The author reads these as a discovery step, "not an agent interface" | Secondary (a researcher's probe of live files, 2026-11-10 to 11-24) | https://apievangelist.com/2026/11/24/replit-and-lovable-publish-docs-a2a-cards-vercel-leans-on-mcp-and-llms-txt/ |
| That same series counts 934 conformant A2A agent cards among 1,279 providers in the APIs.io catalog (2026-11-10). A separate monthly crawl of the top 100,000 domains found 467 answering at the agent-card path and 79 surviving a validity check; "two thirds or more" of apparent adoption of agent formats is servers answering yes to everything | Secondary | same article; https://hackernoon.com/i-crawled-100000-websites-to-find-out-how-ai-ready-the-web-really-is |
| Glide MCP ("bring your own agent"), Bubble MCP (beta), Softr MCP and App as MCP, Airtable MCP all build or operate apps over MCP. None of the vendor pages read mention A2A endpoints, agent cards, or negotiation for the apps users generate | Verified for what the pages say; absence of A2A is **Unverified** (a search gap is not proof) | section 2 sources |
| Adjacent, not no-code: a2a.exposed gives any agent a public A2A address (a Cloudflare Worker that serves the card and a JSON-RPC endpoint); SuperQode exposes a "software factory" design agent over A2A; Bold Penguin and Thimble describe broker-to-carrier quoting over agent-to-agent connections in insurance | Secondary (vendor posts) | https://npmjs.com/package/@a2a-exposed/control-core , https://super-agentic.ai/resources/super-posts/superqode-serves-software-factories-over-a2a , https://boldpenguin.com/insights/inter-agent-economy/ |

**Conclusion.** No no-code or prompt-to-code builder was found that gives each generated app its own A2A identity and card, negotiation with mandates, or counterparty verification. That is a real gap as of this search, but it is a cheap thing for an incumbent to add (A2A cards are a JSON file), so it is a head start, not a moat. The more defensible parts are the app-level mandate and escalation model, the agreement ledger with provenance, and the conformance guarantee on every app. Both claims need user evidence in M2 and M4.

### Where counterparties actually are (insurance as the example)

| Finding | Label | Source |
| ------- | ----- | ------ |
| The Zebra opened its pricing engine to third-party personal agents on 2026-11-10 over **MCP**; Insurify opened 120+ carriers on 2026-10-28 (MCP, WebMCP, or a browsing-friendly web page) and requires agents to identify themselves and get consumer consent; Buddy supports quote, bind and pay over MCP in early access; Lemonade says its whole system is MCP-enabled and native personal-agent support is coming with no date | Secondary (trade press) | https://www.pymnts.com/news/artificial-intelligence/2026/insurers-let-ai-agents-shop-for-coverage-on-their-own-terms/ |
| Bold Penguin (a vendor, argues for an "inter-agent economy") says routine A2A negotiation "has not crossed the finish line" because closing a deal needs shared protocol standards, legal accountability and machine-level trust the insurance ecosystem has not standardized | Vendor claim | https://boldpenguin.com/insights/inter-agent-economy/ |
| Pine AI markets agents that negotiate bills, dispute charges and cancel subscriptions for consumers (outbound, usually via human-facing channels) | Vendor claim | https://www.19pine.ai/blog/how-ai-agents-handle-bill-negotiation-disputes-2026 |

**Implication.** Counterparties will mostly offer MCP or web surfaces, or only humans on email and forms, not A2A agents that negotiate. So the outbound path needs a bridge (UC-37 picks the best available channel; UC-38 handles humans), and "agent talks to your agent" will be real first in narrow, high-volume verticals. Stephen's insurance example is plausible as quoting and retention requests today, and as true two-agent negotiation later.

## 7. Agent-to-agent protocol landscape (new in v2, 2026-12-06)

Labels: **mature** = stable versioned release with multiple independent implementations; **emerging** = draft, beta, or little production evidence.

| Layer | Protocol | State on 2026-12-06 | What it gives the Factory | Maturity | Source (label) |
| ----- | -------- | ------------------- | ------------------------- | -------- | -------------- |
| Agent to tools | MCP | Spec 2026-07-28 is latest stable (stateless Streamable HTTP, `server/discover`, cache metadata). Stable extensions: OAuth Client Credentials, Enterprise-Managed Authorization, MCP Apps. Beta: Tasks, Skills, Server Cards, Events. Governed beside A2A under the Agentic AI Foundation | The tool surface every app exposes | **Mature core**, extensions emerging | modelcontextprotocol.io 2026-07-28; https://microsoft.github.io/mcp-azure-security-guide/whats-new/ (Verified / Secondary) |
| Agent to agent | A2A | v1.0.0 (March 2026), v1.0.1 (2026-05-28). Three bindings (JSON-RPC, gRPC, HTTP+JSON). Agent Card at `/.well-known/agent-card.json` with `supportedInterfaces`, `skills`, `securitySchemes`, signed with JWS over RFC 8785-canonical JSON. Task states include `INPUT_REQUIRED`, `AUTH_REQUIRED`, `REJECTED`. Accepted as a Growth Stage project at the Agentic AI Foundation on 2026-08-27 (project's own claim: 150+ organizations). Extension mechanism declared in the card | The per-app agent identity, discovery, and the conversation and task envelope for inbound and outbound | **Mature spec, early adoption** (see section 6 for adoption counts) | https://a2a-protocol.org/latest/whats-new-v1/ (Verified), https://agent2agent.info/docs/concepts/agentcard/ , https://agent2agent.info/docs/concepts/task/ , https://benchclaw.io/a2a-protocol/ (Secondary) |
| Negotiation semantics | none standard | A2A has tasks, messages and artifacts, and `INPUT_REQUIRED`, but no offer, counteroffer or mandate primitive. AP2 supplies mandates for payments only. The Factory therefore defines Proposal, Mandate and Agreement itself and carries them as A2A message parts or artifacts | Our own thin model, designed to map onto AP2-style signed open and closed mandates later | **Gap** (my reading of the specs; Unverified that no other standard exists) | A2A and AP2 pages above |
| Authorization to pay | AP2 | v0.2 (2026-04-28), donated to the FIDO Alliance. Mandates are SD-JWT verifiable credentials: Checkout and Payment, each open (constraints for human-not-present use) or closed (one action). Human-present and human-not-present modes. Ships as an A2A extension (v0.1-alpha on its page). Apart from Google's own Gemini checkout, pre-production; v0.1 intent and cart mandates were superseded | Model for what our Mandate could become, and for dispute evidence | **Emerging** | https://ap2-protocol.org/ap2/specification/ , https://agenticcommerceatlas.com/learn/ap2-mandates-in-practice/ (Verified / Secondary) |
| Merchant checkout | UCP, ACP | UCP v2026-08-25, mostly Shopify and Wix stores, Google Universal Cart in the US since 2026-10-15; ACP beta, snapshot 2026-04-17, ChatGPT Instant Checkout scaled back | Only for the optional commerce module | UCP **maturing**, ACP **beta** | section 3 (Secondary) |
| Machine payments | x402 | HTTP 402-based payments, mostly USDC; x402 Foundation under the Linux Foundation, operational 2026-07-14, 57 members reported. About 212 million cumulative transactions and $44 million settled (agenteconomy.to, 2026-12-06); an adoption report finds the economy small and concentrated: $1.7M organic volume in 30 days, median seller revenue $0.01 | Possible pay-per-call monetization for an app's agent skills; not core | **Live but niche** | https://agenteconomy.to/x402 , https://x402stats.io/reports/2026-12 , https://decrypt.co/resources/what-is-x402-how-ai-agents-pay-with-crypto (Secondary) |
| Agent identity | Web Bot Auth | IETF working group draft built on HTTP Message Signatures (RFC 9421), adopted by the WG on 2026-09-01. Proves which operator sent a request, not whether it is authorized or who it acts for. Verified at the edge by Cloudflare, Akamai and AWS WAF; used by OpenAI's and Google's agents | Identify callers and sign our outbound requests | **Emerging, with real deployments** | https://workos.com/blog/web-bot-auth-identify-ai-agents , https://www.akamai.com/blog/security/signed-vs-signaled-what-ai-agent-identity-proves (Secondary) |
| Agent identity for payments | Visa Trusted Agent Protocol, Mastercard Agent Pay | TAP (2025-10-14) builds on Web Bot Auth with separate browse and pay signatures, short validity, nonce; Visa-network scope; live B2B invoice pilot 2026-10-20. Mastercard Agent Pay in early access | Not for us now | **Emerging** | https://agenticcommerceprotocol.info/standards/tap (Secondary) |
| Delegation and trust | Know Your Agent (Skyfire KYA), Experian Agent Trust | Vendor frameworks for "who sent it and with what authority" | Watch only | **Emerging, vendor-led** | Akamai blog above (Secondary) |
| Discovery index | AI Catalog / Agentic Resource Discovery (`/.well-known/ai-catalog.json`) | Spec from a Linux Foundation working group (Google, Microsoft, Hugging Face, GoDaddy named); 200 valid files across the top 100,000 domains in December | One place listing an app's MCP, A2A and docs endpoints | **Emerging** | https://specification.website/spec/agent-readiness/agentic-resource-discovery/ , hackernoon crawl (Secondary) |

**Summary.** Mature enough to build on now: MCP, OAuth discovery standards, OpenAPI, A2A's card and task model, Standard Webhooks. Emerging and worth tracking behind ports: AP2 mandates, Web Bot Auth, AI Catalog, MCP Server Cards and Events, aipref, Idempotency-Key and RateLimit headers. Missing: a standard for negotiation terms and for verifying that an agent really represents the claimed principal and is authorized for a commitment. That gap is why the Factory's mandate and verification layers are its own model, and why human sign-off is the default.

## 8. Agent-ready conformance: evidence per checklist item (new in v2, 2026-12-06)

Labels used in `product/technical/agent-ready.md`: **standard** = published by a standards body or maintained by a standards organization as a stable spec; **de-facto** = broadly implemented, vendor- or foundation-governed, stable release; **emerging** = draft, beta, community proposal, or little evidence of use.

| Item | Evidence found | Label | Source |
| ---- | -------------- | ----- | ------ |
| Remote MCP server | MCP 2026-07-28: servers must implement `server/discover`; per-request protocol version metadata; complete `tools/list`, `resources/read` results must carry `ttlMs` and `cacheScope`; Claude's directory wants read-only or destructive hints (secondary) | de-facto | https://microsoft.github.io/mcp-azure-security-guide/whats-new/ , https://fastero.com/blog/mcp-apps-explained |
| OAuth discovery for MCP | MCP servers MUST implement OAuth 2.0 Protected Resource Metadata (RFC 9728) and expose it by `WWW-Authenticate: ... resource_metadata` or a well-known URI; authorization server metadata per RFC 8414; PKCE S256 required; token audience validated (RFC 8707); never pass client tokens to other APIs | standard (RFCs). OAuth 2.1 itself as a final RFC: **Unverified** | https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/authorization-server-discovery , https://www.scalekit.com/blog/mcp-authorization-guide |
| CIMD | Client ID Metadata Documents preferred; DCR deprecated but allowed for servers that do not support CIMD; draft reference moved to -03 as mandatory for CIMD implementations (2026-11-09); some clients (Cursor, Composio) did not support it per Bubble's docs | emerging (IETF draft, but preferred by MCP) | same MCP pages; https://manual.bubble.io/help-guides/ai/bubble-mcp |
| OpenAPI | OpenAPI 3.2.0 is the latest published version and is backward compatible with 3.1; Swagger tooling supports it (2026-04); 3.1 added top-level `webhooks` | standard | https://spec.openapis.org/oas/latest , https://learn.openapis.org/upgrading/v3.1-to-v3.2.html |
| A2A Agent Card | see section 7 | de-facto | section 7 |
| llms.txt and markdown docs | A community proposal, not an IETF or W3C spec. 8.1% of the top 100K serve one; most are platform templates; Google says Search does not use it; Ahrefs found 97% of files got no requests in a month; AI crawlers fetched robots.txt about 170 times as often as llms.txt on one site; coding agents such as Claude Code do fetch it; Chrome Lighthouse's agentic audit checks for it; agents mostly use the Markdown pages it links to | emerging | https://redocly.com/blog/llms-txt-still-overhyped , https://prosopo.io/blog/llms-txt/ , https://snezzi.com/llms-txt/ |
| Machine-readable schemas | JSON Schema 2020-12 is what OpenAPI 3.1+ and A2A's generated schema use | standard | A2A and OpenAPI pages |
| Stable IDs | A2A requires server-generated task ids (simple UUIDs in v1.0); no formal standard for general resources; RFC 9562 defines UUIDs | de-facto practice | https://agent2agent.info/docs/concepts/task/ |
| Idempotency keys | `Idempotency-Key` header: IETF HTTPAPI draft, revision 09 on 2026-11-21 (not an RFC); payload fingerprinting optional, retention window unspecified (practice ranges 1 hour to 7 days); Stripe-style keys are de facto | emerging standard, de-facto practice | https://btw.media/en/jayadeba-jena-idempotency-key-disclosure-downgrade , https://theappgap.com/2026/11/30/the-idempotency-key-that-expired-before-the-retry-arrived-retention-window-math-for-at-least-once-clients/ |
| Signed webhooks and events | Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`, HMAC-SHA256 over `id.timestamp.body` (or Ed25519), reject timestamps older than five minutes, signature list allows rotation; adopted by OpenAI, Anthropic and Google Gemini; 8% of 257 scored providers send its headers; MCP Events (beta extension, added 2026-11-19) has a webhook mode that is a Standard Webhooks profile; CloudEvents is a CNCF-graduated envelope | de-facto; MCP Events emerging | https://www.svix.com/state-of-webhooks-2027.pdf , https://webhooks.fyi/learn-more/standards , https://microsoft.github.io/mcp-azure-security-guide/whats-new/ |
| Rate limits and errors | IETF draft defines `RateLimit-Policy` and `RateLimit` headers and a `quota-exceeded` problem type for 429 (draft, in the HTTPAPI working group); RFC 9457 Problem Details is the standard error body; `Retry-After` is part of HTTP | 429 and Retry-After and RFC 9457: standard. RateLimit headers: emerging | https://github.com/ietf-wg-httpapi/ratelimit-headers/blob/main/draft-ietf-httpapi-ratelimit-headers.md |
| Scoped, short-lived tokens | MCP 2025-11-25 added incremental scope consent through `WWW-Authenticate` challenges; Client Credentials extension is stable; token revocation is RFC 7009 (known RFC, not re-fetched) | standard | MCP pages above |
| Agent identification | Web Bot Auth (WG draft, 2026-09-01); Insurify requires agents to identify themselves; A2A cards carry JWS signatures | emerging | section 7 |
| Robots and AI usage policy | robots.txt is RFC 9309. Cloudflare Content Signals (`search`, `ai-input`, `ai-train`) on 3.8M+ domains; IETF AIPREF `Content-Usage` drafts (vocab -08, attach -05) not yet sent to the IESG; Google says it intends to support the AIPREF training signal in early 2027; Content-Usage appears in 5 of 5,254 top-10k robots.txt files | robots.txt standard; Content-Signal de-facto; Content-Usage emerging | https://aicrawlercheck.com/blog/content-signals-vs-aipref-content-usage , https://promptwatch.com/glossary/ai-preferences |
| AI Catalog | see section 7 | emerging | section 7 |
| Cursor pagination, bounded results | A2A v1.0 adds cursor-based task pagination with `pageSize` and `pageToken`; widely used elsewhere | de-facto | https://a2a-protocol.org/latest/whats-new-v1/ |
| Machine-readable "needs approval" | A2A task states `INPUT_REQUIRED` and `AUTH_REQUIRED` are interrupted states a client must resolve; REST has no standard, so the Factory defines a problem type | A2A states de-facto; REST problem type is ours (not a standard) | https://agent2agent.info/docs/concepts/task/ |
| Considered, not required | WebMCP (browser API for pages to hand tools to agents): W3C Community Group draft report dated 2026-12-04, still changing; MCP Apps (stable extension, UI inside chat, backlog UC-25); MCP Server Cards (beta, covered by AR-16 until stable); x402 | emerging | https://webmachinelearning.github.io/webmcp , section 7 |

## 9. Liability and trust for agent commitments (new in v2; secondary sources, not legal advice)

| Finding | Label | Source |
| ------- | ----- | ------ |
| An AI agent has no legal personhood; the business or person deploying it generally carries the liability for what it commits to within its authority, as for an employee. Under UETA section 14 and the federal E-SIGN Act, electronic agents can still form contracts | Secondary (law-firm and vendor explainers) | https://usenaive.ai/blogs/ai-agent-legal-liability-contracts , https://insureyouragent.com/articles/who-pays-when-two-ai-agents-make-a-bad-deal |
| In August 2026 the Ninth Circuit described an agentic shopping assistant as "a tool, not a person for statutory purposes"; state law varies | Secondary (law-firm summary) | https://montague.law/ai-agent-law/ , https://www.venable.com/insights/publications/2026/12/when-ai-made-the-purchase-what-did-the-consumer |
| Key questions named by practitioners: what authority did the agent have, who bears the loss if it exceeds authority or is manipulated, and what evidence shows what happened. Recommended controls: human oversight, transparent interactions, reliable records | Secondary | https://www.freshfields.com/en/our-thinking/campaigns/2027-data-law-trends/when-ai-starts-to-transact-the-legal-architecture-for-agentic-commerce |

**Design response.** Mandates with explicit limits and expiry, plain-language "this may bind you" summaries, human sign-off on agreements by default, disclosure that the agent is an AI acting for a named principal, and dispute-grade interaction logs (policies `mandate-required`, `human-signoff-agreements`, `ai-disclosure`, `interaction-log-immutable`). Counsel review is required before any app commits money or terms on a user's behalf without a human signing, and before the Factory is offered to businesses.

## 10. Still not researched (v2)

- Whether insurers or other businesses will answer an A2A agent at all in 2027, versus MCP, web or email only.
- Whether non-technical people trust an agent to renegotiate bills, and what they want to approve (needs M4 tester sessions).
- Per-app custom origins for A2A cards on a free tier (see `infrastructure.md` Q-X4).
- Email deliverability and legal rules for an AI agent writing to businesses on someone's behalf (CAN-SPAM, call and consent laws): counsel.
