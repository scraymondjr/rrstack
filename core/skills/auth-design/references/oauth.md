# OAuth 2.1, OIDC, and token handling

Depth for the OAuth rules in [SKILL.md](../SKILL.md). OAuth 2.1 is still an Internet-Draft (draft-ietf-oauth-v2-1-18). Where it differs from OAuth 2.0, follow 2.1 and the security BCP, RFC 9700.

## Grants

| Grant | Status | Use |
| --- | --- | --- |
| Authorization code + PKCE | The grant for user delegation | Any client acting for a person: web, mobile, desktop, CLI with a browser, agents |
| Refresh token | Optional, issued with the access token | Keep a session going without asking the person again |
| Client credentials | For a client acting as itself | Service to service, with `private_key_jwt` or mTLS instead of a shared secret |
| Device authorization ([RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)) | Extension grant | Devices with limited input or no browser |
| Implicit (`response_type=token`) | Removed in OAuth 2.1, must not be used | None |
| Resource owner password credentials | Removed in OAuth 2.1, must not be used | None |

- PKCE: `code_challenge` and `code_verifier` are required, and authorization servers must enforce them. The only exception is a confidential client where the server has reasonable assurance that the client uses the OpenID Connect `nonce` correctly, and even then PKCE is still recommended. Use `S256`; `plain` does not protect the verifier.
- Native and desktop apps use the system browser, not an embedded web view. Desktop CLIs can receive the redirect on a loopback address. OAuth 2.1 says to prefer the IP literal `127.0.0.1` over `localhost`, and allows the port to vary for loopback redirects.

## Redirect URIs and request binding

- Register full redirect URIs. The authorization server must compare them with simple string comparison: case-sensitive, character by character, no normalization.
- Clients must prevent CSRF on the redirect. PKCE bound to the user agent session, a one-time `state` value, or the OIDC `nonce` can do this.
- Mix-up attacks: use a distinct redirect URI per authorization server, or check the `iss` authorization response parameter ([RFC 9207](https://www.rfc-editor.org/rfc/rfc9207)).

## Tokens

- **Access tokens:** keep them short-lived. RFC 9700 notes that refresh tokens let the server issue access tokens "with a short lifetime and reduced scope". Minutes is a common choice; pick the lifetime from the risk of the scopes.
- **Refresh tokens for public clients** must be sender-constrained or use rotation (RFC 9700). With rotation, each refresh returns a new refresh token and invalidates the old one. If an old one is used again, treat it as theft and revoke the whole grant.
- **Sender-constraining:** DPoP ([RFC 9449](https://www.rfc-editor.org/rfc/rfc9449)) proves possession of a key at the application level. mTLS ([RFC 8705](https://www.rfc-editor.org/rfc/rfc8705)) binds tokens to a client certificate.
- **Audience:** access tokens should be restricted to one resource server, or a small set. Clients can name the target with the `resource` parameter ([RFC 8707](https://www.rfc-editor.org/rfc/rfc8707)). A resource server must refuse a token that was not issued for it. The `aud` claim in [RFC 9068](https://www.rfc-editor.org/rfc/rfc9068) can carry the audience.
- **Scopes:** ask for the least privilege the task needs. Split read and write. Ask for more scopes later, when a feature needs them, instead of asking for everything up front.
- **Bearer tokens** in URLs leak through logs and history. Send them in the `Authorization` header.

## Storage

- Browser apps: the browser-based apps draft ranks a backend for frontend (BFF), which keeps tokens on the server and gives the browser a secure, HttpOnly, SameSite cookie, as the most secure pattern. `localStorage` is readable by any script on the origin, so do not keep high-value tokens there.
- Native apps and CLIs: use the OS keychain or credential store.
- Servers: keep client secrets and signing keys in a secrets manager. Never in the repo.

## Ending access

- Revocation ([RFC 7009](https://www.rfc-editor.org/rfc/rfc7009)): let a person or admin revoke a grant, and revoke on sign-out, password or passkey change, and suspected theft.
- Introspection ([RFC 7662](https://www.rfc-editor.org/rfc/rfc7662)): lets a resource server ask whether an opaque token is still active.
- Log each grant, consent, refresh, revocation, and failed check, with the client, user, scopes, and audience. Never log the token itself.

## Sign-in for people

- Use OIDC ([OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)) for sign-in. OAuth alone is for access, not identity.
- Offer passkeys ([WebAuthn Level 3](https://www.w3.org/TR/webauthn-3/)), which are phishing-resistant, in place of passwords where you can.
- Keep the app session in a secure, HttpOnly, SameSite cookie.

## Sources

All read on 2027-01-01.

- [OAuth 2.1, draft-ietf-oauth-v2-1-18](https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/18/)
- [RFC 9700, Best Current Practice for OAuth 2.0 Security](https://www.rfc-editor.org/rfc/rfc9700)
- [RFC 7636, PKCE](https://www.rfc-editor.org/rfc/rfc7636)
- [RFC 8628, Device Authorization Grant](https://www.rfc-editor.org/rfc/rfc8628)
- [RFC 10027, Best Current Practice for Security of Cross-Device Flows](https://www.rfc-editor.org/rfc/rfc10027)
- [RFC 9207, Authorization Server Issuer Identification](https://www.rfc-editor.org/rfc/rfc9207)
- [RFC 8707, Resource Indicators](https://www.rfc-editor.org/rfc/rfc8707)
- [RFC 9068, JWT Profile for OAuth 2.0 Access Tokens](https://www.rfc-editor.org/rfc/rfc9068)
- [RFC 9449, DPoP](https://www.rfc-editor.org/rfc/rfc9449)
- [RFC 8705, Mutual-TLS Client Authentication and Certificate-Bound Access Tokens](https://www.rfc-editor.org/rfc/rfc8705)
- [RFC 7009, Token Revocation](https://www.rfc-editor.org/rfc/rfc7009)
- [RFC 7662, Token Introspection](https://www.rfc-editor.org/rfc/rfc7662)
- [OAuth 2.0 for Browser-Based Applications, draft-ietf-oauth-browser-based-apps-27](https://datatracker.ietf.org/doc/draft-ietf-oauth-browser-based-apps/27/)
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
- [WebAuthn Level 3](https://www.w3.org/TR/webauthn-3/)
