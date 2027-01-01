# Services, CI/CD, GitHub automation, and API keys

Depth for machine access in [SKILL.md](../SKILL.md).

## Service to service

- Prefer workload identity: the platform vouches for the workload, and it gets short-lived credentials with no stored secret. Examples: cloud IAM roles, Kubernetes service accounts, SPIFFE identities.
- When the service must authenticate as an OAuth client, use client credentials with `private_key_jwt` ([RFC 7523](https://www.rfc-editor.org/rfc/rfc7523)) or mTLS ([RFC 8705](https://www.rfc-editor.org/rfc/rfc8705)). The private key stays with the service, and the server only holds the public key.
- A shared client secret is a long-lived secret in two places. Use one only if the provider offers nothing better, and rotate it.
- Cloudflare Workers can call AWS, Google Cloud, and some AI APIs through federated credential bindings, so the Worker never holds a static key. For other OIDC services, a Worker can mint a short-lived OIDC token.

## CI/CD deploying to a cloud

GitHub Actions can mint an OIDC token for each job. A cloud provider that trusts GitHub's issuer checks the token's claims (repository, branch, workflow, environment) and returns credentials that last only for that job. Nothing long-lived is stored in GitHub secrets.

| Target | OIDC federation from GitHub Actions | Fallback |
| --- | --- | --- |
| AWS | Yes: an IAM OIDC identity provider and a role with a trust policy on the token claims | None needed |
| Google Cloud | Yes: Workload Identity Federation, instead of service account keys | None needed |
| Azure | Yes: Microsoft Entra workload identity federation | None needed |
| Cloudflare | Not in Cloudflare's docs. Its GitHub Actions guide still has you store `CLOUDFLARE_API_TOKEN` as a CI secret. A community token broker exists, but it is not a Cloudflare product | An API token scoped to one account and the needed permissions, with an expiry (Cloudflare offers 7, 30, 90 days, 1 year, or custom), one per product and environment |
| GitHub itself, from a workflow | Public preview: a GitHub App can trust specific Actions workflows through OIDC and issue an installation token, so the app's private key need not be stored. Limited to private apps in the owning organization | A GitHub App private key stored as a secret, issuing 1-hour installation tokens |

Cloudflare Workers Builds, Cloudflare's own CI, connects to the repository itself and uses an API token that it manages for builds.

Rules for the trust policy:

- Pin the subject claims: repository plus branch or environment. A trust that accepts any branch or any repository in the org is close to a shared key.
- Give the role only the permissions that deploy needs.
- Require `id-token: write` only in the job that deploys.

## GitHub automation

- A GitHub App installation access token expires after 1 hour and carries only the permissions and repositories granted to the installation.
- Personal access tokens act as the person who made them and stop working if that person loses access. GitHub recommends fine-grained tokens over classic ones. Fine-grained tokens can have an expiry and per-repository permissions.
- Use a fine-grained PAT with an expiry only when a GitHub App cannot do the job, and scope it to the repositories and permissions needed.

## API keys, when unavoidable

- Issue one key per client, product, and environment. Never share one key across services or agents.
- Give it the narrowest permissions and an expiry.
- Store a hash, not the key, and keep a short prefix so the owner and secret scanners can identify it.
- Show the key once, at creation.
- Keep it in a secrets manager or refer to it with a 1Password `op://` reference. Never in a repo, a URL, a log, or chat.
- Rotate on a schedule and at once after a suspected leak. Support two active keys during rotation so callers can switch without downtime.
- Log which key was used, by its ID or prefix, never its value.

## Temporary sharing with a person

- Use a signed link that names one resource and one action, expires soon, and can be revoked.
- Presigned URLs, such as Amazon S3 presigned URLs, grant time-limited access to one object for one operation. Anyone holding the link can use it until it expires, so keep the lifetime short and send it over a private channel.
- Do not share your own login, session, or API key to give someone temporary access.

## Sources

All read on 2027-01-01.

- [GitHub Actions: OpenID Connect](https://docs.github.com/en/actions/concepts/security/openid-connect)
- [AWS IAM: Create an OpenID Connect identity provider](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html)
- [Google Cloud: Workload Identity Federation](https://cloud.google.com/iam/docs/workload-identity-federation)
- [Microsoft Entra: Workload identity federation](https://learn.microsoft.com/en-us/entra/workload-id/workload-identity-federation)
- [Cloudflare Workers: GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
- [Cloudflare Workers: Federated credentials (OIDC)](https://developers.cloudflare.com/workers/configuration/federated-credentials/)
- [Cloudflare: Create API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)
- [Cloudflare Workers Builds: Configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [GitHub Changelog: GitHub Apps now trust Actions workflows as credentials](https://blog.github.com/changelog/2026-12-18-github-apps-now-trust-actions-workflows-as-credentials/)
- [GitHub: Generating an installation access token for a GitHub App](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)
- [GitHub: Managing your personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
- [Amazon S3: Download and upload objects with presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)
- [RFC 7523, JWT Profile for Client Authentication and Authorization Grants](https://www.rfc-editor.org/rfc/rfc7523)
