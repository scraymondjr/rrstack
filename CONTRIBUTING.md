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

[REVIEW.md](REVIEW.md) is the rubric. When `scraymondjr` or `scjr-grok-bot[bot]` comments `@claude` on a pull request, `.github/workflows/claude-review.yml` runs Claude Code against that rubric. Other commenters do not start the job. Claude posts one comment that ends in a `review-verdict` block. It does not push or merge. Fork pull requests are not reviewed.

The Grok coordinator (the `scjr-grok-bot` GitHub App) writes the `@claude` brief when a pull request opens or updates, reads the verdict, and merges from outside this repository. It auto-merges only when the verdict is `approve`, the risk is not `high`, CI is green, the author is `scraymondjr` or `scjr-grok-bot[bot]`, and the pull request has no `no-automerge` label. High risk goes to the owner. Anything else goes back to the author agent. The app merges. A `GITHUB_TOKEN` merge would not start downstream workflows.

One-time setup:

1. Run `claude setup-token` and add the token as the Actions secret `CLAUDE_CODE_OAUTH_TOKEN`.
2. Allow the `scjr-grok-bot` app to merge on this repository (Contents and Pull requests write).
3. Create a `no-automerge` label. Add it to a pull request to opt out of auto-merge.
4. Optional: add private denylist terms as the Actions secret `RRSTACK_PRIVACY_DENYLIST` (newline- or comma-separated). Do not commit those terms.

Until the secret exists, a trusted `@claude` comment fails the review job. The `ci` workflow does not need the secret.
