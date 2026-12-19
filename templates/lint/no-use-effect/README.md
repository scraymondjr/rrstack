# no-use-effect

Hard linter that fails a React or TypeScript project when source imports, reads, destructures, or calls `useEffect`. Copy it into a repo that has opted in. It is a drop-in template, not a skill and not a Claude Code plugin hook.

The checker walks the TypeScript AST. It needs the project's already-installed `typescript` package and no other dependency. If `typescript` is missing, it exits with an error that says so.

## Copy the checker

From a clone of this repository:

```bash
mkdir -p scripts
cp templates/lint/no-use-effect/no-use-effect.mjs scripts/no-use-effect.mjs
node scripts/no-use-effect.mjs --self-test
```

Wire it into `package.json` so `lint`, `test`, and `build` all run it. Agents and CI then cannot skip the ban by calling a different script:

```json
{
  "scripts": {
    "lint": "node scripts/no-use-effect.mjs",
    "test": "node scripts/no-use-effect.mjs && <your test command>",
    "build": "node scripts/no-use-effect.mjs && <your build command>"
  }
}
```

Keep any existing lint, test, or build commands after the `&&`.

With no path arguments, the checker scans `src/` when that directory exists, otherwise the current directory. Pass one or more files or directories to override that. It skips `node_modules`, `.git`, `dist`, `build`, `.next`, `coverage`, and `.turbo`.

A hit prints `file:line:col  no-use-effect: <reason>` and exits 1. The checker flags:

- `import { useEffect }` and aliased imports such as `import { useEffect as fx }`
- `.useEffect` property access, including `React.useEffect`
- `['useEffect']` and no-substitution template `` [`useEffect`] `` element access
- object destructuring of `useEffect`, including `const { useEffect } = React` and `const { useEffect: fx } = React`
- direct `useEffect(...)` calls

It does not flag comments, plain string literals outside element access, or distinct identifiers such as `useEffectEvent` or `myUseEffect`.

`--self-test` runs in-memory AST checks that prove each forbidden pattern fails and each clean pattern passes.

## ESLint

If the repo already uses ESLint 9 flat config, merge [eslint.config.snippet.mjs](eslint.config.snippet.mjs) into `eslint.config.js` or `eslint.config.mjs`. The snippet sets `no-restricted-imports` and `no-restricted-syntax` so the editor and `eslint` fail on the same ban.

Keep `no-use-effect.mjs` in `lint`, `test`, and `build` even when ESLint is present. The standalone checker still runs when someone invokes those scripts without ESLint.

## Biome

Biome can refuse a `react` import of `useEffect` with `noRestrictedImports`. That does not cover `React.useEffect`, `['useEffect']`, destructuring, or a direct call. Run `no-use-effect.mjs` for the full AST coverage.

## Optional repo-local Claude Code hook

A global plugin hook would run in every React checkout, including legacy and third-party repos that have not opted in. Put the hook in the project that copied this template:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "node scripts/no-use-effect.mjs"
          }
        ]
      }
    ]
  }
}
```

Save that as `.claude/settings.json` in the project repo. The hook stays off in every other checkout.
