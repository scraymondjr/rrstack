---
type: pattern
title: Catalog, Config Store and Secret Vault
status: draft
tags:
  - services
  - configuration
  - secrets
related:
  - "[[principles/dependencies-as-first-class-risks]]"
related_skills:
  - project-diagrams
  - stack-picker
---

# Catalog, Config Store and Secret Vault

**Status: draft.** Only one part is in use: giving a command one key from a vault. The rest is a plan.

Keep one list of everything a project runs on. Attach the settings each item needs, and point to its secrets by name. That gives three nested layers, each with its own rules.

![The catalog holds the Config Store, which holds the Secret Vault. They supply agents, checks and live products, and the ADE shows the whole catalog.](catalog-config-secrets.png)

The picture's editable source is [catalog-config-secrets.html](catalog-config-secrets.html).

| Layer | Answers | Holds | Rules |
| --- | --- | --- | --- |
| **Catalog** | What do I have, where does it run, and what does it cost? | Services, domains, accounts, files | Every item names its owner and status |
| **Config Store** | What values does each item need, for test and for live? | Plain settings, and the names of secrets | Agents can read it and edit test values. Live changes go through review |
| **Secret Vault** | How does this get access? | Keys, client secrets, database logins, signing keys | Strict, below. Agents should not be able to browse it |

The catalog is the outer layer because some things you own, such as a domain or a design file, have no settings at all. The vault is separate storage: the project file holds only the names of secrets, so reading the file never reveals one.

## Plain or secret

Ask what a stranger could do with the value. If it gives access, it is a secret. If you are unsure, treat it as one.

| Usually plain | Always secret |
| --- | --- |
| OAuth client ID | OAuth client secret |
| Service address | Any address with a password or token in it, such as a database or webhook address |
| Feature switch, limit | API key, access token, signing key |

Plain does not mean public. Account IDs, private addresses, costs, and owners stay out of a public repo.

## One file per project

"Project" here means one app or site and its repo, which the ADE calls a product. Keep the file in that repo, so every change has a history and a review. If the repo is public, keep the file in a private repo instead, not in an ignored file inside the public one. A small made-up example:

```yaml
project: chore-chart
status: active            # or ended
vault: household-apps     # where the secrets are kept, recorded once
items:
  - name: sign-in
    kind: service
    provider: example-auth
    owner: sam
    status: live
    cost: 0 per month
    used_by: [web app]
    settings:
      test: { client_id: chore-chart-test }
      live: { client_id: chore-chart }
    secrets:
      - { name: SIGN_IN_CLIENT_SECRET, created: 2026-12-01 }
  - name: chores.example
    kind: domain
    owner: sam
    status: live
    cost: 12 per year
    renews: 2027-06-01
    used_by: [web app]
```

`secrets` lists names and dates, never values. The vault holds a separate value for test and for live. The date is when the live one was made.

## Rules for the vault

- **Least access.** Each key does one job for one project, and expires when the provider allows it.
- **One key per command.** Do not load every key into every terminal. Give a command only the key it needs.
- **Hidden where possible.** Prefer a proxy that adds the key to the request, so the agent never holds it. A key handed to a command can still be read by that command. `bin/setup` sets this up; [docs/secrets.md](../../docs/secrets.md) covers the choices and their limits.
- **Never in chat, code, or logs.** A key that appears in one is exposed, and deleting the line does not remove it from git history. Replace it and turn off the old one. If a stranger may already have it, turn it off first.
- **Replaceable storage.** Projects refer to each secret by name and record the vault once, so the storage can change.

## Keep it true

A list kept by hand goes stale. On a schedule, compare it with what the providers report and with the settings the code reads. Flag anything missing on either side. Flag it only: a mismatch is not permission to delete.

The list should then answer three questions: what breaks if this key is replaced, what is being paid for, and what is left over from a project that ended.

## Try it on one project first

Write the file for one real project, use it for two weeks, and keep it only if it answers those three questions and the check finds nothing missing.

The ADE already plans to list each product's services. Its [ontology](../../tooling/ade/ONTOLOGY.md) says what a service records: test or live, where the key is kept, and what breaks without it. This page adds assets and settings around that.

---

## Timeline

- **2026-12-27:** Seeded as a draft. It began as a secret vault for agents, widened to deployment settings and plain values such as client IDs, then to a catalog of services and assets as the outer layer. The full pattern has not been tried on a project.
