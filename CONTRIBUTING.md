# Contributing

This repository is public. Do not commit secrets, tokens, credentials, private notes, or employer content. MCP examples use environment variables or `op://` 1Password references only. [AGENTS.md](AGENTS.md) has the rules for where a change goes.

## Validation

`bin/validate` checks:

- every `<layer>/skills/<name>/SKILL.md` has frontmatter with `name` and `description`
- `name` matches the folder name
- every `references/<slug>.md` has frontmatter with `title` and `url`
- a source note about a GitHub repo pins `commit` and `license`, and every "adapted from" or "copied from" GitHub link points at a full commit SHA
- marketplace and plugin manifests agree on the `rrstack` plugin
- MCP example JSON parses, and sensitive fields are references rather than literal secrets
- tracked text does not contain obvious tokens (GitHub, AWS, Slack, OpenAI, Anthropic, private keys) or a credential assignment whose value is not a reference or a placeholder
- `bin/check-privacy` finds no secrets, personal data, private machine paths, or denylist hits

```bash
python bin/validate
python bin/validate --self-test
python -m unittest discover -s core/skills/agent-history/tests
python -m unittest discover -s core/skills/artifact-source-map/tests
python -m unittest discover -s core/skills/keep-focus/tests
python bin/check-privacy
python bin/check-privacy --staged
python bin/check-privacy --diff origin/main
python bin/check-privacy --self-test
python bin/merge-gate --self-test
python bin/enroll-repos --self-test
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/invoicing-app
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/inbox-triage-agent
bin/smoke-sync
```

`bin/check-privacy` is the privacy gate. The default scan walks tracked files and untracked files that git is not ignoring. `--staged` is the pre-commit check. `--diff origin/main` scans added and modified lines against `main`. Optional private terms load from gitignored `.privacy-denylist.local` (one term per line) and from `RRSTACK_PRIVACY_DENYLIST`. A denylist hit prints the file, line, and entry index, never the term. Allow one line with `privacy-allow: <reason>` on that line or the line above. `.privacy-allowlist` holds the few public exceptions already in this tree.

Optional pre-commit hook:

```bash
printf '%s\n' '#!/bin/sh' 'exec python bin/check-privacy --staged' > .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
```

GitHub Actions runs those checks on push and pull request. CI passes `secrets.RRSTACK_PRIVACY_DENYLIST` into the privacy gate; an unset secret is fine. `scripts/status.py` is Python 3.10+ and uses the standard library only. `--check` exits non-zero when a product model has warnings. Both checked-in examples are clean.

## Pull request review

[REVIEW.md](REVIEW.md) is the rubric and the merge policy. When `scraymondjr` opens, reopens, or marks ready a pull request from a branch in this repository, or pushes to it, `.github/workflows/claude-review.yml` runs Claude Code against that rubric. Pull requests by `scjr-grok-bot[bot]` are reviewed the same way, but never merge automatically. `scraymondjr` can comment `@claude` in the conversation for another review. An `@claude` in an inline review comment does not start one, and neither does anyone else's comment. The review is posted as one comment that ends in a `review-verdict` block. Fork pull requests are not reviewed.

The result is also the commit status `claude-review`. Do not merge until it is `success` on the head commit. Its description says what to do next, and [REVIEW.md](REVIEW.md#status-on-the-commit) lists every state.

`.github/workflows/merge-gate.yml` then squash-merges the pull request if it is low risk and everything passed. Low risk means Markdown docs and skill text only. Anything else stays open for the owner, and the job summary of the `merge-gate` run says why.

One-time setup:

1. Run `claude setup-token`.
2. Add the token as the Actions secret `CLAUDE_CODE_OAUTH_TOKEN`.
3. Create a `no-automerge` label. Add it to a pull request to opt out of auto-merge. Removing it starts nothing, so comment `@claude` after you do.
4. Optional: add private denylist terms as the Actions secret `RRSTACK_PRIVACY_DENYLIST` (newline- or comma-separated). Do not commit those terms.

Until `CLAUDE_CODE_OAUTH_TOKEN` exists, reviews are skipped with a notice and nothing merges automatically. The `ci` workflow does not need the secret.

## Review in your other repos

`bin/enroll-repos` sets up the same review and merge in other `scraymondjr` repos, public or private. It prints the plan and changes nothing until you add `--apply`:

```bash
bin/enroll-repos scraymondjr/app scraymondjr/site:reviews-only
read -rs CLAUDE_CODE_OAUTH_TOKEN && export CLAUDE_CODE_OAUTH_TOKEN   # paste the token
bin/enroll-repos --apply scraymondjr/app scraymondjr/site:reviews-only
```

For each repo, `--apply` creates the `no-automerge` label, sets the secret, and opens a pull request with the caller files. You merge that pull request. `gh` needs a login with the `repo` and `workflow` scopes.

| Repo | What it gets |
| --- | --- |
| Every CI workflow runs on each push to any branch | Reviews, and documentation-only pull requests merge by themselves |
| No CI, or a workflow runs on pull requests but not on every branch push | Reviews only |
| `:reviews-only` after the name | Reviews only |

- **Turning on merges later:** give the CI workflow a plain `push:` trigger with no branch or path filter, then run the command again.
- **After you add, rename, or remove a CI workflow:** run the command again. The caller file names each one.
- **Repo guidance:** a `REVIEW.md` on the repo's default branch adds to the review. It cannot loosen the merge rules.
- **After a merge by the gate:** other push workflows, such as a deploy, do not start, because GitHub does not start them for `GITHUB_TOKEN`. CI starts only if it has a `workflow_dispatch` trigger.
- **Shared repos:** anyone who can push a branch to a repo can read its secrets, so they could read the token. The command names those people.
- **Stopping:** delete the three caller files and the `CLAUDE_CODE_OAUTH_TOKEN` secret.
