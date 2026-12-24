# Migration checklist

Use when an app moves from one provider to another.

1. Inventory what is vendor-specific: data, auth users and password hashes, OAuth clients/tokens, storage objects, realtime channels, functions/cron, RLS/permission rules, env vars and secrets, webhooks, DNS/custom domains.
2. Pick the target with the [stack picker](../SKILL.md) workflow; spike the riskiest piece (usually auth and authorization rules).
3. Data: schema + data export/import; verify row counts and checksums; plan for IDs and timestamps.
4. Auth: can users be migrated with their hashes and social links, or must they re-login? Re-issue MCP/OAuth client registrations; plan token invalidation.
5. Authorization: port rules and re-run the security test suite (e.g. secrecy tests) against the new stack before cutover.
6. Cutover plan: freeze or dual-write window, DNS/TTL, rollback path, communication to users.
7. After: monitor errors, then decommission the old project and rotate all secrets.
