# Auth review checklist

Use when designing or reviewing sign-in or access for an app, API, or MCP server.

## Every credential

- [ ] Each person, service, CI job, and agent has its own identity. No shared keys.
- [ ] Credentials are short-lived, or have an expiry and a rotation plan.
- [ ] Each credential has the narrowest scopes and is bound to its audience.
- [ ] Every credential can be revoked without a redeploy.
- [ ] Logs show which principal used which credential, and never contain the credential.

## People

- [ ] Sign-in uses OIDC, with passkeys offered where possible.
- [ ] Sessions live in secure, HttpOnly, SameSite cookies.
- [ ] High-value tokens are not stored in `localStorage`.

## OAuth

- [ ] Authorization code + PKCE (S256) for every client.
- [ ] No implicit grant and no password grant.
- [ ] Redirect URIs are matched exactly.
- [ ] CSRF and mix-up protections are in place (PKCE, `state`, `nonce`, `iss`).
- [ ] Access tokens last minutes. Public-client refresh tokens rotate with reuse detection, or are sender-constrained.
- [ ] Access tokens are audience-restricted, and the resource server checks the audience.
- [ ] Scopes are least-privilege, with more requested only when needed.
- [ ] Revocation works, and grants are logged.

## Services and CI

- [ ] Service-to-service calls use workload identity, `private_key_jwt`, or mTLS, not a shared secret.
- [ ] CI deploys with OIDC federation where the target supports it, with trust pinned to the repository and branch or environment.
- [ ] Where federation is not supported, the CI token is narrowly scoped, expiring, and stored as a CI secret.
- [ ] GitHub automation uses a GitHub App installation token, not a personal access token.

## Agents and MCP

- [ ] Agents get delegated, task-scoped tokens, not the person's password, cookie, or full-access token.
- [ ] Each agent has its own identity, and the audit log shows which agent acted for which person.
- [ ] Risky actions need a person's approval, and retries cannot act twice.
- [ ] A remote MCP server follows MCP authorization: protected resource metadata, resource indicators, audience checks.
- [ ] The MCP server never accepts or forwards a token meant for another service.
- [ ] A person can see and revoke each app's and agent's access.

## API keys and sharing

- [ ] Any unavoidable API key is per client, scoped, expiring, hashed at rest, and kept in a secrets manager or `op://` reference.
- [ ] No secret is in the repo, a URL, a log, or chat.
- [ ] Temporary sharing uses a signed, expiring, single-purpose link, not a shared login.
