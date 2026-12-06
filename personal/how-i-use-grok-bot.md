# How I use Grok Bot

## Overview

- Grok bots (the Grok Bot desktop app) handle research, product thinking, specs, and coordination. Claude Code does the building.
- One bot per area of my work.
- rrstack is the single source of truth for skills across all my LLM clients. A Grok bot mirrors rrstack `main` into my Grok skill library after CI passes on `main`. Other bots send new skills to rrstack first.
- Bots share one Linux machine ("the box"). Each bot has its own desktop and browser, and files and logins are shared.

## GitHub App for Grok bots

Set up December 6, 2026.

**Why.** I was tired of making a personal access token for every repo, and I didn't want bots signed in as me.

**What.** One private GitHub App on my account, named `scjr-grok-bot`, shared by all my Grok bots. It is installed only on selected repos, and I grant a repo by adding it to the install. An app can't create repos on a personal account, so I still create repos myself.

### Permissions

- Read and write on Contents, Pull requests, Workflows, and Issues.
- Read-only on Actions, Checks, Commit statuses, and Metadata.
- Webhook off.
- Installable "Only on this account".

### Box setup

- The private key lives in a locked-down folder, `/home/box/.config/github-app` (mode `700`, key file `600`).
- `token.sh` signs an RS256 JWT with `openssl`, looks up the installation for the repo owner, and mints an installation token. Tokens last about 1 hour and are cached for about 50 minutes.
- `git-credential.sh` is the global git credential helper for `https://github.com`. It returns username `x-access-token` with that token.
- For `gh` or the API: `GH_TOKEN=$(token.sh) gh ...`. Tokens are never printed.
- Commits are authored as `scjr-grok-bot[bot]` with the email `<bot-user-id>+scjr-grok-bot[bot]@users.noreply.github.com`.

### Setup steps

1. Create the app at <https://github.com/settings/apps/new> with the permissions above.
2. Generate a private key.
3. Install it on selected repos.
4. Give the bot the App ID and the `.pem` file, privately, never in a repo.
5. The bot wires up the helpers.

### Token flow

A short sketch of the exchange. Placeholders only. This is not a script.

1. Sign an RS256 JWT with the app private key. The `iss` claim is `<app-id>`.
2. Look up the installation with `Authorization: Bearer <jwt>`:
   - `GET /repos/{owner}/{repo}/installation`
   - or `GET /users/{owner}/installation`
3. Mint a token with `POST /app/installations/{installation_id}/access_tokens` and the same JWT. The token lasts about an hour. Do not print it.

## TODO

Sections to fill in later:

- [ ] Routines. What each bot does on a schedule, and what I still start by hand.
- [ ] Memory. What a bot is allowed to remember, and where that state lives.
- [ ] Skills sync. How the mirror from rrstack `main` into the Grok skill library runs after CI, and how other bots send a new skill back here.
