---
name: layered-architecture
description: >
  Use when starting a repo or module structure, adding a package or module,
  untangling an existing codebase, or reviewing agent-written architecture.
  Assigns every package to a numbered layer and runs a deterministic check that
  fails on upward dependencies, package cycles, and unassigned packages.
---

# Layered Architecture

Put every package in a numbered layer. Layer 0 is the foundation, at the bottom. A package may depend on its own layer and the layers below it, never on one above, and packages never form a cycle. A script checks this against the real import graph. Do not judge it by eye or draw the graph by hand.

## Get the checker

`scripts/layer-check.py` sits beside this file. It needs Python 3.10+ and no Python packages. Copy it into the target repo's `scripts/` so CI can run it. If you only have this `SKILL.md`, fetch it (create `scripts/` first):

```bash
curl -fsSL https://raw.githubusercontent.com/scraymondjr/rrstack/main/core/skills/layered-architecture/scripts/layer-check.py -o scripts/layer-check.py
```

That URL follows the `main` branch, which can change. To pin the script, replace `main` in the URL with a commit SHA.

For TypeScript or JavaScript, install the graph extractor in the target repo. Without it the script falls back to `npx`, which is slower and pins only the major version (`dependency-cruiser@18`).

```bash
npm install --save-dev dependency-cruiser typescript
```

## Workflow

1. **Get the real graph.** Run `python3 scripts/layer-check.py --discover --root src`. It prints packages, edges, and a starter `layers.json`. If there is no code yet, propose `layers.json` yourself.
2. **Assign every package to a layer.** List layers bottom to top. The starter groups packages by the dependencies they have today, so regroup and rename them by what they are for. Use `packageDepth` or `packages` when a package is not one directory under `root`.
3. **Run the check.** `python3 scripts/layer-check.py`. Exit 0 is clean, 1 is violations, 2 is a config or tool error. An exit 2 is not a pass.
4. **Fix the code.** Move shared code down a layer, or invert the dependency through an interface owned by the lower layer. Rerun until clean. Read each `WARNING: unresolved import`: that edge is missing from the graph.
5. **Show the person the diagram.** Run `python3 scripts/layer-check.py --mermaid` and ask them to review the layers. This works before any code exists.
6. **Wire it into CI.** After checkout, and after `npm ci` for TypeScript or JavaScript:

   ```yaml
   - name: Layered architecture
     run: python3 scripts/layer-check.py
   ```

```json
{
  "language": "auto",
  "root": "src",
  "packageDepth": 1,
  "packages": { "billing": "features/billing" },
  "layers": [
    { "name": "foundation", "packages": ["common", "types"] },
    { "name": "domain", "packages": ["models", "billing"] },
    { "name": "app", "packages": ["api", "cli"] }
  ],
  "tsconfig": "tsconfig.json",
  "baseline": []
}
```

`packages` maps a package name to a directory under `root`, and the longest match wins. `ignore` takes globs and replaces the default list: `**/__tests__/**`, `**/*.test.*`, `**/*.spec.*`, `**/dist/**`, `**/build/**`, plus `node_modules`, `.git`, and `__pycache__`, which are always skipped. When the `dist` or `build` pattern skips a directory that holds source files, the script prints a `WARNING` on stderr that names the directory and how to un-ignore it. Files directly under `root` belong to the package `.`.

## Guards

- **Never make the check pass by changing the rules quietly.** Reshuffling layers, merging packages, or adding an `ignore` or `baseline` entry needs the person told and their sign-off first. Fix the code instead.
- **On a messy repo, ratchet.** Do not demand a big-bang refactor. With sign-off, record today's violations once with `--write-baseline`. New ones still fail. As each is fixed, the check prints `STALE BASELINE`; run `--prune-baseline`, which only removes entries. The baseline only shrinks.

## Reading violations

- `UNASSIGNED`: a package in the code is missing from `layers`.
- `INVERSION`: a lower layer imports a higher one.
- `SAME-LAYER CYCLE`: packages in one layer import each other in a loop. No inversion will show this.
- `CROSS-LAYER CYCLE`: the loop spans layers, so at least one inversion or unassigned package is part of it. Fix that first.

When packages are so tangled that they form over 200 cycles, the script reports the shortest cycle through each tangled edge instead of every cycle.

## Coverage

Covered: static imports in TypeScript and JavaScript through [dependency-cruiser](https://github.com/sverweij/dependency-cruiser), including `tsconfig` paths, workspace packages, barrels, CommonJS, type-only imports, and `import()` with a literal path. Python `import` and `from ... import` through the stdlib `ast` module, including imports under `TYPE_CHECKING`. [import-linter](https://github.com/seddonym/import-linter) is a native Python alternative.

Not covered:

- Dynamic imports with a computed path, and any Python `importlib` call
- Runtime dependency injection, reflection, and RPC
- File cycles inside one package
- Code outside `root`, and more than one `tsconfig` per run
- Symlinked directories and files, which are not followed. A directory that cannot be read is skipped with a `WARNING` on stderr
- Other languages

## Attribution

The technique comes from Matt ([@tantaman](https://x.com/tantaman/status/2135392044642365885)).
