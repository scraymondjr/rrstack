# core

Generic skills, commands, agents, and MCP examples. Anything in this layer should be useful on a personal machine and a work machine, with no employer-specific material and no secrets.

| Path | What it is |
| --- | --- |
| `skills/product-model/` | Product-model skill, imported intact (templates, examples, `scripts/status.py`) |
| `skills/product-discovery/` | Companion to product-model. Checks that the app is the right thing to build, and that the build still matches. Templates for `product/discovery/` live in the skill folder |
| `skills/multi-agent-build/` | Coordinator, orchestrator, and worker handoffs. The coordinator owns the discovery notes. Queue, proof, and `AGENTS.md` templates live in the skill folder |
| `skills/rrstack/` | How to choose a layer and what is safe to commit |
| `skills/visual-first/` | Present information visually first: a diagram, chart, table, or image carries the point, and words stay in a supporting role |
| `skills/agent-history/` | Ingest Claude Code and Codex session logs into SQLite, redact secrets, and query repeats, cost, and runaway spend |
| `commands/` | Claude Code slash commands. These are symlinks into the product-model skill templates |
| `agents/` | Subagents for keeping a product model and for writing skills |
| `mcp/` | Example MCP configs. Not installed by `bin/sync` and not loaded by the plugin |
| `.claude-plugin/plugin.json` | Claude Code plugin manifest. The plugin root is this directory |

The Claude Code marketplace entry points here (`"source": "./core"`), so installing the `rrstack` plugin loads `skills/`, `commands/`, and `agents/` only. Personal and work layers stay on the machine and are applied with `bin/sync`.
