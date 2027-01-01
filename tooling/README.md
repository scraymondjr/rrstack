# tooling

Copy-in linters, validators, and checks for a target repo. A project copies the files it wants and wires them into its own `lint`, `test`, and `build` scripts.

This folder is not Claude Code plugin skills. Those live in `core/`. It is not rrstack scaffolding either. Blank skill and other repo-setup files live in `templates/`. `bin/sync` does not install `tooling/`, and the Claude Code plugin does not load it.

Organize one folder per stack, such as `tooling/react/` or `tooling/cloudflare/`. Put a framework-agnostic UI check in `tooling/ui/`.

[`react/no-use-effect/`](react/no-use-effect/README.md) fails a React project that imports, reads, destructures, or calls `useEffect`.

[`ade/`](ade/README.md) is the local project workbench: the working single-project app, the Direction B v2 design mockup, and the agent handoff docs. Start at [`ade/AGENTS.md`](ade/AGENTS.md).

[`app-factory/`](app-factory/README.md) is the App Factory product model, draft App Model schema, and the Dec 24 execution plan for building agent-ready apps. Start at [`app-factory/README.md`](app-factory/README.md).

[`trace-vault/`](trace-vault/README.md) audits how each AI coding harness stores and prunes session traces, archives them incrementally to a private staging folder, and syncs that folder to encrypted remote storage with rclone. Start at [`trace-vault/README.md`](trace-vault/README.md).

[`layer-check.py`](../core/skills/layered-architecture/scripts/layer-check.py) fails a TypeScript, JavaScript, or Python project when a package imports from a higher layer, joins a package cycle, or has no layer. It lives with the [`layered-architecture`](../core/skills/layered-architecture/SKILL.md) skill; copy it from there.
