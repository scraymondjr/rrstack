---
name: auth-design
description: >
  Use when designing or reviewing how people, services, CI, or agents
  authenticate and get access to an app, API, or MCP server, or when someone
  proposes sharing an API key. Picks short-lived, scoped credentials per
  principal, applies OAuth 2.1 best practice, and covers agent and MCP auth.
---

# Auth design

Use this when you design or review sign-in or access for an app, API, or MCP server, or when someone suggests handing out an API key. [mcp-server-design](../mcp-server-design/SKILL.md) covers an MCP server's tool surface; this skill covers who gets in and with what credential. [stack-picker](../stack-picker/SKILL.md) chooses the provider.

## Core rule

**Prefer short-lived, scoped, revocable, auditable credentials issued to one principal over long-lived shared secrets.**

- **Short-lived:** minutes to hours, not months. Expiry limits the damage if it leaks.
- **Scoped:** only the permissions this job needs, for this resource.
- **Revocable:** you can turn it off at once, without redeploying.
- **Auditable:** logs show which user, service, job, or agent used it.
- **One principal:** each person, service, CI job, and agent gets its own identity. Never share one key across them.

A long-lived API key fails most of these: it lives until someone rotates it, is often shared, and its logs cannot tell callers apart.

## Who needs access

| Who needs access | Use this | Avoid this |
| --- | --- | --- |
| A person signing in to your app | OIDC sign-in, passkeys where you can, a server-side session in a secure, HttpOnly cookie | Passwords you store yourself; tokens in `localStorage` |
| A person letting another app or agent use their data | OAuth 2.1 authorization code + PKCE, narrow scopes, a clear consent screen, short access tokens, rotating refresh tokens | Asking for the person's password; the implicit or password grant |
| A CLI, TV, or device with no browser or keyboard | Device authorization grant ([RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)), or a loopback redirect (`http://127.0.0.1`) + PKCE for a desktop CLI | Pasting a long-lived token into the device |
| Your backend calling another service | Workload identity, or client credentials with `private_key_jwt` ([RFC 7523](https://www.rfc-editor.org/rfc/rfc7523)) or mTLS ([RFC 8705](https://www.rfc-editor.org/rfc/rfc8705)) | A shared client secret or API key copied between services |
| CI/CD deploying to a cloud | OIDC workload identity federation: the job trades its GitHub OIDC token for short-lived cloud credentials (AWS, Google Cloud, Azure) | A long-lived cloud key stored as a CI secret |
| CI/CD deploying where federation is not supported (for example Cloudflare, see below) | A narrowly scoped API token with an expiry, stored as a CI secret, one per product and environment | An account-wide or non-expiring token |
| An agent acting for a person | A delegated OAuth token scoped to the task, downscoped with token exchange ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693)), a human approval for risky scopes, and its own agent identity | The person's password, session cookie, or full-access token |
| An MCP server | MCP authorization: OAuth 2.1, protected resource metadata, resource indicators, tokens checked for this server's audience | Accepting or forwarding tokens meant for another service |
| Automation on GitHub | A GitHub App installation token (expires after 1 hour), or Actions OIDC federation to the app where available | A personal access token, especially a classic one with no expiry |
| Sharing something with a person for a while | A signed, expiring, single-purpose link or presigned URL | Sharing your own login or a permanent public link |

```mermaid
flowchart LR
  P[Person] -- "OIDC sign-in, passkeys" --> APP[Your app]
  APP -- "session cookie" --> API[Your API and service layer]
  C[Other app or agent] -- "OAuth 2.1 code + PKCE, consent" --> AS[Authorization server]
  AS -- "short-lived, scoped, audience-bound token" --> C
  AG[Agent acting for a person] -- "delegated token, downscoped" --> AS
  C -- "Bearer token" --> MCP[API or MCP server]
  AG -- "Bearer token" --> MCP
  CI[CI job] -- "OIDC token" --> CL[Cloud: short-lived credentials]
  SVC[Backend service] -- "workload identity, private_key_jwt, mTLS" --> API
  MCP --> API
```

## OAuth best practices

Details and sources: [references/oauth.md](references/oauth.md).

- Use authorization code + PKCE (S256) for every client, public or confidential. OAuth 2.1 drops the implicit and password grants.
- Match redirect URIs by exact string comparison. No wildcards.
- Protect against CSRF and mix-up: PKCE bound to the session, `state`, OIDC `nonce`, and the `iss` response parameter.
- Keep access tokens short-lived (minutes). Refresh tokens for public clients must be rotated (one-time use, with reuse detection) or sender-constrained.
- Bind tokens to a sender with DPoP ([RFC 9449](https://www.rfc-editor.org/rfc/rfc9449)) or mTLS where the risk justifies it.
- Restrict each access token to its audience ([RFC 8707](https://www.rfc-editor.org/rfc/rfc8707) resource indicators). The resource server rejects tokens meant for someone else.
- Ask for least-privilege scopes, and ask for more only when a feature needs them.
- Keep tokens on the server or in the OS keychain. Do not put high-value tokens in browser `localStorage`.
- Support revocation ([RFC 7009](https://www.rfc-editor.org/rfc/rfc7009)), and log every grant, refresh, and revocation.

## When an API key is unavoidable

Some third-party services only offer API keys. Then:

- One key per client, product, and environment, with the narrowest permissions and an expiry.
- Store only a hash of keys you issue, plus a visible prefix so secret scanners can spot leaks.
- Keep it in a secrets manager, or refer to it with a 1Password `op://` reference. Never commit it, paste it in chat, or log it.
- Rotate it on a schedule and at once if it may have leaked. Record its name, not its value ([catalog, config and secrets pattern](../../../brain/patterns/catalog-config-secrets.md)).

## For apps we build

Vendor-neutral defaults. No auth provider is the default.

- Pick a hosted auth provider that supports OAuth 2.1 and OIDC, and passkeys. Record the choice with [stack-picker](../stack-picker/SKILL.md).
- Build the service layer first. The app for people and the API or MCP server for agents both call it, and both enforce the same permissions.
- Expose remote MCP with OAuth as the MCP authorization spec describes ([references/agents-and-mcp.md](references/agents-and-mcp.md)).
- Give each agent its own identity and delegated, task-scoped tokens. A person approves risky actions, and the audit log records which agent acted.
- Let CI deploy with OIDC federation where the target supports it.

## Review

Run [references/checklist.md](references/checklist.md) when you design or review auth.

## References

- [references/oauth.md](references/oauth.md): OAuth 2.1 and OIDC details, grants, tokens, storage, sources
- [references/machine-and-ci.md](references/machine-and-ci.md): services, CI/CD federation, GitHub automation, API keys, share links
- [references/agents-and-mcp.md](references/agents-and-mcp.md): agents acting for people, MCP authorization, approvals and audit
- [references/checklist.md](references/checklist.md): review checklist
