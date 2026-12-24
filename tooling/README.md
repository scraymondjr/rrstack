# tooling

Copy-in linters, validators, and checks for a target repo. A project copies the files it wants and wires them into its own `lint`, `test`, and `build` scripts.

This folder is not Claude Code plugin skills. Those live in `core/`. It is not rrstack scaffolding either. Blank skill and other repo-setup files live in `templates/`. `bin/sync` does not install `tooling/`, and the Claude Code plugin does not load it.

Organize one folder per stack, such as `tooling/react/` or `tooling/cloudflare/`. Put a framework-agnostic UI check in `tooling/ui/`.

[`react/no-use-effect/`](react/no-use-effect/README.md) fails a React project that imports, reads, destructures, or calls `useEffect`.
