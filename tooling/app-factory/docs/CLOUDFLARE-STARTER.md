# Cloudflare starter guide

**Use one Cloudflare account per legal owner, one Worker and one database per product, and one deploy token per product.** Split into more accounts only when ownership, billing or access must be separate.

This is a how-to for one [deployment path](DEPLOYMENT-PATHS.md), not a default. Pick a stack per app with [stack-picker](../../../core/skills/stack-picker/SKILL.md). These steps have not been run end to end here yet.

## Mental model
```mermaid
flowchart TD
  A["Account: billing, members, tokens, limits"] --> Z["Zone: example.com"] & W["Worker: notes-prod"] & D[("D1: notes-prod")] & DP[("D1: notes-preview")]
  Z -->|custom domain| W
  W -->|binding DB| D
  W --> P["Preview: pr-12"]
  P -->|binding DB| DP
```

| Word | Plain meaning |
| --- | --- |
| **Account** | The container that owns and pays for everything |
| **Zone** | One domain and its DNS, cache and firewall settings |
| **Worker** | Your deployed app: code, static files, or both |
| **Binding** | A named connection from a Worker to a resource, such as `env.DB` |
| **Preview** | A copy of a Worker for one branch, with its own bindings |
| **Environment** | A separate long-lived Worker, such as `notes-staging`. Repeat its bindings in each environment block |

| An account is for | An account is not |
| --- | --- |
| Billing and the Workers plan | Your login. One login can join many accounts |
| Members and their roles | A product. One account holds many |
| API tokens | A test or live environment |
| Resource names and shared limits | A wall between products inside it |

**Limits are shared.** On the free plan, all products in an account share 100,000 Worker requests a day, 100 Workers, 10 D1 databases and 5 Cron Triggers.

## One account or several
| Setup | Good for | Cost of it |
| --- | --- | --- |
| One account for everything | One owner, early ideas | Personal and company assets get mixed |
| **One per legal owner** (recommended) | A portfolio | Products in one account share limits |
| One per product | A product to be sold, or run by others | More bills, members and tokens to look after |

**For a solo founder:** keep a "personal" account and a "company" account. Inside each, separate products like this:

- **Names and resources:** name everything `<product>-<env>`. Give each product its own Worker, D1 database and R2 bucket, and a zone for its own domain. Never share a database.
- **Tokens:** one deploy token per product. See [what tokens can limit](#tokens-what-they-can-and-cannot-limit).

**Split a product out when** it gets a different legal owner, a buyer or co-founder, a client who pays the bill, a contract that demands isolation, or traffic that uses up the shared limits.

### Moving a product later
Cloudflare documents moving domains. For the rest of a product, plan to rebuild it in the new account:

- **Worker and secrets:** deploy again from the repo, with new keys.
- **Data:** pause writes, export and import D1, and copy R2 files to a new bucket.
- **Domain:** export DNS records, write down settings, and turn off DNSSEC and zone holds. Add the zone to the new account, import the records, then change nameservers. Settings and certificates do not come along.
- **Domain bought at Cloudflare:** request the move; the receiving account approves it. It is then locked from transfer for 30 days.

### People and money
- **Roles:** keep Super Administrator for the owner and one trusted backup. Give helpers a role on one Worker, and a bookkeeper the Billing role.
- **Budget alert:** emails you when spending passes an amount. It does not stop anything.
- **Spending limit:** blocks Workers or Durable Objects at an amount. It stops **every** product using that service in the account, and a bill can still go over it.

## Key services
✅ = required for the canary; ➕ = optional for it. Free limits are per account unless noted. Start with Workers and D1, and add the rest only when a feature needs it.

| Service | Use it for | Free limit | Watch out |
| --- | --- | --- | --- |
| ✅ **Workers** | App code and APIs | 100,000 requests a day | 10 ms of CPU per request |
| ➕ **Static assets** | Pages, images, scripts | Unlimited requests | 20,000 files per version, 25 MiB each |
| ✅ **D1** | Small relational data | 5 GB total, 500 MB per database; 5 million rows read and 100,000 written a day | SQLite, no row-level security |
| **R2** | Uploads and files | 10 GB a month | Use over the free amount is billed |
| **KV** | Settings and cached reads | 100,000 reads, 1,000 writes a day | Changes can take 60 seconds or more to spread |
| **Durable Objects** | Chat, live rooms, counters | 100,000 requests a day | Class changes can block rollback |
| **Queues** | Work to do after the reply | 10,000 operations a day | Previews cannot consume a queue |
| **Workflows** | Many-step jobs with retries | 3,000 steps a day | Previews use the existing Workflow |
| **Cron Triggers** | Scheduled jobs | 5 | They run on production only |
| **Hyperdrive** | Reaching outside Postgres, such as Supabase | 100,000 queries a day | Caches reads for 60 seconds by default |
| ➕ **Access** | Sign-in for previews and admin pages | 50 users | Worker-level rules break WebSockets |
| **Turnstile** | Stopping bots on forms | 20 widgets | Your server must check the result too |
| **Email Routing** | Receiving mail | Unlimited | Processing mail in a Worker counts as Worker use |
| **Email Sending** | Sending app mail | Only to your own verified addresses | Mailing customers needs the paid plan |
| **AI Gateway** | Logs, caching and limits for AI calls | Core features | Logs may hold private prompts |
| **Workers AI** | Running hosted models | 10,000 Neurons a day | Fails at the free limit, bills on paid |
| ➕ **Workers Logs** | Errors and debugging | 0.5 GB a day | Kept 7 days at most |

**Workers or Pages?** Cloudflare says to start new sites and full-stack apps on Workers. Pages still works, so an existing Pages site need not move. One reason to use Pages is a custom subdomain whose DNS is not on Cloudflare.

**Hyperdrive and per-user data:** turn caching off for sign-in, permissions and private rows. Row-level security also depends on the database role you connect as, so test it with two users. **The paid plan** starts at $5 a month per account and raises most limits; check [pricing](https://developers.cloudflare.com/workers/platform/pricing/) before relying on a number.

## Deploy well
```mermaid
flowchart LR
  PR[Pull request] --> PM[Migrate preview D1] --> PV[Preview link] --> OK{Owner merges}
  OK --> MM[Migrate live D1] --> DE[Deploy] --> CH[Check live app]
  CH -->|bad| RB[Roll back code]
```

### Keep the setup in the repo
The dashboard is for looking. `wrangler.jsonc` is the record:

```jsonc
{
  "name": "notes-prod",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-01",
  "assets": { "directory": "./public" },
  "observability": { "enabled": true },
  "d1_databases": [{ "binding": "DB", "database_name": "notes-prod", "database_id": "<PROD_ID>" }],
  "previews": {
    "d1_databases": [{ "binding": "DB", "database_name": "notes-preview", "database_id": "<PREVIEW_ID>" }]
  }
}
```

Keep account IDs out of public repos, as the [catalog pattern](../../../brain/patterns/catalog-config-secrets.md) says. Set `CLOUDFLARE_ACCOUNT_ID` in the terminal or CI instead. That also avoids deploying to the wrong account.

**Wrangler or `cf`?** Cloudflare recommends its newer CLI, `cf`, for new projects; it uses `cloudflare.config.ts`. This guide uses Wrangler and `wrangler.jsonc`, which Cloudflare still supports. `cf` migrations target the live database by default; Wrangler migrations target the local one.

### Previews
- `npx wrangler preview --name pr-12` makes or updates one preview. It needs Wrangler 4.135.0 or later.
- **One shared preview database is enough to start.** Give a pull request its own only when its database change would break other previews.
- Preview migrations need a small second config file. Follow [Resources and isolation](https://developers.cloudflare.com/workers/previews/resources/).
- Links are public by default. In the Worker's **Access** tab, protect **Previews only**.
- Calls to other Workers reach the deployed ones, so fake them in previews. Do not use version URLs for pull requests: they use production data.

### Secrets
| Where | How |
| --- | --- |
| Live | `npx wrangler secret put NAME` deploys at once. For gradual releases use `npx wrangler versions secret put NAME` |
| All new previews | `npx wrangler preview base-config secret put NAME` |
| Your computer | `.dev.vars`, listed in `.gitignore` |
| Deploy token | The CI secret store |

Use different values for preview and live. Never put a secret in `vars`.

### Tokens: what they can and cannot limit
Use an **account-owned API token** for CI, not your login.

| Job | Permission | Narrowest scope |
| --- | --- | --- |
| Create a new Worker | Workers **Admin** | All Workers in the account |
| Deploy an existing Worker | Workers **Editor** | **One Worker** |
| Run D1 migrations | **D1 Edit** (`D1 Write` in the API) | Account. We found no documented per-database scope |
| Change a route or custom domain | **Workers Routes Edit**, plus Editor on the Worker | One zone |
| Read or write R2 files directly | **Object Read & Write** | Chosen buckets |

- **Simplest safe setup:** the owner creates the Worker with its first preview. CI then gets Editor on that Worker, plus D1 Edit.
- **The gap:** treat a D1 token as able to change every database in the account, including live ones. If that is not acceptable, run migrations by hand or use a separate account.
- **Bindings need no extra permission.** Editor can deploy a Worker that uses D1. The ready-made "Edit Cloudflare Workers" template is broader, so trim it.

### GitHub Actions or Workers Builds
| Tool | Good | Watch out |
| --- | --- | --- |
| **GitHub Actions** | Tests, migrations and checks in one place | You write the steps. Pull request code can use any secret its job gets |
| **Workers Builds** | Quickest start, with a preview per branch and 3,000 free minutes a month | The token it makes covers all zones and does not list D1 |

**Pick GitHub Actions for the canary**, because it needs migrations and a check after deploy. Keep the live token in a GitHub environment that only `main` can use. Do not run forked pull requests with secrets.

### Release, undo and restore
| Need | Command |
| --- | --- |
| Release to everyone | `npx wrangler deploy` |
| Upload without releasing | `npx wrangler versions upload` |
| Release to a share of traffic | `npx wrangler versions deploy` |
| Undo code | `npx wrangler rollback` |
| Apply live database changes | `npx wrangler d1 migrations apply notes-prod --remote` |
| Find a restore point | `npx wrangler d1 time-travel info notes-prod` |
| Restore data | `npx wrangler d1 time-travel restore notes-prod --timestamp <TIME>` |

- **Small apps can release all at once.** Use gradual releases when there is enough traffic to notice errors.
- **Rollback changes code, not data.** It reaches the last 100 versions, and old ones may be deleted after 30 days.
- **Without `--remote`, migrations run only on your computer.**
- **Time Travel overwrites the live database** and loses later writes. It goes back 7 days on free and 30 on paid. Save the bookmark it returns, because that is how you undo a restore.

**Change the database in three releases** (expand, then contract). Add the new part while old code still works. Move the code and data to it. Remove the old part only when you no longer need to roll back to code that uses it.

### Domains and watching
- **Custom domain:** add `"routes": [{ "pattern": "notes.example.com", "custom_domain": true }]`. The domain must be an active zone, and Cloudflare makes the certificate.
- **Logs and alerts:** keep `observability` on and use `npx wrangler tail` to watch live. Never log secrets or personal data. Add an outside uptime check that tells a person when the app is down.
- **Free plan limits:** requests fail once the daily limit runs out. Routes can instead be set to bypass the Worker; choose fail closed where the Worker enforces security.

## New product checklist
- [ ] Run stack-picker, and record why Cloudflare fits
- [ ] Choose the account by legal owner; name resources `<product>-<env>`
- [ ] Turn on two-factor sign-in for every member
- [ ] Create the live and preview D1 databases
- [ ] Commit `wrangler.jsonc` and the first migration; add `.dev.vars*` and `.env*` to `.gitignore`
- [ ] Create the Worker with its first preview, as the owner
- [ ] Make a deploy token for this product only, with an end date
- [ ] Set separate preview and live secrets
- [ ] Put Access in front of previews
- [ ] Set up the preview, migrate, deploy and check steps in CI
- [ ] Turn on logs and an uptime check; add a budget alert for any paid usage
- [ ] Try one rollback, and one restore on the preview database
- [ ] List the services, secret names and costs in the product's catalog file

## First deploy: the canary
The canary, `deploy-canary`, is a one-note page that proves the route works. It lives in its own private repo.

- `/` shows the note, the host and the deployed commit.
- `GET /api/note` reads one saved row. `POST` changes it only with a secret test token, and refuses if no token is set.

| Step | Who | What |
| --- | --- | --- |
| 1 | Agent | After the owner approves the trial, account and repo, build it locally with one D1 table, on a branch |
| 2 | Owner | Create `canary-prod` and `canary-preview` with `npx wrangler d1 create <name>` |
| 3 | Owner | Migrate `canary-preview`, run `npx wrangler preview --name first`, and set the preview test token. The preview is public unless protected |
| 4 | Owner | Add the narrow deploy token to the repo's secrets |
| 5 | Agent | Open a pull request. CI migrates `canary-preview` and posts the link |
| 6 | Owner | Open the preview on a phone, then approve and merge |
| 7 | CI and owner | CI migrates `canary-prod` and deploys. The owner sets the live test token and runs the check script |
| 8 | Agent | Save a note, then open a second small pull request |
| 9 | Owner | Merge it. The same link should show the new commit |
| 10 | Agent | Run `npx wrangler rollback`, then check that the note is still there |

You do not need a production deploy before the first [preview](https://developers.cloudflare.com/workers/previews/get-started/). The owner makes that first preview so the CI token can be limited to the new Worker. To show the commit, pass it to the Worker as a plain variable during the build.

**Go** if the live link opens on a phone, the second commit appears there, the note survives a redeploy and a rollback, the preview never touched live data, and the cost is $0. Otherwise, write down why. The owner decides whether to fix it or try another path.

## When not to use Cloudflare
Start from [Pick a path](DEPLOYMENT-PATHS.md#pick-a-path). These are the usual reasons to go elsewhere, or to [mix](DEPLOYMENT-PATHS.md#mix-and-match):

| The app needs | Look at |
| --- | --- |
| Postgres, row-level security or built-in sign-in | Cloudflare app + Supabase data |
| Next.js with Postgres, and the monthly cost is fine | Vercel + Supabase |
| Long, heavy CPU jobs such as video | Cloudflare app + server worker, or your own server |
| A client's AWS account | AWS |
| Easy moves between hosts | Postgres, under the [portability rules](../product/technical/infrastructure.md#3-portability-rules) |

Waiting on another service is fine, because waiting is not CPU time. Heavy computing is the problem.

## Reference designs
[Cloudflare Patterns](https://cloudflarepatterns.com/) is a free, open-source set of example designs with diagrams and deployable code. It is not run by Cloudflare, so check limits against the official docs. Agents can use its MCP server at `https://cloudflarepatterns.com/mcp`, with no account or key. `search_patterns` finds a design and `get_pattern` returns it in full. Read the code before you deploy it.

## Sources
Read on 2026-12-28.

- **Accounts:** [accounts and zones](https://developers.cloudflare.com/fundamentals/concepts/accounts-and-zones/), [roles](https://developers.cloudflare.com/fundamentals/manage-members/roles/), [Organizations](https://developers.cloudflare.com/fundamentals/organizations/), [move a domain](https://developers.cloudflare.com/fundamentals/manage-domains/move-domain/), [move a registration](https://developers.cloudflare.com/registrar/account-options/inter-account-transfer/)
- **Money:** [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/), [spending limits](https://developers.cloudflare.com/billing/manage/spend-management/)
- **Tokens:** [account-owned tokens](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/), [Developer Platform permissions](https://developers.cloudflare.com/workers/authorization/), [Workers permissions](https://developers.cloudflare.com/workers/authorization/workers/), [permission names](https://developers.cloudflare.com/fundamentals/api/reference/permissions/), [R2 tokens](https://developers.cloudflare.com/r2/api/tokens/)
- **Workers:** [limits](https://developers.cloudflare.com/workers/platform/limits/), [best practices](https://developers.cloudflare.com/workers/best-practices/workers-best-practices/), [environments](https://developers.cloudflare.com/workers/wrangler/environments/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), [log pricing](https://developers.cloudflare.com/observability/pricing/), [`cf` for Wrangler users](https://developers.cloudflare.com/cf/wrangler/)
- **Pages:** [overview](https://developers.cloudflare.com/pages/), [custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/), [move to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/)
- **Previews:** [overview](https://developers.cloudflare.com/workers/previews/), [configuration](https://developers.cloudflare.com/workers/previews/configuration/), [resources](https://developers.cloudflare.com/workers/previews/resources/), [comparison](https://developers.cloudflare.com/workers/previews/compare-workflows/), [Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- **Releases:** [GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [Builds settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [gradual deployments](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/), [rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
- **D1:** [pricing](https://developers.cloudflare.com/d1/platform/pricing/), [limits](https://developers.cloudflare.com/d1/platform/limits/), [commands](https://developers.cloudflare.com/d1/wrangler-commands/), [migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- **Other services:** [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [KV consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/), [Hyperdrive with Supabase](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/supabase/), [Hyperdrive caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/), [Zero Trust pricing](https://www.cloudflare.com/teams-pricing/), [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/), [email pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [AI Gateway pricing](https://developers.cloudflare.com/ai-gateway/reference/pricing/), [KV pricing](https://developers.cloudflare.com/kv/platform/pricing/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/), [Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/), [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
