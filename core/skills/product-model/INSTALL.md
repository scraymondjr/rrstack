# Install the product-model skill

This folder is an [Agent Skill](https://agentskills.io): a `SKILL.md` plus templates, a status script, and reference files. Claude Code, Codex, and other agents that implement the open skill format can load it. The skill is generic; it does not assume a particular product or company.

You still copy a thin `product/` tree, `AGENTS.md`, and `scripts/status.py` **into each repo you want to model**. The skill teaches agents how to use those files. The model itself stays in the repo, next to the code.

Requires **Python 3.10+** to run `scripts/status.py` (stdlib only).

## Claude Code

### Project (shared with everyone who works in the repo)

From the repo root, with this skill folder available as `product-model/`:

```bash
mkdir -p .claude/skills .claude/commands
cp -R /path/to/product-model .claude/skills/product-model
cp .claude/skills/product-model/templates/claude-commands/*.md .claude/commands/
```

A symlink works too, if you keep the skill in a shared location:

```bash
ln -s /path/to/product-model .claude/skills/product-model
```

Claude Code loads project skills from `.claude/skills/<name>/`. The slash commands become `/next-uc` and `/update-model`. The skill itself may also be offered as `/product-model` or picked automatically when your request matches its description (planning features, starting work, updating status, defining a release).

### Personal (every repo on your machine)

```bash
mkdir -p ~/.claude/skills ~/.claude/commands
cp -R /path/to/product-model ~/.claude/skills/product-model
cp ~/.claude/skills/product-model/templates/claude-commands/*.md ~/.claude/commands/
```

## Codex and other agents that read `.agents/skills/`

Codex, and several other tools, look in `.agents/skills/` (project) or `~/.agents/skills/` (personal). The same folder works:

```bash
mkdir -p .agents/skills
cp -R /path/to/product-model .agents/skills/product-model
```

Or, to serve both Claude Code and Codex from one copy:

```bash
mkdir -p .agents/skills .claude/skills
cp -R /path/to/product-model .agents/skills/product-model
ln -s ../../.agents/skills/product-model .claude/skills/product-model
```

Add a pointer in the repo's `AGENTS.md` so Codex looks here even if skill auto-discovery is off:

```markdown
When starting or continuing product work, planning features, deciding what
to build next, updating status after a change, or defining a milestone or
release, follow the product-model skill in `.agents/skills/product-model/`
(see its SKILL.md). Run `python scripts/status.py --next` at session start
and `python scripts/status.py --check` before you call the work done.
```

## After the skill is installed: bootstrap the repo

The skill is not a substitute for the in-repo model. In each product repo:

```bash
# Classic app (screens). For an agent, copy templates/agentic/ instead.
cp -R /path/to/product-model/templates/product product
cp /path/to/product-model/templates/AGENTS.md AGENTS.md
cp /path/to/product-model/templates/CLAUDE.md CLAUDE.md
mkdir -p scripts
cp /path/to/product-model/scripts/status.py scripts/status.py
chmod +x scripts/status.py
python scripts/status.py --check
```

If the repo already has an `AGENTS.md` or `CLAUDE.md`, merge the product-model rules instead of overwriting. Then fill `product/` (procedure A or B in `SKILL.md`).

## Using it

- Ask the agent to start the next use case, plan a feature, update the model, or check whether a milestone is ready to ship.
- In Claude Code, `/next-uc` and `/update-model` run those loops directly.
- Daily: `python scripts/status.py --next` → work only that use case → verify → `python scripts/status.py --check`.
- Put `python scripts/status.py --check` in CI or a pre-merge hook once the model exists. It exits non-zero on warnings.

Worked examples (an invoicing app and an inbox-triage agent) are under `examples/`. They are reference only; do not copy them into a real repo as if they were your product.
