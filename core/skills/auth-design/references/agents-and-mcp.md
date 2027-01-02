# Agents and MCP servers

Depth for agent and MCP access in [SKILL.md](../SKILL.md). The goal: agents are first-class users, each with its own identity and only the access its task needs, and a person approves risky actions.

## An agent acting for a person

- The person grants access through OAuth 2.1 authorization code + PKCE, with a consent screen that names the agent and the scopes. The agent never receives the person's password or session cookie.
- Give the agent a token scoped to the task, not the person's full access. When the agent calls another service, use token exchange ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693)) to get a token with a narrower scope and the right audience. Delegation keeps the agent's identity visible in the token; impersonation hides it. Prefer delegation so the audit log shows which agent acted.
- Give each agent its own client identity. Do not let several agents share one credential.
- Split scopes into read and write at minimum, and separate risky actions (send, pay, delete, share, change permissions) into their own scopes.
- Risky actions need a person's approval. The agent proposes the action, gets a pending ID back, and carries it out only after approval. Approval is part of the API, not only a button in the UI.
- Make retries safe: an idempotency key so a retried call does not act twice.
- Let the person see and revoke each agent's access, and export their data so their agent can move to another provider ([agent commerce and the portable footprint](../../../../brain/principles/agent-commerce-and-portable-footprint.md)).
- Record in the audit log: the agent, the person it acted for, the scope, the action, whether approval was needed, and who approved.

## Agent to agent

- The calling agent authenticates as itself (workload identity, `private_key_jwt`, or mTLS) and, when it acts for a person, carries a delegated token for that person.
- The receiving service checks both: which agent is calling, and what the person allowed.
- Do not forward a token to a service it was not issued for.

## MCP servers

The MCP authorization spec (version 2026-07-28) applies to HTTP transports. Authorization is optional in MCP, but a remote server that holds user data should use it. A stdio server runs as the user who started it and reads credentials from its environment.

What the spec requires or recommends:

- **OAuth 2.1.** Authorization servers must implement OAuth 2.1.
- **Protected resource metadata ([RFC 9728](https://www.rfc-editor.org/rfc/rfc9728)).** MCP servers must implement it, and clients must use it to find the authorization server. The server points to it from the `WWW-Authenticate` header on a 401.
- **Authorization server metadata.** The authorization server must provide [RFC 8414](https://www.rfc-editor.org/rfc/rfc8414) metadata or OpenID Connect Discovery. Clients must support both.
- **Client registration.** Priority order: pre-registered client, then Client ID Metadata Documents, then Dynamic Client Registration ([RFC 7591](https://www.rfc-editor.org/rfc/rfc7591)), then asking the user. Clients and servers should support Client ID Metadata Documents, where the `client_id` is an HTTPS URL of a metadata document. Dynamic Client Registration is deprecated as of 2026-07-28 and kept for servers that do not support metadata documents.
- **Resource indicators ([RFC 8707](https://www.rfc-editor.org/rfc/rfc8707)).** Clients must send `resource` in both the authorization and token requests, naming the MCP server.
- **Audience.** The server must accept only tokens issued for itself, and must not accept or pass on other tokens. Clients must not send tokens other than ones issued by the server's authorization server.
- **No token passthrough.** A server must not forward the client's token to an upstream API. If it calls an upstream API, it uses its own credential or a token exchanged for that API.
- **Issuer check.** Clients must validate the `iss` response parameter ([RFC 9207](https://www.rfc-editor.org/rfc/rfc9207)) as the spec describes, to prevent mix-up attacks.
- **Tokens in headers.** Send the access token in the `Authorization` header on every request, never in the query string.
- **Scopes.** The server should name the needed scopes in `WWW-Authenticate`. Clients should request only what the operation needs, and ask for more through step-up authorization when a later call needs it.
- **Errors.** 401 when authorization is required or the token is invalid; 403 when the scopes are not enough.

The tool surface itself, including keeping secrets out of tool arguments and hiding tools a caller may not run, is in [mcp-server-design](../../mcp-server-design/references/checklist.md).

## Sources

All read on 2027-01-01.

- [MCP specification 2026-07-28: Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP specification 2026-07-28: Client Registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)
- [MCP specification 2026-07-28: Authorization Security Considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [MCP: Security Best Practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices)
- [RFC 8693, OAuth 2.0 Token Exchange](https://www.rfc-editor.org/rfc/rfc8693)
- [RFC 9728, OAuth 2.0 Protected Resource Metadata](https://www.rfc-editor.org/rfc/rfc9728)
- [RFC 8414, OAuth 2.0 Authorization Server Metadata](https://www.rfc-editor.org/rfc/rfc8414)
- [RFC 7591, OAuth 2.0 Dynamic Client Registration](https://www.rfc-editor.org/rfc/rfc7591)
- [OAuth Client ID Metadata Document, draft-ietf-oauth-client-id-metadata-document-03](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/03/)
