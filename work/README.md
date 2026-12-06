# work

This directory is a placeholder. It is not a place to put employer content.

Employer skills, commands, agents, MCP config, prompts, and anything covered by an employment agreement belong in a separate private repository under the employer's org. Keep that repository private. Do not copy its contents here, and do not commit employer hostnames, internal URLs, customer names, or credentials to this public repository.

The private repo can use the same layer layout. A typical checkout has a `work/` directory (and, if you want, its own `core/` or `personal/`) with:

```text
work/
  skills/<name>/SKILL.md
  commands/
  agents/
  mcp/
```

On a machine that should see both, clone this repo and the private repo, then layer them. Later roots override earlier ones when a skill or command name collides:

```bash
bin/sync --from ~/src/employer-agents --layers core personal work
```

`bin/sync` reads this `work/` directory when `work` is in the layer list. There is nothing to link here on purpose. `bin/new-skill work ...` is refused so a skill is not scaffolded into the public tree by habit.

`RRSTACK_FROM` accepts the same extra checkouts, separated by the platform path separator (`:` on macOS and Linux).
