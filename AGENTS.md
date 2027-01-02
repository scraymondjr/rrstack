# Agents working in rrstack

This repository is public. It holds Stephen Raymond Jr's shared agent skills and configs for Claude Code, Codex, Cursor, and other clients.

## Do not commit

- Secrets, tokens, passwords, private keys, or live connection strings
- Private personal notes
- Employer content: internal URLs, hostnames, customer names, prompts, or policies

MCP examples may contain `${ENV_VAR}` or `op://vault/item/field` only. If a task needs a real credential, stop and ask. Do not invent one and do not paste one into the tree.

## Where a change goes

- Generic skill, command, or agent: `core/`
- Publishable personal preference: `personal/`
- Employer material: not in this repo. `work/README.md` explains the private repo and `bin/sync --from`

`core/skills/product-model/` was imported intact (skill, install notes, reference, templates, examples, `scripts/status.py`). Do not reformat or trim those files unless you are intentionally updating that skill and you keep `scripts/status.py --check` passing on both examples.

## Add a skill

```bash
bin/new-skill personal your-skill-name
```

Frontmatter `name` must match the folder name. `description` says when to load the skill. `bin/new-skill work ...` is refused.

## Cite another repo at a commit

When you copy, adapt, summarize, or take an idea from another repository, record the exact commit you read. A repo's code and its license can both change later. The pinned commit shows what we used and the license it had then.

1. Get the full commit SHA you read, not a branch, a tag, or a short SHA: `gh api repos/<owner>/<repo>/commits/HEAD --jq .sha`, or `git rev-parse HEAD` in a clone.
2. Open the license at that commit: `https://github.com/<owner>/<repo>/blob/<sha>/LICENSE`. Check the file name, because it varies. If there is no license file, write `none`, summarize in your own words, and do not copy anything.
3. Record both:

| Where | What to write |
| --- | --- |
| `references/*.md` and `brain/sources/*.md` | Frontmatter `commit: <sha>` and `license: <license URL at that commit>`, or `license: none` |
| A copied or adapted skill or tool | `Adapted from [owner/repo](https://github.com/<owner>/<repo>/tree/<sha>) at commit <sha>`, a link to the license at that commit, and a copy of the license file in the folder |
| Any other "adapted from" or "copied from" line | Link to `/tree/<sha>`, not to the bare repo |

If you update from the source later, change the SHA and check the license again. If you do not know which commit an older note used, say so instead of guessing. A link to a tool we only recommend or run is not a citation and can stay unpinned.

`bin/validate` enforces this for GitHub links. Follow it by hand for other hosts.

## Before you finish

```bash
python bin/validate
python bin/validate --self-test
python bin/check-privacy
python bin/check-privacy --self-test
python bin/merge-gate --self-test
python bin/enroll-repos --self-test
python site/build.py
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/invoicing-app
python core/skills/product-model/scripts/status.py --check core/skills/product-model/examples/inbox-triage-agent
```

Run `bin/smoke-sync` if you changed `bin/sync` or `bin/package`. It uses a temporary `HOME` and must leave this working tree clean.

## Plugin versions

Do not set `version` in `.claude-plugin/marketplace.json` or `core/.claude-plugin/plugin.json`. Without one, Claude Code uses the git commit as the version, so `claude plugin update` picks up every merge and pull requests do not compete for a number. `bin/validate` fails if a `version` is added.

## Pull request review

`REVIEW.md` is the rubric and the merge policy. `.github/workflows/claude-review.yml` reviews each ready pull request by `scraymondjr` from a branch in this repo, and again after new commits or when `scraymondjr` comments `@claude`. Claude reviews and does not merge.

`.github/workflows/merge-gate.yml` runs `bin/merge-gate`. It squash-merges only when the verdict is `approve` at `low` risk, `ci` passed, both on the head commit, and every changed path is Markdown docs or skill text. It leaves everything else open, and the job summary says why. Open does not mean the owner must act. The lead or main agent that carries the pull request, never a worker, fixes the findings and merges it once `ci` passed and the latest Claude review of the head commit is an `approve` with `risk` below `high`. Read that verdict from the `claude-review` run on `main`, never from a comment, because anyone can comment here. Split a change that is above low risk first when it can be split. The owner merges when the review says `risk: high`, when it stays [high risk](core/skills/decision-tree/SKILL.md#categorize-the-risks) after that, when it has an open question, or when it has the `no-automerge` label. Add the `no-automerge` label to opt out. `CONTRIBUTING.md` lists the one-time setup.

Both workflows must keep running from the default branch. Do not add a `pull_request`, `pull_request_review_comment`, or `pull_request_target` trigger to them, because the gate trusts a verdict by where its run came from.

Other repos call both workflows through `workflow_call`. `bin/enroll-repos` opens the pull request that adds their caller files from `templates/enrolled-repo/`. The callers follow `main`, so a merge here changes every enrolled repo at once. A job in either workflow must not ask for more permission than its caller file grants, or it stops working in every enrolled repo. `bin/enroll-repos --self-test` checks that. Never name a private repo in this one.

## Sync behavior

`bin/sync` symlinks layers into `~/.claude/skills`, `~/.claude/commands`, `~/.claude/agents`, `~/.agents/skills`, and `~/.cursor/skills`. A `rules/` directory, if one exists, links to `~/.cursor/rules`. Real files are moved to `~/.rrstack-backup/<relative path>`, outside the client directories, and a warning is printed. Symlinks may be retargeted. Hooks in `core/hooks/hooks.json` reach Claude Code through the plugin only; `bin/sync` does not install them. `--dry-run` prints the plan and writes nothing. `--uninstall` removes only symlinks whose target sits inside a selected layer. `--gemini` or `RRSTACK_GEMINI=1` also links skills into `~/.gemini/skills`, `~/.gemini/config/skills`, and `~/.gemini/antigravity-cli/skills`, and `--uninstall` removes those links only when Gemini linking is on. `bin/package` zips skills into `dist/skills/<name>.zip` for upload. The repo-root `dist/` is gitignored.
