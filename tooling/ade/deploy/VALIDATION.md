# What was checked

The original kit was dry-run on a development machine. **No server was created, and `bootstrap.sh` has only ever been dry-run.**

## Tests

`npm test` in `tooling/ade/` covers the deploy scripts against throwaway folders: sync, keep-server-changes, backup, and bootstrap dry-run.

## Not verified (needs a real server)

- That a private HTTPS reverse proxy passes the public `Host` header to the app.
- Firewall, SSH, swap, user, and package steps on a fresh server.
- Claude signing in with a token on that server.
