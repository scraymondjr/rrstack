# personal

Preferences and skills that are specific to the owner and still safe to publish. `bin/sync` installs this layer by default, after `core`, so a personal skill with the same name replaces the core one for that machine.

This repository is public. Do not commit secrets, tokens, private notes, or anything you would not paste into a public gist. Private personal material belongs in a separate private repository that uses the same layout. Install it beside this one:

```bash
bin/sync --from ~/src/my-private-skills --layers core personal
```

Later checkouts win when a destination name collides.

`personal/skills/personal-defaults/` is a starter you should edit. Scaffold another skill with:

```bash
bin/new-skill personal your-skill-name
```

`commands/`, `agents/`, and `mcp/` are here so the layer has the same shape as `core/`. MCP files in this directory are still examples: references only, and `bin/sync` will not install them into a live client config.

[How I use Grok Bot](how-i-use-grok-bot.md) is the owner's note on running Grok bots with this stack. It is a note, not a skill, so `bin/sync` does not install it.
