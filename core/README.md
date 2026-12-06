# core

Generic skills, commands, agents, and MCP examples. Anything in this layer should be useful on a personal machine and a work machine, with no employer-specific material and no secrets.

| Path | What it is |
| --- | --- |
| `skills/artifact-source-map/` | Field-to-span provenance for an extraction. Missing fields stay empty |
| `skills/be-unreasonable/` | Proof, variations, and ambition to append to an agent brief |
| `skills/brief/` | Short catch-up: decisions, results, what is waiting, and next steps |
| `skills/idea-teardown/` | How a link works, who it is for, and what ideas it suggests |
| `skills/product-model/` | Product-model skill, imported intact (templates, examples, `scripts/status.py`) |
| `skills/rrstack/` | How to choose a layer and what is safe to commit |
| `skills/solution-shootout/` | A few distinct options, two working prototypes, side by side |
| `skills/stack-picker/` | Compare backend stacks from official docs and record the decision |
| `commands/` | Claude Code slash commands. These are symlinks into the product-model skill templates |
| `agents/` | Subagents for keeping a product model and for writing skills |
| `mcp/` | Example MCP configs. Not installed by `bin/sync` and not loaded by the plugin |
| `.claude-plugin/plugin.json` | Claude Code plugin manifest. The plugin root is this directory |

The Claude Code marketplace entry points here (`"source": "./core"`), so installing the `rrstack` plugin loads `skills/`, `commands/`, and `agents/` only. Personal and work layers stay on the machine and are applied with `bin/sync`.
