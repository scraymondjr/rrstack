#!/usr/bin/env python3
"""Fail when real code breaks an acyclic layered architecture.

Reads one declarative config (layers.json), extracts the import graph from the
source, and reports unassigned packages, layer inversions, and package cycles.
Python 3.10+ standard library only. JavaScript and TypeScript graphs come from
dependency-cruiser; Python graphs come from the stdlib `ast` module. Output is
sorted and makes no model calls.

Usage:
  python3 layer-check.py [--config layers.json] [--json]
  python3 layer-check.py --discover --root src
  python3 layer-check.py --mermaid [--check]
  python3 layer-check.py --write-baseline | --prune-baseline
  python3 layer-check.py --self-test [--with-depcruise]

Exit codes: 0 clean, 1 violations, 2 config or tool error.

Config (layers are ordered bottom to top; a layer may depend on itself and on
any layer below it):
  {
    "language": "auto",
    "root": "src",
    "packageDepth": 1,
    "packages": {},
    "layers": [
      { "name": "foundation", "packages": ["common", "types"] },
      { "name": "app", "packages": ["api", "cli"] }
    ],
    "ignore": ["**/*.test.*"],
    "tsconfig": "tsconfig.json",
    "baseline": []
  }
"""

from __future__ import annotations

import argparse
import ast
import contextlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import warnings
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterator

LANGUAGES = ("auto", "ts", "python")
DEFAULT_IGNORE = [
    "**/__tests__/**",
    "**/*.test.*",
    "**/*.spec.*",
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/.git/**",
    "**/__pycache__/**",
]
# Usually build output, so dropping one that holds source gets a warning.
GENERATED_IGNORE = ["**/dist/**", "**/build/**"]
# Never source, whatever the config says.
ALWAYS_IGNORE = ["**/node_modules/**", "**/.git/**", "**/__pycache__/**"]
CONFIG_KEYS = {
    "language", "root", "packageDepth", "packages", "layers", "ignore", "tsconfig", "baseline",
}
JS_EXTENSIONS = (".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte")
MAX_EXAMPLES = 5
# Simple cycles grow exponentially. Past this many in one strongly connected
# component, report each tangled edge instead.
MAX_CYCLES = 200

# The npx fallback pins a major version so a new release cannot change results.
DEPCRUISE_PACKAGE = "dependency-cruiser@18"

INSTALL_HELP = (
    "JavaScript/TypeScript needs dependency-cruiser and typescript. "
    "Install them with: npm install --save-dev dependency-cruiser typescript"
)

Graph = dict[str, set[str]]


class LayerCheckError(Exception):
    """A config or tool problem. Exits 2."""


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

@dataclass
class Config:
    base: Path  # directory that printed paths are relative to
    root: Path
    language: str = "auto"
    depth: int = 1
    overrides: dict[str, str] = field(default_factory=dict)  # prefix -> package
    layers: list[tuple[str, list[str]]] = field(default_factory=list)
    ignore: list[str] = field(default_factory=lambda: list(DEFAULT_IGNORE))
    tsconfig: Path | None = None
    baseline: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        self._ignore = [glob_regex(p) for p in [*self.ignore, *ALWAYS_IGNORE]]
        self.layer_of = {
            package: index
            for index, (_, packages) in enumerate(self.layers)
            for package in packages
        }

    def show(self, path: Path) -> str:
        return Path(os.path.relpath(path, self.base)).as_posix()

    def in_root(self, shown: str) -> str | None:
        """Path relative to root, or None when it is outside root."""
        rel = os.path.relpath(self.base / shown, self.root).replace(os.sep, "/")
        if rel == ".." or rel.startswith("../"):
            return None
        return rel + "/" if shown.endswith("/") else rel

    def ignored(self, shown: str) -> bool:
        rel = self.in_root(shown)
        return any(p.fullmatch(shown) or (rel and p.fullmatch(rel)) for p in self._ignore)

    def package_of(self, shown: str) -> str | None:
        """Package for a file, or for a directory written with a trailing slash."""
        rel = self.in_root(shown)
        if rel is None:
            return None
        bare = rel.rstrip("/")
        matches = [p for p in self.overrides if p == "" or bare == p or bare.startswith(p + "/")]
        if matches:
            return self.overrides[max(matches, key=len)]
        directories = [part for part in rel.split("/")[:-1] if part != "."]
        return "/".join(directories[: self.depth]) or "."

    def layer_label(self, package: str) -> str:
        index = self.layer_of[package]
        return f"L{index}:{self.layers[index][0]}"


def glob_regex(pattern: str) -> re.Pattern[str]:
    out = ""
    index = 0
    while index < len(pattern):
        if pattern.startswith("**/", index):
            out += "(?:.*/)?"
            index += 3
        elif pattern.startswith("**", index):
            out += ".*"
            index += 2
        else:
            char = pattern[index]
            out += {"*": "[^/]*", "?": "[^/]"}.get(char, re.escape(char))
            index += 1
    return re.compile(out, re.DOTALL)


def read_config_file(path: Path) -> dict:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise LayerCheckError(
            f"config not found: {path} (start one with --discover --root <dir>)"
        ) from None
    except (OSError, ValueError) as error:
        raise LayerCheckError(f"cannot read config {path}: {error}") from None
    if not isinstance(raw, dict):
        raise LayerCheckError(f"{path}: config must be a JSON object")
    return raw


def string_list(value: object, where: str) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(v, str) and v for v in value):
        raise LayerCheckError(f"{where} must be a list of non-empty strings")
    return value


def load_config(path: Path, allow_missing_root: bool = False) -> Config:
    raw = read_config_file(path)
    unknown = sorted(k for k in raw if k not in CONFIG_KEYS and not k.startswith("$"))
    if unknown:
        raise LayerCheckError(f"unknown config keys: {', '.join(unknown)}")

    language = raw.get("language", "auto")
    if language not in LANGUAGES:
        raise LayerCheckError(f"language must be one of {', '.join(LANGUAGES)}")
    depth = raw.get("packageDepth", 1)
    if type(depth) is not int or depth < 1:
        raise LayerCheckError("packageDepth must be an integer of 1 or more")

    root_name = raw.get("root", "src")
    if not isinstance(root_name, str) or not root_name:
        raise LayerCheckError("root must be a non-empty string")
    config_dir = path.resolve().parent
    bases = [b for b in (config_dir, Path.cwd().resolve()) if (b / root_name).is_dir()]
    if not bases and not allow_missing_root:
        raise LayerCheckError(f"root directory not found: {root_name}")
    base = bases[0] if bases else config_dir

    packages = raw.get("packages", {})
    if not isinstance(packages, dict) or not all(isinstance(v, str) for v in packages.values()):
        raise LayerCheckError("packages must map package names to directory prefixes under root")
    overrides: dict[str, str] = {}
    for package, prefix in sorted(packages.items()):
        clean = os.path.normpath(prefix).replace(os.sep, "/")
        clean = "" if clean == "." else clean
        if clean.startswith(("/", "../")) or clean == "..":
            raise LayerCheckError(f"packages: prefix for '{package}' must stay under root: {prefix}")
        if clean in overrides:
            raise LayerCheckError(
                f"packages: '{overrides[clean]}' and '{package}' share the prefix '{prefix}'"
            )
        overrides[clean] = package

    tsconfig = None
    if raw.get("tsconfig", "tsconfig.json") is not None:
        name = raw.get("tsconfig", "tsconfig.json")
        if not isinstance(name, str) or not name:
            raise LayerCheckError("tsconfig must be a path")
        found = [d / name for d in (config_dir, base) if (d / name).is_file()]
        if found:
            tsconfig = found[0]
        elif name != "tsconfig.json":
            raise LayerCheckError(f"tsconfig not found: {name}")

    return Config(
        base=base,
        root=(base / root_name).resolve(),
        language=language,
        depth=depth,
        overrides=overrides,
        layers=parse_layers(raw.get("layers")),
        ignore=string_list(raw.get("ignore", DEFAULT_IGNORE), "ignore"),
        tsconfig=tsconfig,
        baseline=string_list(raw.get("baseline", []), "baseline"),
    )


def parse_layers(raw: object) -> list[tuple[str, list[str]]]:
    if not isinstance(raw, list) or not raw:
        raise LayerCheckError("layers must be a non-empty list, ordered bottom to top")
    layers: list[tuple[str, list[str]]] = []
    owner: dict[str, str] = {}
    names: set[str] = set()
    for index, layer in enumerate(raw):
        if not isinstance(layer, dict) or set(layer) != {"name", "packages"}:
            raise LayerCheckError(f"layers[{index}] must have exactly 'name' and 'packages'")
        name = layer["name"]
        if not isinstance(name, str) or not name:
            raise LayerCheckError(f"layers[{index}].name must be a non-empty string")
        if name in names:
            raise LayerCheckError(f"layer name '{name}' is used twice")
        names.add(name)
        packages = string_list(layer["packages"], f"layers[{index}].packages")
        for package in packages:
            if package in owner:
                raise LayerCheckError(
                    f"package '{package}' is listed more than once "
                    f"(layers '{owner[package]}' and '{name}')"
                )
            owner[package] = name
        layers.append((name, packages))
    return layers


# ---------------------------------------------------------------------------
# Code graph
# ---------------------------------------------------------------------------

@dataclass
class CodeGraph:
    files: set[str] = field(default_factory=set)
    edges: set[tuple[str, int, str]] = field(default_factory=set)  # from, line (0 unknown), to
    warnings: set[str] = field(default_factory=set)
    languages: list[str] = field(default_factory=list)


def walk_files(config: Config) -> list[str]:
    found: list[str] = []
    prunable = {
        p: glob_regex(p) for p in [*config.ignore, *ALWAYS_IGNORE] if p.endswith("/**")
    }

    def unreadable(error: OSError) -> None:
        shown = config.show(Path(error.filename))
        print(f"WARNING: cannot read {shown} ({error.strerror}); its files are not checked",
              file=sys.stderr)

    for directory, children, names in os.walk(config.root, onerror=unreadable):
        kept = []
        for child in sorted(children):
            shown = config.show(Path(directory, child)) + "/"
            rel = config.in_root(shown) or shown
            hits = [p for p, r in prunable.items() if r.fullmatch(shown) or r.fullmatch(rel)]
            if not hits:
                kept.append(child)
            elif set(hits) <= set(GENERATED_IGNORE) and hidden_source(config, shown, hits):
                print(
                    f"WARNING: ignore pattern {hits[0]} skips {shown}, which holds source files. "
                    f"To check it, set \"ignore\" in the config without {hits[0]}. "
                    f"To keep skipping it without this warning, ignore \"{shown}**\" instead.",
                    file=sys.stderr,
                )
        children[:] = kept
        for name in names:
            path = Path(directory, name)
            shown = config.show(path)
            if not path.is_symlink() and not config.ignored(shown):
                found.append(shown)
    return sorted(found)


def hidden_source(config: Config, shown: str, patterns: list[str]) -> bool:
    """Whether only `patterns` keep a source file under this directory out of the scan."""
    suffixes = (
        *((".py",) if config.language in ("auto", "python") else ()),
        *(JS_EXTENSIONS if config.language in ("auto", "ts") else ()),
    )
    others = [
        glob_regex(p) for p in [*config.ignore, *ALWAYS_IGNORE] if p not in patterns
    ]
    for directory, _, names in os.walk(config.base / shown):
        for name in names:
            path = Path(directory, name)
            file = config.show(path)
            rel = config.in_root(file) or file
            if (
                name.endswith(suffixes) and not path.is_symlink()
                and not any(p.fullmatch(file) or p.fullmatch(rel) for p in others)
            ):
                return True
    return False


def extract(config: Config, allow_empty: bool = False) -> CodeGraph:
    files = walk_files(config)
    python_files = [f for f in files if f.endswith(".py")]
    js_files = [f for f in files if f.endswith(JS_EXTENSIONS)]
    graph = CodeGraph()
    if python_files and config.language in ("auto", "python"):
        graph.languages.append("python")
        extract_python(config, python_files, graph)
    if js_files and config.language in ("auto", "ts"):
        graph.languages.append("ts")
        packages = [f for f in files if f.rsplit("/", 1)[-1] == "package.json"]
        read_depcruise(config, js_files, workspaces(config, packages), run_depcruise(config), graph)
    if not graph.files and not allow_empty:
        raise LayerCheckError(
            f"no {config.language} source files under {config.show(config.root)}; nothing to check"
        )
    return graph


# --- Python ---

def extract_python(config: Config, files: list[str], graph: CodeGraph) -> None:
    modules: dict[tuple[str, ...], str] = {}
    directories: set[tuple[str, ...]] = {()}
    by_file: dict[str, tuple[str, ...]] = {}
    for shown in files:
        parts = tuple((config.in_root(shown) or shown)[: -len(".py")].split("/"))
        by_file[shown] = parts[:-1]
        directories.update(parts[:n] for n in range(1, len(parts)))
        if parts[-1] == "__init__":
            modules[parts[:-1]] = shown  # a package beats a module of the same name
        else:
            modules.setdefault(parts, shown)

    # Names that code may put in front of a root-relative module: `app.models`
    # when root is `app`, or `backend.app.models` when it is `backend/app`.
    chain = [p for p in config.show(config.root).split("/") if p not in (".", "..")]
    chain = chain or [config.root.name]
    prefixes = [tuple(chain[-n:]) for n in range(1, len(chain) + 1)]

    root_shown = config.show(config.root)

    def lookup(name: tuple[str, ...], relative: bool) -> str | None:
        if name in modules:
            return modules[name]
        # A bare `import x` never resolves to a namespace directory: it is far
        # more likely to be a third-party package with the same name.
        if name in directories and (relative or len(name) > 1):
            return "/".join([*([] if root_shown == "." else [root_shown]), *name]) + "/"
        return None

    def resolve(name: tuple[str, ...], relative: bool = False) -> str | None:
        candidates = [name]
        if not relative:
            candidates += [name[len(p):] for p in prefixes if name[: len(p)] == p]
        for candidate in candidates:
            if not candidate and candidate not in modules:
                continue
            hit = lookup(candidate, relative or candidate != name)
            if hit:
                return hit
        if relative:
            return None
        for candidate in candidates:  # `import a.b.c` where c is not a file
            for end in range(len(candidate) - 1, 0, -1):
                if candidate[:end] in modules:
                    return modules[candidate[:end]]
        return None

    for shown in files:
        graph.files.add(shown)
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                tree = ast.parse((config.base / shown).read_bytes(), filename=shown)
        except (SyntaxError, ValueError, OSError) as error:
            version = f"{sys.version_info.major}.{sys.version_info.minor}"
            line = getattr(error, "lineno", None)
            where = f"{shown}:{line}" if line else shown
            reason = getattr(error, "msg", None) or error
            raise LayerCheckError(f"cannot parse {where} with Python {version}: {reason}") from None
        for node in ast.walk(tree):
            targets: list[str | None] = []
            if isinstance(node, ast.Import):
                targets = [resolve(tuple(alias.name.split("."))) for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                module = tuple(node.module.split(".")) if node.module else ()
                relative = node.level > 0
                if relative:
                    here = by_file[shown]
                    keep = len(here) - (node.level - 1)
                    if keep < 0:
                        continue  # climbs above root
                    module = here[:keep] + module
                for alias in node.names:
                    target = None
                    if alias.name != "*":
                        target = lookup_from(module, alias.name, relative, prefixes, lookup)
                    target = target or resolve(module, relative)
                    if relative and target is None:
                        graph.warnings.add(
                            f"unresolved import in {shown}:{node.lineno}: "
                            f"{'.' * node.level}{node.module or ''} ({alias.name})"
                        )
                    targets.append(target)
            for target in targets:
                if target and target != shown:
                    graph.edges.add((shown, node.lineno, target))


def lookup_from(module, name, relative, prefixes, lookup) -> str | None:
    """Resolve `from module import name` when `name` is itself a module."""
    full = (*module, name)
    hit = lookup(full, relative)
    if hit or relative:
        return hit
    for prefix in prefixes:
        if module[: len(prefix)] == prefix:
            hit = lookup(full[len(prefix):], True)
            if hit:
                return hit
    return None


# --- JavaScript and TypeScript ---

def depcruise_command(config: Config) -> list[str]:
    for directory in dict.fromkeys([config.base, Path.cwd()]):
        local = shutil.which("depcruise", path=str(directory / "node_modules" / ".bin"))
        if local:
            return [local]
    on_path = shutil.which("depcruise")
    if on_path:
        return [on_path]
    npx = shutil.which("npx")
    if npx:
        # Without typescript beside it, dependency-cruiser skips every .ts file.
        return [
            npx, "--yes", "--package", DEPCRUISE_PACKAGE, "--package", "typescript@5", "depcruise",
        ]
    raise LayerCheckError(f"dependency-cruiser not found. {INSTALL_HELP}")


def run_depcruise(config: Config) -> dict:
    # Type-only imports count: they are architecture even though they compile away.
    command = [
        *depcruise_command(config),
        "--no-config", "--output-type", "json", "--ts-pre-compilation-deps",
        "--exclude", "(^|/)node_modules/",
    ]
    # Excluding build output would also drop imports of workspace packages whose
    # `main` points into it, so list those files without following them.
    root = config.show(config.root)
    generated = [d for d in ("dist", "build") if config.ignored(f"{root}/{d}/x")]
    if generated:
        command += ["--do-not-follow", f"(^|/)({'|'.join(generated)})/"]
    if config.tsconfig:
        command += ["--ts-config", config.show(config.tsconfig)]
    command.append(root)
    try:
        result = subprocess.run(
            command, cwd=config.base, stdin=subprocess.DEVNULL, capture_output=True,
            text=True, encoding="utf-8", errors="replace",
        )
    except OSError as error:
        raise LayerCheckError(f"cannot run dependency-cruiser: {error}. {INSTALL_HELP}") from None
    try:
        data = json.loads(result.stdout)
        if not isinstance(data.get("modules"), list):
            raise ValueError
    except (ValueError, AttributeError):
        detail = (result.stderr or result.stdout).strip()[-2000:] or "no output"
        raise LayerCheckError(
            f"dependency-cruiser failed (exit {result.returncode}): {detail}\n{INSTALL_HELP}"
        ) from None
    return data


def workspaces(config: Config, package_files: list[str]) -> dict[str, str]:
    """Map each package.json name under root to its directory."""
    names: dict[str, str] = {}
    for shown in package_files:
        try:
            name = json.loads((config.base / shown).read_text(encoding="utf-8")).get("name")
        except (OSError, ValueError, AttributeError):
            continue
        if isinstance(name, str) and name and "/" in shown:
            names.setdefault(name, shown.rsplit("/", 1)[0] + "/")
    return names


def read_depcruise(
    config: Config, js_files: list[str], names: dict[str, str], data: dict, graph: CodeGraph
) -> None:
    def shown_path(source: str) -> str:
        return config.show(Path(os.path.normpath(config.base / source)))

    sources: set[str] = set()
    for module in data["modules"]:
        source = shown_path(module["source"])
        if module.get("couldNotResolve") or module.get("coreModule"):
            continue
        if config.in_root(source) is None or config.ignored(source):
            continue
        sources.add(source)
        for dependency in module.get("dependencies", []):
            if dependency.get("coreModule"):
                continue
            specifier = dependency["module"]
            unresolved = bool(dependency.get("couldNotResolve"))
            target = shown_path(dependency["resolved"])
            if unresolved or config.ignored(target):
                # A workspace package that is unlinked, unbuilt, or resolves
                # into build output is still a dependency on that package.
                parts = specifier.split("/")
                name = "/".join(parts[: 2 if specifier.startswith("@") else 1])
                if name in names:
                    target = names[name]
                elif unresolved:
                    if specifier.startswith((".", "/", "#", "@/", "~")):
                        graph.warnings.add(f"unresolved import in {source}: {specifier}")
                    continue
                else:
                    continue
            if config.in_root(target) is not None and target != source:
                graph.edges.add((source, 0, target))

    missed = [f for f in js_files if f not in sources]
    if missed:
        raise LayerCheckError(
            f"dependency-cruiser skipped {len(missed)} source file(s), such as {missed[0]}. "
            "It needs a supported compiler for that file type installed beside it, "
            f"or the files belong in 'ignore'. {INSTALL_HELP}"
        )
    graph.files.update(js_files)


# ---------------------------------------------------------------------------
# Package graph
# ---------------------------------------------------------------------------

@dataclass
class PackageGraph:
    sample: dict[str, str]  # package -> first file
    file_count: dict[str, int]
    edges: dict[tuple[str, str], list[tuple[str, int, str]]]

    @property
    def adjacency(self) -> Graph:
        graph: Graph = {package: set() for package in self.sample}
        for source, target in self.edges:
            graph[source].add(target)
        return graph


def package_graph(config: Config, code: CodeGraph) -> PackageGraph:
    members: dict[str, set[str]] = defaultdict(set)
    for shown in code.files:
        members[config.package_of(shown) or "."].add(shown)
    counts = {package: len(files) for package, files in members.items()}
    edges: dict[tuple[str, str], list[tuple[str, int, str]]] = defaultdict(list)
    for edge in sorted(code.edges):
        source, target = config.package_of(edge[0]), config.package_of(edge[2])
        if source is None or target is None:
            continue
        # A target can be a non-source file, such as shared JSON.
        for package, shown in ((source, edge[0]), (target, edge[2])):
            if package not in counts:
                members[package].add(shown)
        if source != target:
            edges[source, target].append(edge)
    return PackageGraph(
        sample={package: min(members[package]) for package in sorted(members)},
        file_count={package: counts.get(package, 0) for package in sorted(members)},
        edges=dict(sorted(edges.items())),
    )


def components(graph: Graph) -> list[list[str]]:
    """Strongly connected components (Tarjan, iterative), each sorted.

    Emitted dependencies first: a component comes after everything it reaches.
    """
    index: dict[str, int] = {}
    low: dict[str, int] = {}
    stack: list[str] = []
    on_stack: set[str] = set()
    result: list[list[str]] = []
    for start in sorted(graph):
        if start in index:
            continue
        work = [(start, iter(sorted(graph[start])))]
        index[start] = low[start] = len(index)
        stack.append(start)
        on_stack.add(start)
        while work:
            node, targets = work[-1]
            for target in targets:
                if target not in index:
                    index[target] = low[target] = len(index)
                    stack.append(target)
                    on_stack.add(target)
                    work.append((target, iter(sorted(graph[target]))))
                    break
                if target in on_stack:
                    low[node] = min(low[node], index[target])
            else:
                work.pop()
                if work:
                    parent = work[-1][0]
                    low[parent] = min(low[parent], low[node])
                if low[node] == index[node]:
                    component = []
                    while True:
                        member = stack.pop()
                        on_stack.discard(member)
                        component.append(member)
                        if member == node:
                            break
                    result.append(sorted(component))
    return result


def simple_cycles(graph: Graph, component: list[str]) -> Iterator[list[str]]:
    """Johnson's algorithm. Every cycle starts at its smallest package."""
    for position, start in enumerate(component):
        rest = set(component[position:])
        sub = {node: graph[node] & rest for node in rest}
        scope = next(set(c) for c in components(sub) if start in c)
        sub = {node: sub[node] & scope for node in scope}
        if len(scope) < 2:
            continue
        path = [start]
        blocked = {start}
        closed: set[str] = set()
        waiting: dict[str, set[str]] = defaultdict(set)
        work = [(start, sorted(sub[start], reverse=True))]
        while work:
            node, targets = work[-1]
            if targets:
                target = targets.pop()
                if target == start:
                    yield list(path)
                    closed.update(path)
                elif target not in blocked:
                    path.append(target)
                    closed.discard(target)
                    blocked.add(target)
                    work.append((target, sorted(sub[target], reverse=True)))
                continue
            if node in closed:
                release = [node]
                while release:
                    freed = release.pop()
                    if freed in blocked:
                        blocked.discard(freed)
                        release.extend(waiting.pop(freed, ()))
            else:
                for target in sub[node]:
                    waiting[target].add(node)
            work.pop()
            path.pop()


def shortest_cycle(graph: Graph, scope: set[str], source: str, target: str) -> list[str]:
    """Shortest cycle through source -> target, rotated to its smallest package."""
    parent = {target: target}
    queue = [target]
    for node in queue:
        for following in sorted(graph[node] & scope):
            if following not in parent:
                parent[following] = node
                queue.append(following)
    path = [source]
    while path[-1] != target:
        path.append(parent[path[-1]])
    path.reverse()  # target ... source; the closing hop is source -> target
    pivot = path.index(min(path))
    return path[pivot:] + path[:pivot]


# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------

@dataclass
class Violation:
    key: str
    kind: str  # unassigned, inversion, cycle, tangled-edge
    title: str
    hops: list[tuple[str, str]] = field(default_factory=list)
    baselined: bool = False


@dataclass
class Report:
    violations: list[Violation]
    stale: list[str]

    @property
    def new(self) -> list[Violation]:
        return [v for v in self.violations if not v.baselined]


def check(config: Config, packages: PackageGraph) -> Report:
    layer_of = config.layer_of
    found: list[Violation] = []

    for package, sample in packages.sample.items():
        if package not in layer_of:
            found.append(Violation(
                f"unassigned:{package}", "unassigned",
                f"UNASSIGNED: package '{package}' is not assigned to any layer (sample file: {sample})",
            ))

    for source, target in packages.edges:
        if source in layer_of and target in layer_of and layer_of[source] < layer_of[target]:
            found.append(Violation(
                f"inversion:{source}->{target}", "inversion",
                f"INVERSION: {source} ({config.layer_label(source)})"
                f" -> {target} ({config.layer_label(target)})",
                [(source, target)],
            ))

    graph = packages.adjacency
    cycles: list[Violation] = []
    tangled: set[str] = set()  # keys for every edge that sits on some cycle
    for component in components(graph):
        if len(component) < 2:
            continue
        scope = set(component)
        inner = [(s, t) for s in component for t in sorted(graph[s] & scope)]
        tangled.update(f"cycle-edge:{s}->{t}" for s, t in inner)
        enumerated: list[list[str]] | None = []
        for cycle in simple_cycles(graph, component):
            enumerated.append(cycle)
            if len(enumerated) > MAX_CYCLES:
                enumerated = None
                break
        if enumerated is not None:
            for cycle in enumerated:
                ring = " -> ".join([*cycle, cycle[0]])
                cycles.append(Violation(
                    "cycle:" + "->".join([*cycle, cycle[0]]), "cycle",
                    f"{cycle_tag(config, cycle)}: {ring}", hops_of(cycle),
                ))
            continue
        for source, target in inner:
            cycle = shortest_cycle(graph, scope, source, target)
            ring = " -> ".join([*cycle, cycle[0]])
            cycles.append(Violation(
                f"cycle-edge:{source}->{target}", "tangled-edge",
                f"{cycle_tag(config, cycle)}: {ring} (shortest through {source} -> {target}; "
                f"{len(component)} packages form over {MAX_CYCLES} cycles)", hops_of(cycle),
            ))
    found += sorted(cycles, key=lambda v: v.key)

    # A cycle can move between the two reporting modes as edges come and go, so
    # each form of baseline entry covers the other.
    recorded = set(config.baseline)
    covered_edges = {k for k in recorded if k.startswith("cycle-edge:")}
    for violation in found:
        violation.baselined = violation.key in recorded
        if violation.kind == "cycle" and not violation.baselined:
            violation.baselined = all(
                f"cycle-edge:{s}->{t}" in covered_edges for s, t in violation.hops
            )
    edge_keys = {f"{s}->{t}" for s, t in packages.edges}
    live_cycles = {k for k in recorded if k.startswith("cycle:") and cycle_is_live(k, edge_keys)}
    for violation in found:
        if violation.kind == "tangled-edge" and not violation.baselined:
            hop = violation.key.removeprefix("cycle-edge:")
            violation.baselined = any(hop in ring_hops(k) for k in live_cycles)

    present = {v.key for v in found} | tangled | live_cycles
    return Report(found, sorted(recorded - present))


def cycle_tag(config: Config, cycle: list[str]) -> str:
    # An unassigned package counts as its own layer.
    layers = {config.layer_of.get(package, package) for package in cycle}
    return "SAME-LAYER CYCLE" if len(layers) == 1 else "CROSS-LAYER CYCLE"


def hops_of(cycle: list[str]) -> list[tuple[str, str]]:
    return list(zip(cycle, [*cycle[1:], cycle[0]]))


def ring_hops(key: str) -> list[str]:
    ring = key.removeprefix("cycle:").split("->")
    return [f"{s}->{t}" for s, t in zip(ring, ring[1:])]


def cycle_is_live(key: str, edge_keys: set[str]) -> bool:
    hops = ring_hops(key)
    ring = key.removeprefix("cycle:").split("->")
    return (
        len(hops) > 1
        and ring[0] == ring[-1] == min(ring)
        and len(set(ring)) == len(hops)
        and all(hop in edge_keys for hop in hops)
    )


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------

def example_lines(packages: PackageGraph, hop: tuple[str, str]) -> list[str]:
    edges = packages.edges[hop]
    return [
        f"{source}{f':{line}' if line else ''} -> {target}"
        for source, line, target in edges[:MAX_EXAMPLES]
    ]


def config_warnings(config: Config, code: CodeGraph, packages: PackageGraph) -> list[str]:
    result = sorted(code.warnings)
    for package in sorted(config.layer_of):
        if package not in packages.sample:
            result.append(f"package '{package}' is in layers but has no source files")
    for prefix, package in sorted(config.overrides.items()):
        if package not in packages.sample and package not in config.layer_of:
            result.append(f"packages override '{package}' ({prefix}) matches no source files")
    return result


def render_text(config: Config, code: CodeGraph, packages: PackageGraph, report: Report) -> str:
    lines: list[str] = []
    for violation in report.new:
        lines.append(violation.title)
        for hop in violation.hops:
            indent = "  "
            if violation.kind != "inversion":
                lines.append(f"  {hop[0]} -> {hop[1]}")
                indent = "    "
            lines += [indent + example for example in example_lines(packages, hop)]
            extra = len(packages.edges[hop]) - MAX_EXAMPLES
            if extra > 0:
                lines.append(f"{indent}+{extra} more")
    for key in report.stale:
        lines.append(f"STALE BASELINE: {key} is no longer violated (run --prune-baseline)")
    lines += [f"WARNING: {warning}" for warning in config_warnings(config, code, packages)]
    baselined = len(report.violations) - len(report.new)
    lines.append(
        f"{'FAIL' if report.new else 'OK'}: {len(report.new)} new violation(s), "
        f"{baselined} baselined, {len(report.stale)} stale; "
        f"{len(config.layers)} layers, {len(packages.sample)} packages, "
        f"{len(packages.edges)} package edges, {len(code.files)} files"
    )
    return "\n".join(lines)


def render_json(config: Config, code: CodeGraph, packages: PackageGraph, report: Report) -> str:
    def edge_json(hop: tuple[str, str]) -> dict:
        return {
            "from": hop[0],
            "to": hop[1],
            "files": [
                {"from": source, "line": line or None, "to": target}
                for source, line, target in packages.edges[hop]
            ],
        }

    return dump({
        "ok": not report.new,
        "root": config.show(config.root),
        "languages": code.languages,
        "layers": [
            {"index": i, "name": name, "packages": sorted(members)}
            for i, (name, members) in enumerate(config.layers)
        ],
        "packages": packages.file_count,
        "edges": [
            {"from": s, "to": t, "count": len(e)} for (s, t), e in packages.edges.items()
        ],
        "violations": [
            {
                "key": v.key,
                "kind": v.kind,
                "message": v.title,
                "baselined": v.baselined,
                "edges": [edge_json(hop) for hop in v.hops],
            }
            for v in report.violations
        ],
        "staleBaseline": report.stale,
        "warnings": config_warnings(config, code, packages),
    })


def dump(value: object) -> str:
    return json.dumps(value, indent=2, ensure_ascii=False)


def render_mermaid(config: Config, packages: PackageGraph) -> str:
    def quote(text: str) -> str:
        return '"' + text.replace("&", "&amp;").replace('"', "#quot;") + '"'

    names = sorted(set(packages.sample) | set(config.layer_of))
    ids = {package: f"p{number}" for number, package in enumerate(names)}
    unassigned = [p for p in names if p not in config.layer_of]
    groups = [("unassigned", "UNASSIGNED", unassigned)] if unassigned else []
    for index in range(len(config.layers) - 1, -1, -1):
        name, members = config.layers[index]
        groups.append((f"L{index}", f"L{index}: {name}", sorted(members)))

    lines = ["flowchart TB"]
    rows: list[list[str]] = []
    for group, title, members in groups:
        lines.append(f"  subgraph {group}[{quote(title)}]")
        row = [ids[p] for p in members] or [f"{group}_empty"]
        labels = members or ["(no packages)"]
        lines += [f"    {node}[{quote(label)}]" for node, label in zip(row, labels)]
        lines.append("  end")
        rows.append(row)

    component_of = {
        p: number for number, c in enumerate(components(packages.adjacency)) for p in c
    }
    offending: list[int] = []
    for number, (source, target) in enumerate(packages.edges):
        source_layer, target_layer = config.layer_of.get(source), config.layer_of.get(target)
        label = None
        if source_layer is not None and target_layer is not None and source_layer < target_layer:
            label = "inversion"
        elif component_of[source] == component_of[target]:
            label = "cycle"
        arrow = f"-. {label} .->" if label else "-->"
        lines.append(f"  {ids[source]} {arrow} {ids[target]}")
        if label:
            offending.append(number)
    # Invisible links hold each layer above the next one down.
    for upper, lower in zip(rows, rows[1:]):
        lines += [f"  {upper[0]} ~~~ {node}" for node in lower]
    if offending:
        numbers = ",".join(map(str, offending))
        lines.append(f"  linkStyle {numbers} stroke:red,stroke-width:2px,stroke-dasharray:5 5")
    if unassigned:
        lines.append("  style unassigned stroke:red,stroke-dasharray:5 5")
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------

def discover(root_name: str, depth: int, language: str, as_json: bool) -> int:
    base = Path.cwd().resolve()
    root = (base / root_name).resolve()
    if not root.is_dir():
        raise LayerCheckError(f"root directory not found: {root_name}")
    tsconfig = base / "tsconfig.json"
    config = Config(
        base=base, root=root, language=language, depth=depth,
        tsconfig=tsconfig if tsconfig.is_file() else None,
    )
    code = extract(config)
    packages = package_graph(config, code)
    graph = packages.adjacency

    # Lowest level that keeps every dependency pointing down. Packages in one
    # cycle share a level.
    level: dict[str, int] = {}
    for component in components(graph):
        below = [level[t] for s in component for t in graph[s] if t not in component]
        for package in component:
            level[package] = max(below, default=-1) + 1
    members: dict[int, list[str]] = defaultdict(list)
    for package in sorted(level):
        members[level[package]].append(package)
    skeleton = {
        "language": language,
        "root": config.show(root),
        "packageDepth": depth,
        "packages": {},
        "layers": [{"name": f"layer-{n}", "packages": members[n]} for n in sorted(members)],
        "ignore": DEFAULT_IGNORE,
        "tsconfig": "tsconfig.json",
        "baseline": [],
    }
    edges = [{"from": s, "to": t, "count": len(e)} for (s, t), e in packages.edges.items()]
    if as_json:
        print(dump({
            "languages": code.languages, "packages": packages.file_count, "edges": edges,
            "warnings": sorted(code.warnings), "config": skeleton,
        }))
        return 0
    print(f"PACKAGES ({len(packages.sample)})")
    for package, count in packages.file_count.items():
        incoming = sum(package in members for members in graph.values())
        print(f"  {package}: {count} files, {len(graph[package])} out, {incoming} in")
    print(f"EDGES ({len(edges)})")
    for edge in edges:
        print(f"  {edge['from']} -> {edge['to']} ({edge['count']})")
    for warning in sorted(code.warnings):
        print(f"WARNING: {warning}")
    print("STARTER layers.json (grouped by observed depth; regroup and rename by intent)")
    print(dump(skeleton))
    return 0


def write_baseline(path: Path, keys: list[str]) -> None:
    raw = read_config_file(path)
    if raw.get("baseline", []) != keys:
        raw["baseline"] = keys
        path.write_text(dump(raw) + "\n", encoding="utf-8")


def run_check(args: argparse.Namespace) -> int:
    path = Path(args.config)
    render_only = args.mermaid and not args.check
    config = load_config(path, allow_missing_root=render_only)
    code = extract(config, allow_empty=render_only)
    packages = package_graph(config, code)
    if render_only:
        print(render_mermaid(config, packages))
        return 0
    report = check(config, packages)

    if args.write_baseline:
        keys = sorted(v.key for v in report.violations)
        before = set(config.baseline)
        write_baseline(path, keys)
        print(
            f"BASELINE: recorded {len(keys)} violation(s) in {args.config} "
            f"({len(set(keys) - before)} added, {len(before - set(keys))} removed)"
        )
        return 0
    if args.prune_baseline:
        keys = sorted(set(config.baseline) - set(report.stale))
        write_baseline(path, keys)
        # Keep stdout parseable when combined with --json.
        out = sys.stderr if args.json else sys.stdout
        for key in report.stale:
            print(f"PRUNED: {key}", file=out)
        report.stale = []

    if args.mermaid:
        print(render_mermaid(config, packages))
        print(render_text(config, code, packages, report), file=sys.stderr)
    else:
        render = render_json if args.json else render_text
        print(render(config, code, packages, report))
    return 1 if report.new else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Check that real code follows an acyclic layered architecture.",
        epilog="Exit codes: 0 clean, 1 violations, 2 config or tool error.",
    )
    parser.add_argument("--config", default="layers.json", help="config file (default: layers.json)")
    parser.add_argument("--check", action="store_true",
                        help="with --mermaid, also check (report on stderr) and set the exit code")
    parser.add_argument("--json", action="store_true", help="print a JSON report")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--mermaid", action="store_true", help="print the layer diagram")
    mode.add_argument("--discover", action="store_true",
                      help="print real packages, edges, and a starter config")
    mode.add_argument("--write-baseline", action="store_true",
                      help="record every current violation in the config")
    mode.add_argument("--prune-baseline", action="store_true",
                      help="drop fixed violations from the baseline, then check")
    mode.add_argument("--self-test", action="store_true", help="run the built-in tests")
    mode.add_argument("--self-test-ts", action="store_true",
                      help="run only the dependency-cruiser end-to-end test")
    parser.add_argument("--with-depcruise", action="store_true",
                        help="with --self-test, also run the dependency-cruiser test")
    parser.add_argument("--root", help="with --discover, the source root (default: src)")
    parser.add_argument("--package-depth", type=int, help="with --discover (default: 1)")
    parser.add_argument("--language", choices=LANGUAGES, help="with --discover (default: auto)")
    args = parser.parse_args(argv)
    if not args.discover and (args.root or args.package_depth is not None or args.language):
        parser.error("--root, --package-depth, and --language only apply to --discover")
    if args.package_depth is not None and args.package_depth < 1:
        parser.error("--package-depth must be 1 or more")
    if args.json and (args.mermaid or args.write_baseline):
        parser.error("--json does not combine with --mermaid or --write-baseline")

    try:
        if args.self_test or args.self_test_ts:
            return self_test(python=args.self_test, ts=args.self_test_ts or args.with_depcruise)
        if args.discover:
            return discover(
                args.root or "src", args.package_depth or 1, args.language or "auto", args.json
            )
        return run_check(args)
    except LayerCheckError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 2
    except Exception as error:  # an unexpected failure must not look like violations (exit 1)
        print(f"ERROR: {type(error).__name__}: {error}", file=sys.stderr)
        return 2


# ---------------------------------------------------------------------------
# Self-test
# ---------------------------------------------------------------------------

class Fixture:
    """A temporary project driven through main(), as a user would run it."""

    def __init__(self, directory: str, files: dict[str, str], **config: object) -> None:
        self.dir = Path(directory).resolve()
        self.config = self.dir / "layers.json"
        self.set_config(**config)
        self.write(files)

    def write(self, files: dict[str, str]) -> None:
        for name, text in files.items():
            path = self.dir / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")

    def set_config(self, **config: object) -> None:
        self.config.write_text(json.dumps(config), encoding="utf-8")

    def baseline(self) -> list[str]:
        return json.loads(self.config.read_text(encoding="utf-8")).get("baseline", [])

    def run(self, *argv: str) -> tuple[int, str, str]:
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = main(["--config", str(self.config), *argv])
        return code, out.getvalue(), err.getvalue()


TEST_LAYERS = [
    {"name": "foundation", "packages": ["common", "types"]},
    {"name": "domain", "packages": ["models", "rules"]},
    {"name": "app", "packages": ["api"]},
]
CLEAN_FILES = {
    "src/types/ids.py": "ID = str\n",
    "src/common/util.py": "from types.ids import ID\n",  # same layer, acyclic
    "src/models/user.py": "import os\nfrom common.util import ID\n",
    "src/rules/limits.py": "LIMIT = 1\n",
    "src/api/main.py": "from models import user\nimport common.util\n",
    "src/api/main.test.py": "import nothing_here\n",
}


def self_test(python: bool, ts: bool) -> int:
    tests = []
    if python:
        tests += [
            test_clean, test_inversion, test_cross_layer_cycle, test_same_layer_cycle,
            test_unassigned, test_baseline, test_mermaid, test_python_imports, test_discover,
            test_config_errors, test_cycle_enumeration, test_tangle, test_depcruise_json,
            test_unexpected_errors, test_ignored_source, test_unreadable_directory,
            test_depcruise_pin,
        ]
    if ts:
        tests.append(test_typescript)
    failed = 0
    for test in tests:
        label = (test.__doc__ or test.__name__).strip()
        try:
            with tempfile.TemporaryDirectory() as directory:
                test(directory)
            print(f"ok    {label}")
        except (AssertionError, LayerCheckError) as error:
            failed += 1
            print(f"FAIL  {label}\n      {error}")
    print(f"self-test: {len(tests) - failed} passed, {failed} failed")
    return 1 if failed else 0


def expect(condition: object, detail: object = "") -> None:
    # Not `assert`: these must still run under python -O.
    if not condition:
        raise AssertionError(str(detail) or "expectation failed")


def expect_run(result: tuple[int, str, str], code: int, *needles: str) -> str:
    text = result[1] + result[2]
    expect(result[0] == code, f"expected exit {code}, got {result[0]}:\n{text}")
    for needle in needles:
        expect(needle in text, f"missing {needle!r} in:\n{text}")
    return text


def test_clean(directory: str) -> None:
    """(a) clean graph with a same-layer edge passes, identically on each run"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    first = expect_run(fixture.run(), 0, "OK: 0 new violation(s)", "4 package edges, 5 files")
    expect(first == expect_run(fixture.run(), 0), "output changed between runs")
    data = json.loads(fixture.run("--json")[1])
    expect({"from": "common", "to": "types", "count": 1} in data["edges"], data["edges"])


def test_inversion(directory: str) -> None:
    """(b) layer inversion fails with the edge and file locations"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/rules/limits.py": "\nimport api.main\n"})
    text = expect_run(
        fixture.run(), 1,
        "INVERSION: rules (L1:domain) -> api (L2:app)\n  src/rules/limits.py:2 -> src/api/main.py\n",
    )
    expect("CYCLE" not in text, text)
    fixture.write({"src/rules/limits.py": "import api.main\n" * 7})
    expect_run(fixture.run(), 1, "src/rules/limits.py:5 -> src/api/main.py\n  +2 more")


def test_cross_layer_cycle(directory: str) -> None:
    """(c) cross-layer cycle fails with the full path, beside its inversion"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/types/ids.py": "import api.main\n"})
    expect_run(
        fixture.run(), 1,
        "INVERSION: types (L0:foundation) -> api (L2:app)",
        "CROSS-LAYER CYCLE: api -> common -> types -> api\n"
        "  api -> common\n    src/api/main.py:2 -> src/common/util.py\n",
        "CROSS-LAYER CYCLE: api -> models -> common -> types -> api",
    )


def test_same_layer_cycle(directory: str) -> None:
    """(d) same-layer cycle fails with the full path and no inversion"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/types/ids.py": "import common.util\n"})
    text = expect_run(fixture.run(), 1, "SAME-LAYER CYCLE: common -> types -> common\n")
    expect("INVERSION" not in text and "CROSS" not in text, text)


def test_unassigned(directory: str) -> None:
    """(e) unassigned package fails and is named"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/extra/a.py": "", "src/top.py": ""})
    expect_run(
        fixture.run(), 1,
        "UNASSIGNED: package 'extra' is not assigned to any layer (sample file: src/extra/a.py)",
        "UNASSIGNED: package '.' is not assigned to any layer (sample file: src/top.py)",
    )


def test_baseline(directory: str) -> None:
    """(f) baseline suppresses recorded violations, fails new ones, finds stale ones"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/types/ids.py": "import common.util\n", "src/extra/a.py": ""})
    expect_run(fixture.run("--write-baseline"), 0, "2 added, 0 removed")
    recorded = ["cycle:common->types->common", "unassigned:extra"]
    expect(fixture.baseline() == recorded, fixture.baseline())
    expect_run(fixture.run(), 0, "OK: 0 new violation(s), 2 baselined, 0 stale")

    fixture.write({"src/rules/limits.py": "import api.main\n"})
    text = expect_run(fixture.run(), 1, "INVERSION: rules", "FAIL: 1 new violation(s), 2 baselined")
    expect("CYCLE" not in text and "UNASSIGNED" not in text, text)

    fixture.write({"src/types/ids.py": ""})
    expect_run(fixture.run(), 1, "STALE BASELINE: cycle:common->types->common")
    expect(fixture.baseline() == recorded, "a plain check rewrote the baseline")
    expect_run(fixture.run("--prune-baseline"), 1, "PRUNED: cycle:common->types->common")
    expect(fixture.baseline() == ["unassigned:extra"], "prune must not add new violations")
    fixture.write({"src/rules/limits.py": ""})
    expect_run(fixture.run(), 0, "1 baselined, 0 stale")


def test_mermaid(directory: str) -> None:
    """(g) Mermaid puts the top layer first and marks offending edges"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    code, text, _ = fixture.run("--mermaid")
    lines = text.splitlines()
    expect(code == 0 and lines[0] == "flowchart TB", text)
    order = [line.strip() for line in lines if line.strip().startswith("subgraph")]
    expect(order == [
        'subgraph L2["L2: app"]', 'subgraph L1["L1: domain"]', 'subgraph L0["L0: foundation"]',
    ], order)
    expect(sum(line == "  end" for line in lines) == 3 and "linkStyle" not in text, text)

    fixture.write({"src/rules/limits.py": "import api.main\n", "src/types/ids.py": "import common.util\n"})
    code, text, _ = fixture.run("--mermaid")
    edges = [line for line in text.splitlines() if "->" in line]
    marked = [str(n) for n, line in enumerate(edges) if "-." in line]
    expect(code == 0 and len(marked) == 3, text)
    expect(f"linkStyle {','.join(marked)} stroke:red" in text, text)
    expect(text.index("~~~") > text.index(edges[-1]), "invisible links shift linkStyle numbers")
    expect_run(fixture.run("--mermaid", "--check"), 1, "flowchart TB", "INVERSION: rules")

    fixture.set_config(root="not-written-yet", layers=TEST_LAYERS)
    expect_run(fixture.run("--mermaid"), 0, 'p0["api"]')


def test_python_imports(directory: str) -> None:
    """(h) Python extractor resolves relative, absolute, and prefixed imports"""
    fixture = Fixture(directory, {
        "pkg/app/__init__.py": "",
        "pkg/app/a/__init__.py": "",
        "pkg/app/a/deep/one.py": (
            "from ...b import thing\n"         # 1 relative module
            "from ...b.thing import NAME\n"    # 2 name inside a module
            "from app.b import thing\n"        # 3 prefixed by the root name
            "import pkg.app.b.thing as t\n"    # 4 prefixed by the root path
            "from b import *\n"                # 5 star import hits __init__
            "from ... import c\n"              # 6 namespace directory
            "from . import two\n"              # 7 intra-package, no edge
            "import json, c\n"                 # 8 stdlib and bare namespace, no edge
            "def f():\n    import b.thing.x\n"  # 10 nested, unresolved tail
            "from .gone import y\n"            # 11 unresolved
        ),
        "pkg/app/a/deep/two.py": "",
        "pkg/app/b/__init__.py": "",
        "pkg/app/b/thing.py": "NAME = 1\n",
        "pkg/app/c/mod.py": "",
    }, root="pkg/app", language="python", layers=[
        {"name": "low", "packages": ["b", "c", "."]}, {"name": "high", "packages": ["a"]},
    ])
    config = load_config(fixture.config)
    code = extract(config)
    one = "pkg/app/a/deep/one.py"
    found = {(line, target) for source, line, target in code.edges if source == one}
    thing, init = "pkg/app/b/thing.py", "pkg/app/b/__init__.py"
    expect(found == {
        (1, thing), (2, thing), (3, thing), (4, thing), (5, init),
        (6, "pkg/app/c/"), (7, "pkg/app/a/deep/two.py"), (10, thing),
    }, sorted(found))
    expect(code.warnings == {f"unresolved import in {one}:11: .gone (y)"}, code.warnings)
    expect(config.package_of("pkg/app/c/") == "c")
    expect_run(fixture.run(), 0, "WARNING: unresolved import")

    fixture.write({"pkg/app/b/thing.py": "def broken(:\n"})
    expect_run(fixture.run(), 2, "cannot parse pkg/app/b/thing.py:1")


def test_discover(directory: str) -> None:
    """--discover prints packages and a starter config that loads"""
    fixture = Fixture(directory, CLEAN_FILES)
    before = os.getcwd()
    os.chdir(directory)
    try:
        expect_run(fixture.run("--discover", "--root", "src"), 0,
                   "PACKAGES (5)", "  api: 1 files, 2 out, 0 in", "  api -> common (1)")
        data = json.loads(fixture.run("--discover", "--root", "src", "--json")[1])
    finally:
        os.chdir(before)
    fixture.set_config(**data["config"])
    expect([layer["packages"] for layer in data["config"]["layers"]]
           == [["rules", "types"], ["common"], ["models"], ["api"]], data["config"])
    expect_run(fixture.run(), 0)


def test_config_errors(directory: str) -> None:
    """config errors exit 2; overrides and ignore globs apply"""
    fixture = Fixture(directory, CLEAN_FILES)
    twice = [{"name": "x", "packages": ["common"]}, {"name": "y", "packages": ["common"]}]
    for config, needle in [
        ({"layers": twice}, "package 'common' is listed more than once"),
        ({"layers": []}, "layers must be a non-empty list"),
        ({"layers": TEST_LAYERS, "layer": 1}, "unknown config keys: layer"),
        ({"layers": TEST_LAYERS, "packageDepth": 0}, "packageDepth"),
        ({"layers": TEST_LAYERS, "root": "nope"}, "root directory not found"),
        ({"layers": TEST_LAYERS, "ignore": ["**"]}, "no auto source files"),
        ({"layers": TEST_LAYERS, "tsconfig": "other.json"}, "tsconfig not found"),
    ]:
        fixture.set_config(**config)
        expect_run(fixture.run(), 2, "ERROR: ", needle)
    fixture.config.unlink()
    expect_run(fixture.run(), 2, "config not found")

    fixture.write({"src/api/v1/x.py": "", "src/api/skip/x.py": ""})
    fixture.set_config(
        layers=TEST_LAYERS, packages={"v1": "api/v1", "web": "api"}, ignore=["api/skip/**", "**/*.test.*"],
    )
    text = expect_run(fixture.run(), 1, "'v1'", "sample file: src/api/v1/x.py", "'web'")
    expect("skip" not in text, text)


def test_cycle_enumeration(directory: str) -> None:
    """every simple cycle is found once, smallest package first"""
    nodes = ["a", "b", "c", "d", "e"]
    complete = {n: {m for m in nodes if m != n} for n in nodes}
    found = [tuple(c) for c in simple_cycles(complete, nodes)]
    expect(len(found) == len(set(found)) == 84, len(found))  # 10 + 20 + 30 + 24
    expect(all(c[0] == min(c) for c in found))
    graph = {"a": {"b"}, "b": {"c", "a"}, "c": {"a"}, "d": {"a"}}
    expect(list(simple_cycles(graph, ["a", "b", "c"])) == [["a", "b"], ["a", "b", "c"]])
    expect(components(graph) == [["a", "b", "c"], ["d"]], components(graph))


def test_tangle(directory: str) -> None:
    """a dense tangle is reported per edge and its baseline only ratchets down"""
    names = [f"m{n}" for n in range(9)]

    def body(name: str, skip: tuple[str, ...] = ()) -> str:
        return "".join(f"import {m}.x\n" for m in names if m != name and m not in skip)

    fixture = Fixture(
        directory, {f"src/{n}/x.py": body(n) for n in names},
        layers=[{"name": "all", "packages": [*names, "z"]}],
    )
    expect_run(fixture.run(), 1, "FAIL: 72 new", "SAME-LAYER CYCLE: m0 -> m1 -> m0 (shortest")
    fixture.run("--write-baseline")
    expect_run(fixture.run(), 0, "72 baselined, 0 stale")
    # Shrinking far enough to list single cycles must not raise new violations.
    keep = {"m0": ("m1",), "m1": ("m2",), "m2": ("m0",)}
    fixture.write({
        f"src/{n}/x.py": "".join(f"import {m}.x\n" for m in keep.get(n, ())) for n in names
    })
    expect_run(fixture.run("--prune-baseline"), 0, "PRUNED: cycle-edge:m0->m2", "1 baselined, 0 stale")
    expect(len(fixture.baseline()) == 3, fixture.baseline())
    fixture.write({"src/z/x.py": "import m0.x\n", "src/m2/x.py": "import m0.x\nimport z.x\n"})
    expect_run(fixture.run(), 1, "FAIL: 1 new", "SAME-LAYER CYCLE: m0 -> m1 -> m2 -> z -> m0")


def test_depcruise_json(directory: str) -> None:
    """dependency-cruiser JSON maps workspaces and refuses skipped files"""
    fixture = Fixture(directory, {}, root="packages", layers=[{"name": "l", "packages": ["a", "b"]}])
    (fixture.dir / "packages").mkdir()
    config = load_config(fixture.config)
    source = "packages/a/i.ts"

    def dependency(module: str, resolved: str, unresolved: bool = False) -> dict:
        return {"module": module, "resolved": resolved, "couldNotResolve": unresolved}

    data = {"modules": [{"source": source, "dependencies": [
        dependency("@x/b", "packages/b/dist/index.js"),
        dependency("@x/b/sub", "@x/b/sub", True),
        dependency("left-pad", "left-pad", True),
        dependency("./gone", "./gone", True),
        dependency("../b/i", "packages/b/i.ts"),
    ]}]}
    graph = CodeGraph()
    read_depcruise(config, [source], {"@x/b": "packages/b/"}, data, graph)
    expect(graph.edges == {(source, 0, "packages/b/"), (source, 0, "packages/b/i.ts")}, graph.edges)
    expect(graph.warnings == {f"unresolved import in {source}: ./gone"}, graph.warnings)
    try:
        read_depcruise(config, [source, "packages/b/i.ts"], {}, data, CodeGraph())
    except LayerCheckError as error:
        expect("skipped 1 source file(s), such as packages/b/i.ts" in str(error), error)
    else:
        expect(False, "a skipped source file must be an error")


def test_unexpected_errors(directory: str) -> None:
    """unexpected errors exit 2 with one line, never 1"""
    global run_check
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/rules/limits.py": "import api.main\n"})
    fixture.config.chmod(0o444)
    try:
        if not os.access(fixture.config, os.W_OK):  # root can still write
            text = expect_run(fixture.run("--write-baseline"), 2, "ERROR: PermissionError")
            expect("Traceback" not in text and text.count("\n") == 1, text)
    finally:
        fixture.config.chmod(0o644)

    def fail(error: BaseException):
        def raiser(args: argparse.Namespace) -> int:
            raise error
        return raiser

    original = run_check
    try:
        run_check = fail(OSError("disk went away"))
        expect_run(fixture.run(), 2, "ERROR: OSError: disk went away\n")
        run_check = fail(RuntimeError("boom"))
        expect_run(fixture.run(), 2, "ERROR: RuntimeError: boom\n")
        for stop in (KeyboardInterrupt(), SystemExit(3)):
            run_check = fail(stop)
            try:
                fixture.run()
            except type(stop):
                pass
            else:
                expect(False, f"{type(stop).__name__} must not be swallowed")
    finally:
        run_check = original
    expect_run(fixture.run(), 1, "INVERSION: rules")


def test_ignored_source(directory: str) -> None:
    """a default-ignored build or dist directory that holds source warns, exit unchanged"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/build/x.py": "import api.main\n", "src/api/dist/readme.txt": ""})
    code, out, err = fixture.run()
    expect(code == 0 and "OK: 0 new violation(s)" in out, out + err)
    expect("WARNING: ignore pattern **/build/** skips src/build/, which holds source" in err, err)
    expect('without **/build/**' in err and '"src/build/**"' in err, err)
    expect("dist" not in err and "WARNING" not in out, out + err)

    (fixture.dir / "src/build/x.py").unlink()
    fixture.write({"src/build/x.test.py": "import api.main\n", "src/build/__pycache__/x.py": ""})
    expect(fixture.run()[2] == "", "files that other patterns ignore are not hidden source")

    fixture.write({"src/build/x.py": "import api.main\n"})
    fixture.set_config(layers=TEST_LAYERS, ignore=["src/build/**", "**/*.test.*"])
    code, _, err = fixture.run()
    expect(code == 0 and err == "", "ignoring the directory by path is a recorded choice")
    fixture.set_config(layers=TEST_LAYERS, ignore=["**/*.test.*"])
    expect_run(fixture.run(), 1, "UNASSIGNED: package 'build'")


def test_unreadable_directory(directory: str) -> None:
    """an unreadable directory warns instead of passing on a partial graph in silence"""
    fixture = Fixture(directory, CLEAN_FILES, layers=TEST_LAYERS)
    fixture.write({"src/rules/deep/x.py": "import api.main\n"})
    locked = fixture.dir / "src/rules/deep"
    locked.chmod(0)
    try:
        if os.access(locked, os.R_OK):  # root, or a platform without directory modes
            return
        code, out, err = fixture.run()
    finally:
        locked.chmod(0o755)
    expect(code == 0 and "OK: 0 new violation(s)" in out, out + err)
    expect("WARNING: cannot read src/rules/deep (" in err and "not checked" in err, err)
    expect_run(fixture.run(), 1, "INVERSION: rules")


def test_depcruise_pin(directory: str) -> None:
    """the npx fallback pins a dependency-cruiser major version"""
    global shutil
    fixture = Fixture(directory, {}, layers=TEST_LAYERS)
    (fixture.dir / "src").mkdir()
    config = load_config(fixture.config)

    class OnlyNpx:
        @staticmethod
        def which(name: str, path: str | None = None) -> str | None:
            return "npx" if name == "npx" and path is None else None

    original = shutil
    try:
        shutil = OnlyNpx  # type: ignore[assignment]
        command = depcruise_command(config)
    finally:
        shutil = original
    expect(re.fullmatch(r"dependency-cruiser@\d+", DEPCRUISE_PACKAGE), DEPCRUISE_PACKAGE)
    expect(command[:4] == ["npx", "--yes", "--package", DEPCRUISE_PACKAGE], command)


def test_typescript(directory: str) -> None:
    """TypeScript end to end through dependency-cruiser"""
    fixture = Fixture(directory, {
        "tsconfig.json": '{"compilerOptions": {"baseUrl": ".", "paths": {"@/*": ["src/*"]}}}',
        "src/types/ids.ts": "export type Id = string;\n",
        "src/common/util.ts": "export const id = 1;\n",
        "src/common/index.ts": 'export * from "./util";\n',  # barrel
        "src/models/user.ts": 'import type { Id } from "@/types/ids";\nexport type User = Id;\n',
        "src/rules/limits.cjs": 'module.exports = require("../common/util");\n',
        "src/api/package.json": '{"name": "@demo/api", "main": "dist/index.js"}',
        "src/api/main.tsx": 'import { id } from "@/common";\nexport const x = id;\n',
        "src/api/lazy.mts": 'export const load = () => import("../models/user");\n',
        "src/api/main.test.ts": 'import "../nowhere";\n',
    }, layers=TEST_LAYERS)
    result = fixture.run("--json")
    expect_run(result, 0)
    edges = {(e["from"], e["to"]) for e in json.loads(result[1])["edges"]}
    expect(edges == {
        ("api", "common"), ("api", "models"), ("models", "types"), ("rules", "common"),
    }, sorted(edges))
    fixture.write({"src/types/ids.ts": 'import type { User } from "../models/user";\nexport type Id = User;\n'})
    expect_run(
        fixture.run(), 1,
        "INVERSION: types (L0:foundation) -> models (L1:domain)\n"
        "  src/types/ids.ts -> src/models/user.ts\n",
        "CROSS-LAYER CYCLE: models -> types -> models",
    )
    fixture.write({
        "src/types/ids.ts": "export type Id = string;\n",
        "src/common/util.ts": 'import { x } from "@demo/api";\nexport const id = x;\n',
    })
    expect_run(fixture.run(), 1, "INVERSION: common (L0:foundation) -> api (L2:app)")


if __name__ == "__main__":
    sys.exit(main())
