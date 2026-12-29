# Infrastructure needs

Every Factory app answers this checklist, so nothing the app depends on is missed.

## When and where

- **Start before picking a path.** The answers show which [deployment path](DEPLOYMENT-PATHS.md#pick-a-path) fits and what it does not cover.
- **Record it in the app's stack decision record**, in the app's own repo. Copy the table below under an **Infrastructure needs** heading, into the existing record (for example `docs/decisions/stack-gate.md` or `product/decisions/stack-comparison.md`), or create that record if there is none.
- **Finish before going live.** Every row needs either the chosen provider or service, or `not needed: <one-line reason>`, for example `not needed: the app is free`. A blank row, or a "not needed" with no reason, blocks the first public release. Existing apps fill it in before their next release.
- **Keep it current.** Revisit it when the app adds a feature, changes provider or starts charging.
- Record secrets by name, never by value ([catalog pattern](../../../brain/patterns/catalog-config-secrets.md)).

Apps on the shared runtime (Door B) inherit its infrastructure: the runtime answers the checklist once, and each app confirms that its own needs are covered.

Picking a host settles only **Compute**, **Ship pipeline** and part of **Watch**. Database, sign-in, files, email, payments and AI access can each be chosen separately, which is why [mixes](DEPLOYMENT-PATHS.md#mix-and-match) exist. **No host is the default**, Cloudflare included. Use [stack-picker](../../../core/skills/stack-picker/SKILL.md) to compare and choose providers.

## Checklist

| Need | What it covers | Every app? | Provider or service, or not needed + reason |
| --- | --- | --- | --- |
| **Compute** | Runs the page and the API | Yes | |
| **Database** | Structured records, migrations, per-user or per-tenant separation | Yes | |
| **Sign-in and secrets** | User auth, API keys, environment config kept out of code | Yes | |
| **Domain + TLS** | A real URL with HTTPS | Yes | |
| **Ship pipeline** | Preview per PR, deploy on merge, rollback | Yes | |
| **Watch** | Logs, error alerts, uptime check, spending cap | Yes | |
| **Backups** | Restoring data, not just code | Yes | |
| **File storage** | Uploads, images, exports | Often | |
| **Background jobs** | Scheduled tasks, retries, queues | Often | |
| **Email out** | Sign-in links, notifications | Often | |
| **AI model access** | LLM calls with keys and usage limits | Often | |
| **Payments** | Checkout, subscriptions | Commercial apps only | |
| **Live updates** | Realtime sync, multiplayer | Some apps | |
| **Long-running work** | Scraping, video, big imports | Rare; pushes toward a server | |

## At each deployment step

Apply the [five deployment steps](DEPLOYMENT-PATHS.md#the-five-steps) to every need the app uses.

| Step | Needs | What to make sure of |
| --- | --- | --- |
| **1. Preview** | Compute, Database, Sign-in and secrets, Domain + TLS, Ship pipeline, and every optional need in use | The preview has its own HTTPS link from the app's host, with separate data and keys. Turn off or fake jobs, email, payments and long-running work. |
| **2. Go live** | All 14 | Every row is answered, and the chosen services are in place, including the HTTPS address and backups. |
| **3. Check** | Compute, Database, Sign-in and secrets, Domain + TLS, and every optional need in use | HTTPS works and the main task succeeds after release. Test the other services too, in test mode where a real charge or message would be sent. |
| **4. Undo** | Compute, Database, Ship pipeline, Backups, File storage, Background jobs, Long-running work | Code rolls back, and database changes work with the previous version. A data restore has been tried. Queued and running jobs work with the restored version. |
| **5. Watch** | Watch, and every other need in use | Errors, downtime and failed backups reach a person. Each provider has a spending or usage limit or an alert. |
