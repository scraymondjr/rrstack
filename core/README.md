# core

Generic skills, commands, agents, and MCP examples. Anything in this layer should be useful on a personal machine and a work machine, with no employer-specific material and no secrets.

| Path | What it is |
| --- | --- |
| `skills/artifact-source-map/` | Field-to-span provenance for an extraction. Missing fields stay empty |
| `skills/be-unreasonable/` | Proof, variations, and ambition to append to an agent brief |
| `skills/idea-teardown/` | How a link works, who it is for, and what ideas it suggests |
| `skills/product-model/` | Product-model skill, imported intact (templates, examples, `scripts/status.py`) |
| `skills/product-discovery/` | Companion to product-model. Checks that the app is the right thing to build, and that the build still matches. Templates for `product/discovery/` live in the skill folder |
| `skills/multi-agent-build/` | Lead, worker, and reviewer handoffs, with an optional coordinator and orchestrator split. The lead owns the discovery notes. Queue, brief, proof, and `AGENTS.md` templates and an eval suite live in the skill folder |
| `skills/visual-explainer/` | HTML diagrams and visual explanations, copied from Nico Bailon's visual-explainer (MIT) |
| `skills/prompt-breakdown/` | For larger coding prompts: state the intent before coding, then report outcome, decisions, and talking points |
| `skills/rrstack/` | How to choose a layer and what is safe to commit |
| `skills/solution-shootout/` | A few distinct options, two working prototypes, side by side |
| `skills/stack-picker/` | Compare backend stacks from official docs and record the decision |
| `skills/diagram-design/` | Editorial HTML/SVG diagrams, copied from Cathryn Lavery's diagram-design under the MIT license |
| `skills/project-diagrams/` | A living set of three core diagrams (architecture, infrastructure, product map) showing today and direction, updated at each milestone, with a rubric for adding others |
| `skills/visual-first/` | Present information visually first: a diagram, chart, table, or image carries the point, and words stay in a supporting role |
| `skills/clear-chat/` | Write chat messages, status updates, and replies to humans that are clear, easy to read, and to the point |
| `skills/agent-history/` | Ingest Claude Code and Codex session logs into SQLite, redact secrets, and query repeats, cost, and runaway spend |
| `skills/mcp-server-design/` | Build or audit an MCP server's tool surface. The design checklist lives in the skill's `references/` |
| `skills/auth-design/` | Design or review authentication and access for people, services, CI, and agents: short-lived scoped credentials instead of long-lived API keys, OAuth 2.1, and MCP authorization |
| `skills/prune-tests/` | Cut a test suite to the smallest set that still kills every mutant it kills today. Adapted from sorrycc/skills (MIT) |
| `skills/prune-complexity/` | Cut accidental complexity with strict types, exhaustive unions, and behavior-preserving refactors. Adapted from sorrycc/skills (MIT) |
| `skills/prune-dead/` | Delete code and other files that have no live path from a real entry point. Adapted from sorrycc/skills (MIT) |
| `skills/go-faster/` | Make an app or website faster on every path users wait on, proven by benchmarks. Adapted from sorrycc/skills (MIT) |
| `skills/eval-skill/` | Evaluate a skill or a change to a skill with blind runs, an A/A noise floor, swapped-order A/B, and a held-out set. Adapted from sorrycc/skills (MIT) |
| `skills/first-principles/` | Solve a stuck or hard-to-reverse problem from checked facts instead of copied answers. Adapted from sorrycc/skills (MIT) |
| `skills/ux-review/` | Review a UI change the way a UX researcher would: users and goals first, then the rendered result, with heuristics as a last check |
| `skills/review-lenses/` | Review a change to code, docs, or skills through nine ways it can fail in real use, starting with what still relies on the old behavior. `problem-lenses` is the partner for problems and plans |
| `skills/pr-description/` | Write a pull request title and description that can be reviewed on a phone in about a minute |
| `skills/catch-me-up/` | Catch the user up after time away: what was done, decided, and left open, checked against live state |
| `skills/decision-tree/` | Decide what to do and how much design effort to spend, starting from the risks, with go/no-go checkpoints for high-risk work |
| `skills/keep-focus/` | Hold a session to one main goal the owner sets, park side ideas, and name drift. `scripts/focus.py` stores the goal per session and is also the hook |
| `skills/learn-80-20/` | Teach the few ideas that explain most of a new topic, with a picture first, what to skip, common traps, and where to go next |
| `skills/layered-architecture/` | Put every package in a numbered layer. `scripts/layer-check.py` fails on upward dependencies, package cycles, and unassigned packages |
| `skills/problem-lenses/` | Think a problem through with five frameworks, then merge the findings into one page sorted by known or unknown and by risk |
| `skills/deep-prompt/` | Check the goal and assumptions, ask for deeper work, and for high stakes run a blind critique. Tiered by stakes |
| `skills/ui-craft/` | Build-time UI routine: start from what exists, cut, arrange, settle the states, check the rendered screen. `ux-review` is the post-build companion |
| `skills/better-microcopy/` | Write and review the text inside a product. Adapted from rileycx/better-microcopy (0BSD) |
| `commands/` | Claude Code slash commands. `open.md` opens the most recently mentioned PR, issue, file, or URL (macOS). `next-uc.md` and `update-model.md` are symlinks into the product-model skill templates |
| `agents/` | Subagents for keeping a product model and for writing skills |
| `hooks/hooks.json` | Claude Code hooks the plugin installs: `keep-focus` repeats the session goal on each prompt and after compaction, and on Stop pushes back once if an opted-in goal is not done. Not installed by `bin/sync` |
| `mcp/` | Example MCP configs. Not installed by `bin/sync` and not loaded by the plugin |
| `.claude-plugin/plugin.json` | Claude Code plugin manifest. The plugin root is this directory |

The Claude Code marketplace entry points here (`"source": "./core"`), so installing the `rrstack` plugin loads `skills/`, `commands/`, `agents/`, and `hooks/` only. Personal and work layers stay on the machine and are applied with `bin/sync`.
