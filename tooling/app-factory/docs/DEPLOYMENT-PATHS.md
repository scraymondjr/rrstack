# Deployment paths

The ways a Factory app goes live. Stephen asked for these five on 2026-12-28 (decision [D27](../product/decisions.md)). The details are **proposed**, and no path has been run end to end yet.

![Four paths side by side: Cloudflare, Vercel with Supabase, your own server, and AWS. Each shows what it runs on, how it previews, goes live, is checked, undone and watched, and what it costs. Below them, three example mixes and the rules for mixing.](deployment-paths.png)

The picture's editable source is [deployment-paths.html](deployment-paths.html). Facts and prices were read from the official pages in [Sources](#sources) on 2026-12-28. Check them again before you pick, because they change often.

## Pick a path

Go down the list and stop at the first yes.

1. **Must it run inside a client's AWS account, or use mostly AWS services?** AWS.
2. **Is most of the work long jobs, or software that needs a real server?** Your own server.
3. **Is it a Next.js app that needs Postgres, sign-in or live updates?** Vercel + Supabase, if $45 a month is fine as soon as it is commercial. If not, go on.
4. **Does it need Postgres with row-level security, built-in sign-in, per-user data or live updates?** The Cloudflare app + Supabase data [mix](#mix-and-match).
5. **Anything else:** Cloudflare.

Then check the pick against the app's must-haves with [stack-picker](../../../core/skills/stack-picker/SKILL.md). If a must-have fails, look at a [mix](#mix-and-match) before changing path. Stephen confirms the result.

## The five steps

Every path fills in the same five steps. An app is not ready to go live until all five are written down and have been tried once.

| Step | What must be true |
| --- | --- |
| **1. Preview** | Each pull request has a link on the app's own host, with no production data or secrets ([D25](../product/technical/infrastructure.md#pull-request-previews-d25)) |
| **2. Go live** | Merging to `main` starts it, and Stephen approves each merge (A2 in the [execution plan](EXECUTION-PLAN.md)). The first public release is Stephen's alone (A3) |
| **3. Check** | A script opens the live app and runs its main task within minutes of going live |
| **4. Undo** | One command brings back the last good version, and someone has tried it |
| **5. Watch** | Errors reach a person, and spending has a limit or an alert |

**Undo brings back code, not data.** So change the database in steps that the old and the new version can both live with: add first, move the data, and remove the old part in a later release.

## The four paths

### Cloudflare

Start with the [Cloudflare starter guide](CLOUDFLARE-STARTER.md) for accounts, multiple products, services and the first deploy.

- **Runs on:** Workers, the D1 database, and R2 for files.
- **Preview:** `wrangler preview` makes a copy per branch. Give previews a database separate from live. Links are public until Cloudflare Access is on. Scheduled jobs, routes and calls to other Workers still point at production, so turn those off or fake them in previews.
- **Go live:** `wrangler deploy` for all at once, or `wrangler versions upload` and then `wrangler versions deploy` for a share of traffic at a time.
- **Undo:** `wrangler rollback` for code. D1 can go back to any minute in the last 7 days on the free plan, or 30 days on the paid one.
- **Watch:** Workers logs, traces and metrics.
- **Cost:** $0 for 100,000 requests a day, then from $5 a month.
- **Watch out:** the free plan allows 10 ms of processor time per request. D1 is SQLite, not Postgres, so it breaks the Factory's [portability rule](../product/technical/infrastructure.md#3-portability-rules) and has no row-level security. Sign-in is a library you add.
- **When building on Cloudflare:** look up a matching pattern in [Cloudflare Patterns](../../../references/cloudflare-patterns.md) before writing the code. Use that note only after this path is already chosen. It is not a reason to pick Cloudflare.

### Vercel + Supabase

- **Runs on:** Vercel for the app. Supabase for Postgres, sign-in, live updates and files.
- **Preview:** Vercel makes a link per pull request. A separate database per pull request needs Supabase Pro ($0.01344 per branch per hour). On the free plan, share one second project with sample data, which uses up both free projects.
- **Go live:** both start from the merge but finish separately, so the app must work before and after the database change.
- **Undo:** Vercel Instant Rollback. The free plan goes back one version only. Supabase daily backups need Pro.
- **Watch:** two dashboards, one each.
- **Cost:** $0 for personal use, then about $45 a month (Vercel Pro $20, Supabase Pro $25).
- **Watch out:** Vercel's free plan is for personal or non-commercial use only. Free Supabase projects pause after a week without use, and there are two at most.

### Your own server (VPS)

- **Runs on:** one rented server with Docker and Postgres. Coolify, which is free to host yourself, manages it.
- **Preview:** Coolify makes a copy per pull request on the same server, so a heavy preview can slow the live app. Pull request code runs on the live server, so allow repository members only. With that setting, a key with no preview value falls back to its production value, so give every secret and database address its own preview value.
- **Go live:** Coolify builds the new copy, waits for its health check, then switches over. Set a health check, or Coolify treats a started container as ready. This does not work with Docker Compose, a published host port, a custom container name or a custom IP address.
- **Undo:** go back to an older image still kept on the server. Data comes back only from backups you set up, so send them to storage somewhere else.
- **Watch:** Coolify alerts by email, chat or phone. Add an outside check, because a dead server cannot report itself.
- **Cost:** about $7 a month and up. This is an estimate: small Hetzner servers start at €5.49 before tax, and the price of backups is **unverified**.
- **Watch out:** you patch it, secure it and fix it. One server is one point of failure.
- **On hold:** defining this path does not buy a server. The execution plan still says to buy nothing until gate G3.

### AWS

- **Runs on:** the new Amplify ("Gen 3"), which puts hosting, Postgres and sign-in in one AWS account.
- **Preview:** a link per pull request, with its own database branch. The branch stays after the pull request closes and counts toward the plan's limit, so delete it.
- **Go live:** all at once. Gradual needs Pro.
- **Undo:** instant rollback for the site. For the data, the free plan has no point-in-time restore, and Pro goes back 7 days. Database changes stay applied when the site is rolled back.
- **Watch:** CloudWatch logs and metrics.
- **Cost:** $0 for up to 25 apps and 2 backends (10 database branches in total), which pause at the limit instead of billing. Then $20 a month, which is also needed to reach a private network. Other AWS services bill separately.
- **When Amplify is not enough:** ECS Express Mode runs any container. It has no free level of its own, and its load balancer costs money even when idle. Do not use App Runner: it is closed to new customers.
- **Watch out:** this version of Amplify is new. Live updates and sign-in for outside AI agents are **unverified**.

## Where each part runs

The design does not change between paths. These are the ten parts of the [logical architecture](../product/technical/components.md), placed on each path. All are options, and none is built.

![Five deployment diagrams of the same ten parts: Cloudflare, Vercel with Supabase, your own server, AWS, and a mix of Cloudflare with Supabase.](deployments.png)

The picture's editable source is [deployments.html](deployments.html).

- **Permissions** are drawn with the server code. With Postgres, the database also enforces them with row-level security. D1 cannot.
- **Files in the mix** are drawn on Supabase Storage as a suggestion. R2 would also work.
- **Live updates on AWS** have no verified home yet.
- **Scheduled jobs on AWS** need a Lambda function you deploy yourself, outside Amplify.

## Mix and match

Start with one path. Add a second host only when the first cannot do something the app needs, or is clearly harder or dearer.

| Mix | Use it when | Example |
| --- | --- | --- |
| Cloudflare app + Supabase data | You need Postgres, sign-in or live updates, but not Vercel | The proposed setup for the chore chart and listkit. Free Supabase allows two projects, so a second app needs Pro or a shared preview project |
| Cloudflare app + server worker | The app is light but some jobs run long | Video, scraping, big imports (on hold until G3) |
| Any app + one AWS service | One must-have exists only on AWS | A specific AI model |

**Rules for a mix**

1. **One home for the data.** Other parts reach it through an API or a queue and keep no second copy that can be edited.
2. **Each part does the five steps on its own host.** A preview of one part must never call the live version of another.
3. **Release in a safe order.** The part that others depend on goes first, and the others must work with both versions.
4. **One list of services, keys and costs**, as in the [catalog pattern](../../../brain/patterns/catalog-config-secrets.md).
5. **Two hosts at most**, unless Stephen agrees to more.
6. **Write down why.** The app's decision record names the must-have that forced the second host, and what would let you drop it.

## Not settled

- Which path to prove first. The chore chart's proposed setup is a mix, so it would prove the first mix and not a whole path.
- Whether Cloudflare alone can be a full path for apps that need row-level security. If not, its data part is Postgres elsewhere, which makes it a mix.
- Coolify or Dokploy for the server path. Coolify is the starting pick because its documentation covers previews, health checks and rollback.
- The script for step 3, and where alerts go. Both should be the same on every path.

## Sources

Read on 2026-12-28.

- **Cloudflare:** [pricing](https://developers.cloudflare.com/workers/platform/pricing/), [previews](https://developers.cloudflare.com/workers/previews/), [gradual deployments](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/), [rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [observability](https://developers.cloudflare.com/workers/observability/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- **Vercel:** [pricing](https://vercel.com/pricing), [terms](https://vercel.com/legal/terms), [environments](https://vercel.com/docs/deployments/environments), [Instant Rollback](https://vercel.com/docs/instant-rollback)
- **Supabase:** [pricing](https://supabase.com/pricing), [branching](https://supabase.com/docs/guides/deployment/branching), [backups](https://supabase.com/docs/guides/platform/backups), [Cron](https://supabase.com/docs/guides/cron)
- **Server:** [Hetzner Cloud](https://www.hetzner.com/cloud), [Coolify pricing](https://coolify.io/pricing), [previews](https://coolify.io/docs/applications/deployments/preview-deployments), [health checks](https://coolify.io/docs/applications/configuration/health-checks), [rolling updates](https://coolify.io/docs/applications/deployments/rolling-updates), [rollbacks](https://coolify.io/docs/applications/deployments/rollbacks), [notifications](https://coolify.io/docs/core/notifications/overview)
- **AWS:** [Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html), [Amplify pricing](https://aws.amazon.com/amplify/pricing/), [pull requests](https://docs.aws.amazon.com/amplify/latest/userguide/pr-previews.html), [deployments](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-your-app-deployments.html), [server-side logic](https://docs.aws.amazon.com/amplify/latest/userguide/backend-server-logic.html), [ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html), [App Runner closing](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html)
