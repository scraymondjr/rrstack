#!/usr/bin/env node
/**
 * Hard-fail when a React/TypeScript file imports, reads, or calls useEffect.
 * Copy from tooling/react/no-use-effect/ into the target repo.
 *
 *   node no-use-effect.mjs
 *   node no-use-effect.mjs src app
 *   node no-use-effect.mjs --self-test
 *
 * Uses the project's installed `typescript` package. No other dependencies.
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  ".turbo",
]);
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;
const FORBIDDEN = "useEffect";

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

async function loadTypescript() {
  const require = createRequire(pathToFileURL(path.resolve("package.json")).href);
  let resolved;
  try {
    resolved = require.resolve("typescript");
  } catch {
    fail(
      "no-use-effect: the typescript package is required. Install it in this project (npm install --save-dev typescript) and run this script from the project root.",
    );
  }
  const imported = await import(pathToFileURL(resolved).href);
  const ts = imported.default ?? imported;
  if (typeof ts?.createSourceFile !== "function") {
    fail("no-use-effect: the installed typescript package does not export createSourceFile.");
  }
  return ts;
}

function scriptKind(ts, filePath) {
  if (filePath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (filePath.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (filePath.endsWith(".js") || filePath.endsWith(".mjs") || filePath.endsWith(".cjs")) {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.TS;
}

function moduleName(node, ts) {
  if (!node) return null;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isComputedPropertyName(node)) return literalText(node.expression, ts);
  return null;
}

function literalText(node, ts) {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return null;
}

function isUseEffectName(node, ts) {
  return moduleName(node, ts) === FORBIDDEN;
}

function bindingPropertyName(node, ts) {
  if (node.propertyName) return moduleName(node.propertyName, ts);
  return moduleName(node.name, ts);
}

function isDestructuringAssignmentTarget(node, ts) {
  let current = node;
  while (current) {
    const parent = current.parent;
    if (!parent) return false;
    if (ts.isParenthesizedExpression(parent) || ts.isArrayLiteralExpression(parent)) {
      current = parent;
      continue;
    }
    if (ts.isSpreadAssignment(parent) || ts.isSpreadElement(parent)) {
      current = parent;
      continue;
    }
    if (
      ts.isPropertyAssignment(parent) ||
      ts.isShorthandPropertyAssignment(parent) ||
      ts.isObjectLiteralExpression(parent)
    ) {
      current = parent;
      continue;
    }
    if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      return parent.left === current;
    }
    if (ts.isForOfStatement(parent) || ts.isForInStatement(parent)) {
      return parent.initializer === current;
    }
    return false;
  }
  return false;
}

function collectViolations(ts, filePath, sourceText) {
  const sf = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(ts, filePath),
  );
  const rel = path.relative(process.cwd(), filePath) || filePath;
  const violations = [];
  const report = (node, reason) => {
    const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    violations.push(`${rel}:${line + 1}:${character + 1}  no-use-effect: ${reason}`);
  };

  function visit(node) {
    if (ts.isImportSpecifier(node) && isUseEffectName(node.propertyName ?? node.name, ts)) {
      report(node, "importing useEffect is forbidden");
    } else if (ts.isPropertyAccessExpression(node) && node.name.text === FORBIDDEN) {
      report(node, "accessing .useEffect is forbidden");
    } else if (ts.isElementAccessExpression(node) && literalText(node.argumentExpression, ts) === FORBIDDEN) {
      const quoted = ts.isNoSubstitutionTemplateLiteral(node.argumentExpression)
        ? "indexing [`useEffect`] is forbidden"
        : "indexing ['useEffect'] is forbidden";
      report(node, quoted);
    } else if (ts.isBindingElement(node) && bindingPropertyName(node, ts) === FORBIDDEN) {
      report(node, "destructuring useEffect is forbidden");
    } else if (
      (ts.isShorthandPropertyAssignment(node) && node.name.text === FORBIDDEN) ||
      (ts.isPropertyAssignment(node) && moduleName(node.name, ts) === FORBIDDEN)
    ) {
      if (isDestructuringAssignmentTarget(node, ts)) {
        report(node, "destructuring useEffect is forbidden");
      }
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === FORBIDDEN) {
      report(node, "calling useEffect() is forbidden");
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return violations;
}

function walkFiles(target) {
  const resolved = path.resolve(target);
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    fail(`no-use-effect: path not found: ${target}`);
  }
  if (stat.isFile()) return SOURCE_EXT.test(resolved) ? [resolved] : [];
  if (!stat.isDirectory()) return [];

  const out = [];
  const stack = [resolved];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile() && SOURCE_EXT.test(entry.name)) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

function defaultTargets() {
  try {
    if (fs.statSync(path.resolve("src")).isDirectory()) return ["src"];
  } catch {
    // Fall through to the current directory.
  }
  return ["."];
}

function parseArgs(argv) {
  const targets = [];
  let selfTest = false;
  for (const arg of argv) {
    if (arg === "--self-test") selfTest = true;
    else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node no-use-effect.mjs [--self-test] [path...]");
      process.exit(0);
    } else if (arg.startsWith("-")) {
      fail(`no-use-effect: unknown flag ${arg}`);
    } else {
      targets.push(arg);
    }
  }
  return { selfTest, targets };
}

function runSelfTest(ts) {
  const failures = [];

  function expectFail(label, filePath, source, reasonPart) {
    const hits = collectViolations(ts, filePath, source);
    if (hits.length === 0) {
      failures.push(`${label}: expected a violation`);
      return;
    }
    if (reasonPart && !hits.some((hit) => hit.includes(reasonPart))) {
      failures.push(`${label}: missing reason ${JSON.stringify(reasonPart)} in ${hits.join(" | ")}`);
    }
    if (!hits.every((hit) => /^.+:\d+:\d+  no-use-effect: /.test(hit))) {
      failures.push(`${label}: violation format was ${hits[0]}`);
    }
  }

  function expectClean(label, filePath, source) {
    const hits = collectViolations(ts, filePath, source);
    if (hits.length > 0) failures.push(`${label}: unexpected ${hits.join(" | ")}`);
  }

  expectFail(
    "named import",
    "named.tsx",
    'import { useEffect } from "react";\n',
    "importing useEffect",
  );
  expectFail(
    "aliased import",
    "alias.tsx",
    'import { useEffect as fx } from "react";\n',
    "importing useEffect",
  );
  expectFail(
    "type import",
    "type-import.ts",
    'import { type useEffect } from "react";\n',
    "importing useEffect",
  );
  expectFail("property access", "prop.tsx", "const x = React.useEffect;\n", "accessing .useEffect");
  expectFail("optional property access", "opt.tsx", "const x = React?.useEffect;\n", "accessing .useEffect");
  expectFail("string index", "index.tsx", 'const x = React["useEffect"];\n', "indexing ['useEffect']");
  expectFail("single-quoted index", "index2.tsx", "const x = React['useEffect'];\n", "indexing ['useEffect']");
  expectFail(
    "template index",
    "tmpl.tsx",
    "const x = React[`useEffect`];\n",
    "indexing [`useEffect`]",
  );
  expectFail(
    "object destructure",
    "destr.tsx",
    "const { useEffect } = React;\n",
    "destructuring useEffect",
  );
  expectFail(
    "aliased destructure",
    "destr-alias.tsx",
    "const { useEffect: fx } = React;\n",
    "destructuring useEffect",
  );
  expectFail(
    "nested destructure",
    "nested.tsx",
    "const { hooks: { useEffect } } = api;\n",
    "destructuring useEffect",
  );
  expectFail(
    "assignment destructure",
    "assign.tsx",
    "({ useEffect } = React);\n",
    "destructuring useEffect",
  );
  expectFail(
    "aliased assignment destructure",
    "assign-alias.tsx",
    "({ useEffect: fx } = React);\n",
    "destructuring useEffect",
  );
  expectFail("direct call", "call.tsx", "useEffect(() => {}, []);\n", "calling useEffect()");
  expectFail(
    "import then call",
    "both.tsx",
    'import { useEffect } from "react";\nuseEffect(() => {}, []);\n',
    "importing useEffect",
  );

  expectClean("line comment", "comment.ts", "// useEffect is banned\nconst x = 1;\n");
  expectClean("block comment", "block.ts", "/* React.useEffect and import { useEffect } */\nconst x = 1;\n");
  expectClean("plain string", "str.ts", 'const name = "useEffect";\n');
  expectClean("plain template", "tpl.ts", "const name = `useEffect`;\n");
  expectClean("useEffectEvent import", "event.ts", 'import { useEffectEvent } from "react";\n');
  expectClean("useEffectEvent call", "event-call.ts", "useEffectEvent(() => {});\n");
  expectClean("myUseEffect identifier", "mine.ts", "function myUseEffect() {}\nmyUseEffect();\n");
  expectClean("useLayoutEffect", "layout.ts", 'import { useLayoutEffect } from "react";\nReact.useLayoutEffect(() => {}, []);\n');
  expectClean("unrelated property", "state.ts", "const x = React.useState;\nconst { useState } = React;\n");
  expectClean("object key that is not destructuring", "obj.ts", 'const api = { useEffect: false, "useEffect": 1 };\n');
  expectClean("element access of another name", "other-index.ts", 'const x = React["useState"];\n');

  if (failures.length > 0) {
    for (const failure of failures) console.error(`self-test failed: ${failure}`);
    process.exit(1);
  }
  console.log("self-test ok");
}

async function main() {
  const { selfTest, targets } = parseArgs(process.argv.slice(2));
  const ts = await loadTypescript();
  if (selfTest) {
    runSelfTest(ts);
    return;
  }

  const roots = targets.length > 0 ? targets : defaultTargets();
  const files = [...new Set(roots.flatMap((target) => walkFiles(target)))];
  const violations = [];
  for (const file of files) {
    violations.push(...collectViolations(ts, file, fs.readFileSync(file, "utf8")));
  }

  if (violations.length > 0) {
    console.error("Lint failed:\n" + violations.join("\n"));
    process.exit(1);
  }
  const scanned = roots.join(", ");
  console.log(`Lint passed (no useEffect in ${scanned}).`);
}

await main();
