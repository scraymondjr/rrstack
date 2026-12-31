#!/usr/bin/env python3
"""Print a product-model status view from use cases and milestones.

No third-party dependencies. Parses a limited YAML subset used by this
template: mappings, sequences, scalars (plain, quoted, and |/> blocks),
and comments. No tags, anchors, or merge keys.

Usage:
  python scripts/status.py
  python scripts/status.py examples/invoicing-app
  python scripts/status.py path/to/product --next
  python scripts/status.py path/to/product --check
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

STATUSES = ("verified", "done", "building", "planned")
STATUS_SET = set(STATUSES)
SKIP_PREFIX = "_"


# ---------------------------------------------------------------------------
# YAML subset
# ---------------------------------------------------------------------------

class YAMLError(ValueError):
    pass


def _parse_scalar(raw: str):
    raw = raw.strip()
    if raw == "" or raw in ("null", "~", "Null", "NULL"):
        return None
    if raw in ("true", "True", "TRUE", "yes", "Yes", "YES"):
        return True
    if raw in ("false", "False", "FALSE", "no", "No", "NO"):
        return False
    if re.fullmatch(r"-?\d+", raw):
        return int(raw)
    if re.fullmatch(r"-?\d+\.\d+", raw):
        return float(raw)
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in "\"'":
        quote = raw[0]
        inner = raw[1:-1]
        if quote == '"':
            inner = (
                inner.replace(r"\\", "\\")
                .replace(r"\"", '"')
                .replace(r"\n", "\n")
                .replace(r"\t", "\t")
            )
        return inner
    if " #" in raw:
        raw = raw.split(" #", 1)[0].rstrip()
        return _parse_scalar(raw)
    return raw


def _split_flow(body: str) -> list[str]:
    parts = []
    buf = []
    depth = 0
    quote = None
    for ch in body:
        if quote:
            buf.append(ch)
            if ch == quote:
                quote = None
            continue
        if ch in ("'", '"'):
            quote = ch
            buf.append(ch)
            continue
        if ch in "[{":
            depth += 1
            buf.append(ch)
            continue
        if ch in "]}":
            depth -= 1
            buf.append(ch)
            continue
        if ch == "," and depth == 0:
            parts.append("".join(buf).strip())
            buf = []
            continue
        buf.append(ch)
    tail = "".join(buf).strip()
    if tail:
        parts.append(tail)
    return parts


def _parse_flow(raw: str):
    raw = raw.strip()
    if raw.startswith("[") and raw.endswith("]"):
        body = raw[1:-1].strip()
        if not body:
            return []
        return [_parse_flow(p) if p[:1] in "[{" else _parse_scalar(p) for p in _split_flow(body)]
    if raw.startswith("{") and raw.endswith("}"):
        body = raw[1:-1].strip()
        if not body:
            return {}
        out = {}
        for part in _split_flow(body):
            if ":" not in part:
                raise YAMLError(f"Invalid flow mapping entry: {part!r}")
            k, v = part.split(":", 1)
            out[k.strip()] = _parse_flow(v.strip()) if v.strip()[:1] in "[{" else _parse_scalar(v)
        return out
    return _parse_scalar(raw)


def _indent(line: str) -> int:
    return len(line) - len(line.lstrip(" "))


def _strip_comment_line(line: str) -> str | None:
    stripped = line.strip()
    if not stripped or stripped.startswith("#"):
        return None
    return line.rstrip("\n")


def parse_yaml(text: str):
    """Parse a limited YAML document into Python lists/dicts/scalars."""
    raw_lines = text.splitlines()
    lines = []
    for line in raw_lines:
        if line.strip() == "" or line.lstrip().startswith("#"):
            continue
        # Preserve indent; drop trailing comments only when not in a quote.
        lines.append(line.rstrip())
    if not lines:
        return None

    def parse_block(index: int, min_indent: int):
        if index >= len(lines):
            return None, index
        indent = _indent(lines[index])
        if indent < min_indent:
            return None, index
        if lines[index].lstrip().startswith("- "):
            return parse_seq(index, indent)
        return parse_map(index, indent)

    def parse_map(index: int, indent: int):
        result = {}
        while index < len(lines):
            line = lines[index]
            i = _indent(line)
            if i < indent:
                break
            if i > indent:
                raise YAMLError(f"Unexpected indent: {line}")
            content = line[i:]
            if content.startswith("- "):
                break
            if ":" not in content:
                raise YAMLError(f"Expected key: value, got: {line}")
            key, rest = content.split(":", 1)
            key = key.strip()
            rest = rest.strip()
            if rest.startswith("#"):
                rest = ""
            index += 1
            if rest in ("|", ">", "|-", ">-", "|+", ">+"):
                style = rest[0]
                value, index = parse_block_scalar(index, indent + 1, style)
            elif rest == "" or rest.startswith("#"):
                if index < len(lines) and _indent(lines[index]) > indent:
                    value, index = parse_block(index, indent + 1)
                else:
                    value = None
            else:
                value = _parse_flow(rest)
            result[key] = value
        return result, index

    def parse_seq(index: int, indent: int):
        result = []
        while index < len(lines):
            line = lines[index]
            i = _indent(line)
            if i < indent:
                break
            if i > indent:
                raise YAMLError(f"Unexpected indent: {line}")
            content = line[i:]
            if not content.startswith("- "):
                break
            rest = content[2:].strip()
            index += 1
            if rest in ("|", ">", "|-", ">-", "|+", ">+"):
                style = rest[0]
                value, index = parse_block_scalar(index, indent + 2, style)
            elif rest == "" or rest.startswith("#"):
                if index < len(lines) and _indent(lines[index]) > indent:
                    value, index = parse_block(index, indent + 1)
                else:
                    value = None
            elif rest[:1] in "'\"":
                value = _parse_flow(rest)
            elif ":" in rest and not rest.startswith("[") and not rest.startswith("{"):
                # Inline mapping as first key of a sequence item, then
                # following more-indented keys belong to the same map.
                key, after = rest.split(":", 1)
                after = after.strip()
                item = {}
                if after in ("|", ">", "|-", ">-", "|+", ">+"):
                    item[key.strip()], index = parse_block_scalar(index, indent + 2, after[0])
                elif after == "" or after.startswith("#"):
                    if index < len(lines) and _indent(lines[index]) > indent:
                        item[key.strip()], index = parse_block(index, indent + 1)
                    else:
                        item[key.strip()] = None
                else:
                    item[key.strip()] = _parse_flow(after)
                if index < len(lines) and _indent(lines[index]) > indent:
                    nested, index = parse_map(index, _indent(lines[index]))
                    if not isinstance(nested, dict):
                        raise YAMLError("Expected mapping under sequence item")
                    item.update(nested)
                value = item
            else:
                value = _parse_flow(rest)
            result.append(value)
        return result, index

    def parse_block_scalar(index: int, min_indent: int, style: str):
        collected = []
        block_indent = None
        while index < len(lines):
            line = lines[index]
            if line.strip() == "":
                collected.append("")
                index += 1
                continue
            i = _indent(line)
            if i < min_indent:
                break
            if block_indent is None:
                block_indent = i
            collected.append(line[block_indent:])
            index += 1
        if style == "|":
            return "\n".join(collected).rstrip("\n"), index
        # Folded: newlines become spaces; empty lines become newlines.
        parts = []
        paragraph = []
        for row in collected:
            if row.strip() == "":
                if paragraph:
                    parts.append(" ".join(paragraph))
                    paragraph = []
                parts.append("")
            else:
                paragraph.append(row.strip())
        if paragraph:
            parts.append(" ".join(paragraph))
        text = "\n\n".join(p for p in parts if p != "") if any(p == "" for p in parts) else " ".join(parts)
        # Simpler fold: join non-empty lines with space.
        text = " ".join(row.strip() for row in collected if row.strip())
        return text, index

    value, index = parse_block(0, 0)
    return value


def parse_frontmatter(text: str) -> dict:
    """Extract and parse a leading YAML frontmatter block from Markdown."""
    if not text.startswith("---"):
        return {}
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}
    end = None
    for i, line in enumerate(lines[1:], start=1):
        if line.strip() == "---":
            end = i
            break
    if end is None:
        raise YAMLError("Unclosed YAML frontmatter")
    body = "\n".join(lines[1:end])
    data = parse_yaml(body)
    return data if isinstance(data, dict) else {}


# ---------------------------------------------------------------------------
# Product model
# ---------------------------------------------------------------------------

def resolve_product_dir(path: Path) -> Path:
    path = path.resolve()
    if (path / "functional" / "use-cases").is_dir() or (path / "milestones.md").is_file():
        return path
    inner = path / "product"
    if inner.is_dir():
        return inner
    raise SystemExit(f"Could not find a product/ directory at {path}")


def load_use_cases(product_dir: Path) -> list[dict]:
    folder = product_dir / "functional" / "use-cases"
    cases = []
    if not folder.is_dir():
        return cases
    for file in sorted(folder.glob("*.yaml")) + sorted(folder.glob("*.yml")):
        if file.name.startswith(SKIP_PREFIX):
            continue
        try:
            data = parse_yaml(file.read_text(encoding="utf-8"))
        except YAMLError as exc:
            raise SystemExit(f"Failed to parse {file}: {exc}") from exc
        if not isinstance(data, dict):
            raise SystemExit(f"{file} did not contain a mapping")
        data["_file"] = file.name
        data["_path"] = file
        cases.append(data)
    return cases


def load_milestones(product_dir: Path) -> dict:
    path = product_dir / "milestones.md"
    if not path.is_file():
        # Also accept milestones.yaml
        alt = product_dir / "milestones.yaml"
        if alt.is_file():
            data = parse_yaml(alt.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        return {}
    text = path.read_text(encoding="utf-8")
    try:
        return parse_frontmatter(text)
    except YAMLError as exc:
        raise SystemExit(f"Failed to parse frontmatter in {path}: {exc}") from exc


def spec_exists(product_dir: Path, uc_id: str) -> bool:
    specs = product_dir / "functional" / "specs"
    if not specs.is_dir():
        return False
    for name in (f"{uc_id}.md", f"{uc_id}.yaml", f"{uc_id}.yml"):
        if (specs / name).is_file():
            return True
    # Allow slug suffixes: UC-01-add-a-client.md
    for file in specs.iterdir():
        if file.name.startswith(SKIP_PREFIX):
            continue
        if file.stem == uc_id or file.stem.startswith(uc_id + "-"):
            return True
    return False


def normalize_id_list(value) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        return [value]
    if isinstance(value, list):
        out = []
        for item in value:
            if isinstance(item, str):
                out.append(item)
            elif isinstance(item, dict) and "id" in item:
                out.append(str(item["id"]))
            else:
                out.append(str(item))
        return out
    return [str(value)]


def uc_sort_key(uc_id: str) -> tuple:
    match = re.match(r"UC-(\d+)", uc_id or "")
    return (int(match.group(1)) if match else 10**9, uc_id or "")


def title_of(by_id: dict, uc_id: str) -> str:
    uc = by_id.get(uc_id) or {}
    return uc.get("title") or ""


def format_uc_list(ids: list[str], by_id: dict, with_titles: bool = True) -> str:
    parts = []
    for uc_id in ids:
        title = title_of(by_id, uc_id)
        if with_titles and title:
            parts.append(f"{uc_id} {title}")
        else:
            parts.append(uc_id)
    return ", ".join(parts)


def current_milestone(milestones: list[dict], by_id: dict) -> dict | None:
    """First milestone that is not exit-test ready, including an empty one still being filled."""
    for ms in milestones:
        ids = normalize_id_list(ms.get("use_cases"))
        if not ids:
            return ms
        if not all((by_id.get(i) or {}).get("status") == "verified" for i in ids):
            return ms
    return None


def next_unverified(ms: dict | None, by_id: dict) -> dict | None:
    if not ms:
        return None
    ids = normalize_id_list(ms.get("use_cases"))
    # Prefer work that is closest to verified: done, then building, then planned.
    priority = {"done": 0, "building": 1, "planned": 2}
    candidates = []
    for uc_id in ids:
        uc = by_id.get(uc_id)
        if not uc:
            continue
        status = uc.get("status")
        if status == "verified":
            continue
        candidates.append((priority.get(status, 9), uc_sort_key(uc_id), uc))
    if not candidates:
        return None
    candidates.sort()
    return candidates[0][2]



SKIP_HEADINGS = {
    "data",
    "data (memory and state)",
    "interface",
    "interface (tools and channels)",
    "workflow",
    "workflow (triggers, routines, allowed steps)",
    "policy",
    "entities",
    "screens",
    "endpoints",
    "integrations",
    "channels",
    "tools",
    "workflows",
    "success metrics",
    "guardrails",
    "autonomy vs approval",
}

TRACE_KEYS = ("screens", "tools", "channels", "entities", "workflows", "policies")
DIAGRAM_KEYS = ("architecture", "infrastructure", "product_map")


def _slugify(title: str) -> str:
    text = title.strip().lower()
    text = re.sub(r"^example:\s*", "", text)
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text


def extract_technical_catalog(product_dir: Path) -> set[str]:
    """Names and ids declared in product/technical/*.md."""
    names: set[str] = set()
    technical = product_dir / "technical"
    if not technical.is_dir():
        return names
    id_re = re.compile(r"\*\*Id:\*\*\s*`?([A-Za-z0-9_.:-]+)`?")
    heading_re = re.compile(r"^(#{2,3})\s+(.+?)\s*$")
    for path in sorted(technical.glob("*.md")):
        for line in path.read_text(encoding="utf-8").splitlines():
            for match in id_re.finditer(line):
                ident = match.group(1).strip()
                names.add(ident)
                names.add(ident.lower())
            match = heading_re.match(line)
            if not match:
                continue
            title = re.sub(r"^Example:\s*", "", match.group(2).strip())
            # Drop markdown emphasis, but keep underscores (tool ids use them).
            title_plain = re.sub(r"[*`]", "", title).strip()
            key = title_plain.lower()
            if key in SKIP_HEADINGS or key.startswith("open question"):
                continue
            names.add(title_plain)
            names.add(title_plain.lower())
            slug = _slugify(title_plain)
            if slug:
                names.add(slug)
    return names


def _trace_lists(uc: dict) -> dict[str, list[str]]:
    block = uc.get("traceability")
    if not isinstance(block, dict):
        return {k: [] for k in TRACE_KEYS}
    return {k: normalize_id_list(block.get(k)) for k in TRACE_KEYS}


def manifest_warnings(product_dir: Path, started: bool) -> list[str]:
    """product.yaml may point at files the repo already has; each must be there."""
    path = product_dir / "product.yaml"
    if not path.is_file():
        return []
    try:
        data = parse_yaml(path.read_text(encoding="utf-8"))
    except YAMLError as exc:
        return [f"product.yaml: {exc}"]
    if not isinstance(data, dict):
        return ["product.yaml: did not contain a mapping"]
    warnings = [f"product.yaml: missing {key}" for key in ("name", "about") if started and not data.get(key)]
    for key in ("direction", "decisions"):
        value = data.get(key)
        if value and not (product_dir.parent / str(value)).exists():
            warnings.append(f"product.yaml: {key} points at {value}, which does not exist")
    return warnings


def collect_warnings(product_dir: Path, cases: list[dict], milestones: list[dict], backlog_ids: list[str]) -> list[str]:
    warnings = manifest_warnings(product_dir, bool(cases))
    by_id = {}
    for uc in cases:
        uc_id = uc.get("id")
        if not uc_id:
            warnings.append(f"{uc.get('_file')}: missing id")
            continue
        if uc_id in by_id:
            warnings.append(f"{uc_id} is defined in both {by_id[uc_id].get('_file')} and {uc.get('_file')}")
        by_id[uc_id] = uc
        status = uc.get("status")
        if status not in STATUS_SET:
            warnings.append(f"{uc_id}: status {status!r} is not one of {', '.join(STATUSES)}")
        if not spec_exists(product_dir, uc_id):
            warnings.append(f"{uc_id}: no matching spec in functional/specs/")
        filename = uc.get("_file") or ""
        if filename and not filename.startswith(uc_id):
            warnings.append(f"{uc_id}: filename {filename} does not start with the id")
        traces = _trace_lists(uc)
        if "traceability" not in uc or not any(traces[k] for k in TRACE_KEYS):
            warnings.append(
                f"{uc_id}: missing traceability (need at least one of "
                "screens, tools, channels, entities, workflows, policies)"
            )

    catalog = extract_technical_catalog(product_dir)
    if catalog:
        for uc in cases:
            uc_id = uc.get("id")
            if not uc_id:
                continue
            traces = _trace_lists(uc)
            policy_file = product_dir / "technical" / "policy.md"
            for key, refs in traces.items():
                for ref in refs:
                    if key == "policies":
                        if not policy_file.is_file():
                            warnings.append(
                                f"{uc_id}: traceability.policies names {ref!r}, "
                                "but technical/policy.md is missing"
                            )
                            continue
                        # If policy.md declares **Id:** values, require a match.
                        # Otherwise policy slugs are documentation-only and not checked.
                        policy_ids = {
                            n for n in catalog
                            if n  # catalog already includes ids from policy.md
                        }
                        declared = bool(re.search(
                            r"\*\*Id:\*\*",
                            policy_file.read_text(encoding="utf-8"),
                        ))
                        if declared and ref not in catalog and ref.lower() not in catalog and _slugify(ref) not in catalog:
                            warnings.append(
                                f"{uc_id}: broken reference: policies -> {ref!r} "
                                "(not found in technical/policy.md)"
                            )
                        continue
                    if ref not in catalog and ref.lower() not in catalog and _slugify(ref) not in catalog:
                        warnings.append(
                            f"{uc_id}: broken reference: {key} -> {ref!r} "
                            "(not found in technical/ files)"
                        )

    assigned = {}
    for ms in milestones:
        ms_id = ms.get("id") or "?"
        for uc_id in normalize_id_list(ms.get("use_cases")):
            if uc_id in assigned:
                warnings.append(f"{uc_id} is listed in both {assigned[uc_id]} and {ms_id}")
            assigned[uc_id] = ms_id
            if uc_id not in by_id:
                warnings.append(f"{ms_id} lists {uc_id}, but there is no use-case file for it")

    if (product_dir / "diagrams").is_dir():
        for ms in milestones:
            updates = ms.get("diagram_updates")
            if not isinstance(updates, dict):
                updates = {}
            missing = [k for k in DIAGRAM_KEYS if not updates.get(k)]
            if missing:
                warnings.append(
                    f"{ms.get('id') or '?'}: diagram_updates does not cover {', '.join(missing)} "
                    '(say what changes, or "no change")'
                )

    backlog_set = set(backlog_ids)
    for uc_id, uc in by_id.items():
        declared = uc.get("milestone")
        actual = assigned.get(uc_id)
        if declared and actual and declared != actual:
            warnings.append(f"{uc_id}: milestone field is {declared}, but milestones.md assigns it to {actual}")
        if declared and declared not in {ms.get("id") for ms in milestones} and declared not in (None, "backlog"):
            if not actual:
                warnings.append(f"{uc_id}: milestone field {declared} does not match any milestone id")
        if uc_id not in assigned and uc_id not in backlog_set:
            warnings.append(f"{uc_id}: not listed in any milestone or the backlog")

    for uc_id in backlog_ids:
        if uc_id in assigned:
            warnings.append(f"{uc_id} is on the backlog and also in {assigned[uc_id]}")
        if uc_id not in by_id:
            warnings.append(f"Backlog lists {uc_id}, but there is no use-case file for it")

    return warnings


def pct(n: int, d: int) -> str:
    if d == 0:
        return "n/a"
    return f"{int(round(100 * n / d))}%"


def bar(n: int, d: int, width: int = 10) -> str:
    if d <= 0:
        filled = 0
    else:
        filled = int(round(width * n / d))
        filled = min(width, max(0, filled))
    return "█" * filled + "░" * (width - filled)


def _relpath(product_dir: Path) -> Path:
    try:
        cwd = Path.cwd()
        try:
            return product_dir.resolve().relative_to(cwd.resolve())
        except ValueError:
            return product_dir
    except OSError:
        return product_dir


def print_check(product_dir: Path) -> int:
    cases = load_use_cases(product_dir)
    meta = load_milestones(product_dir)
    milestones = meta.get("milestones") or []
    if not isinstance(milestones, list):
        raise SystemExit("milestones.md frontmatter must have a 'milestones' list")
    backlog = meta.get("backlog") or {}
    if isinstance(backlog, list):
        backlog_ids = normalize_id_list(backlog)
    elif isinstance(backlog, dict):
        backlog_ids = normalize_id_list(backlog.get("use_cases"))
    else:
        backlog_ids = []
    warnings = collect_warnings(product_dir, cases, milestones, backlog_ids)
    rel = _relpath(product_dir)
    print(f"Product check  {rel}")
    if warnings:
        print(f"FAIL  {len(warnings)} warning{'s' if len(warnings) != 1 else ''}")
        for w in warnings:
            print(f"  ! {w}")
        return 1
    print("OK  (0 warnings)")
    if not cases:
        print(
            "No use cases defined yet. Add files under functional/use-cases/ "
            "and list their IDs in milestones.md."
        )
    return 0


def print_status(product_dir: Path, next_only: bool = False) -> int:
    cases = load_use_cases(product_dir)
    meta = load_milestones(product_dir)
    milestones = meta.get("milestones") or []
    if not isinstance(milestones, list):
        raise SystemExit("milestones.md frontmatter must have a 'milestones' list")
    backlog = meta.get("backlog") or {}
    if isinstance(backlog, list):
        backlog_ids = normalize_id_list(backlog)
        backlog_ideas = []
    elif isinstance(backlog, dict):
        backlog_ids = normalize_id_list(backlog.get("use_cases"))
        ideas = backlog.get("ideas") or []
        backlog_ideas = ideas if isinstance(ideas, list) else [ideas]
    else:
        backlog_ids, backlog_ideas = [], []

    by_id = {uc["id"]: uc for uc in cases if uc.get("id")}
    current = current_milestone(milestones, by_id)
    nxt = next_unverified(current, by_id)

    if next_only:
        if not nxt:
            ids = normalize_id_list((current or {}).get("use_cases"))
            if current and ids and all(
                (by_id.get(i) or {}).get("status") == "verified" for i in ids
            ):
                print("All use cases in the current milestone are verified.")
            elif current and not ids:
                print(f"Add a use case to {current.get('id')} and list it in milestones.md.")
            else:
                print("No unverified use case found.")
            return 0
        status = nxt.get("status")
        hint = {
            "done": "done — needs verification",
            "building": "building",
            "planned": "planned",
        }.get(status, status)
        print(f"{nxt.get('id')}  {nxt.get('title') or ''}  [{hint}]".rstrip())
        return 0

    warnings = collect_warnings(product_dir, cases, milestones, backlog_ids)

    try:
        rel = product_dir
        cwd = Path.cwd()
        try:
            rel = product_dir.resolve().relative_to(cwd.resolve())
        except ValueError:
            rel = product_dir
    except OSError:
        rel = product_dir

    width = 72
    print("=" * width)
    print(f" Product status  {rel}")
    print("=" * width)
    print()

    if nxt and current:
        status = nxt.get("status")
        hint = {
            "done": "done — needs verification",
            "building": "building",
            "planned": "planned",
        }.get(status, status or "?")
        print(f" Next up ({current.get('id')}):  {nxt.get('id')}  {nxt.get('title') or ''}  [{hint}]")
        statement = (nxt.get("statement") or "").strip()
        if statement:
            print(f"   {statement}")
        print()
    elif current:
        ids = normalize_id_list(current.get("use_cases"))
        missing = [i for i in ids if i not in by_id]
        if not ids:
            print(f" Next up:  add a use case to {current.get('id')} and list it in milestones.md")
        elif missing:
            print(f" Next up:  {current.get('id')} lists {', '.join(missing)}, but there is no use-case file")
        else:
            print(f" Next up:  all use cases in {current.get('id')} are verified")
        print()
    elif milestones:
        print(" Next up:  all milestones are exit-test ready")
        print()
    else:
        print(" Next up:  no milestones defined")
        print()

    counts_all = {s: 0 for s in STATUSES}
    for uc in cases:
        if uc.get("status") in counts_all:
            counts_all[uc["status"]] += 1

    for ms in milestones:
        ms_id = ms.get("id") or "?"
        name = ms.get("name") or ""
        ids = normalize_id_list(ms.get("use_cases"))
        ids_sorted_groups = {s: [] for s in STATUSES}
        missing = []
        for uc_id in ids:  # preserve milestone order
            uc = by_id.get(uc_id)
            if not uc:
                missing.append(uc_id)
                continue
            status = uc.get("status") if uc.get("status") in STATUS_SET else None
            if status:
                ids_sorted_groups[status].append(uc_id)
            else:
                missing.append(uc_id)
        total = len(ids)
        verified_n = len(ids_sorted_groups["verified"])
        ready = total > 0 and verified_n == total and not missing
        marker = "current" if current and ms.get("id") == current.get("id") else ""
        header = f" {ms_id}  {name}".rstrip()
        if marker:
            header += "  ← current"
        print(header)
        print(f"     {bar(verified_n, total)}  {verified_n}/{total} verified ({pct(verified_n, total)})   exit test: {'READY' if ready else 'not ready'}")
        for status in STATUSES:
            group = ids_sorted_groups[status]
            if not group:
                continue
            print(f"     {status:<9} {len(group):>2}  {format_uc_list(group, by_id)}")
        if missing:
            print(f"     missing   {len(missing):>2}  {', '.join(missing)}")
        exit_test = (ms.get("exit_test") or "").strip()
        if exit_test:
            print(f"     Exit test: {exit_test}")
        print()

    print(" Backlog")
    if backlog_ids:
        groups = {s: [] for s in STATUSES}
        unknown = []
        for uc_id in sorted(backlog_ids, key=uc_sort_key):
            uc = by_id.get(uc_id)
            if not uc or uc.get("status") not in STATUS_SET:
                unknown.append(uc_id)
            else:
                groups[uc["status"]].append(uc_id)
        for status in STATUSES:
            group = groups[status]
            if group:
                print(f"     {status:<9} {len(group):>2}  {format_uc_list(group, by_id)}")
        if unknown:
            print(f"     unlisted  {len(unknown):>2}  {', '.join(unknown)}")
    else:
        listed = [uc for uc in cases if uc.get("id") not in {
            i for ms in milestones for i in normalize_id_list(ms.get("use_cases"))
        }]
        if listed:
            print("     (use cases not in a milestone, and none listed under backlog.use_cases)")
            for uc in sorted(listed, key=lambda u: uc_sort_key(u.get("id") or "")):
                print(f"     {uc.get('status') or '?':<9}     {uc.get('id')} {uc.get('title') or ''}")
        else:
            print("     (empty)")
    if backlog_ideas:
        print("     ideas:")
        for idea in backlog_ideas:
            print(f"       - {idea}")
    print()

    print("-" * width)
    bits = [f" {len(cases)} use cases"]
    bits.extend(f"{s} {counts_all[s]}" for s in STATUSES)
    print("   ".join(bits) if False else "    " + "   ".join(bits))
    if warnings:
        print(f"    {len(warnings)} warning{'s' if len(warnings) != 1 else ''}")
        print()
        for w in warnings:
            print(f"    ! {w}")
    else:
        print("    0 warnings")
    print("=" * width)
    return 1 if warnings else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Show use-case status by milestone for a product model."
    )
    parser.add_argument(
        "path",
        nargs="?",
        default=".",
        help="Path to a product/ directory, or to a project folder that contains one. Default: current directory.",
    )
    flags = parser.add_mutually_exclusive_group()
    flags.add_argument(
        "--next",
        action="store_true",
        dest="next_only",
        help="Print only the next unverified use case in the current milestone.",
    )
    flags.add_argument(
        "--check",
        action="store_true",
        dest="check_only",
        help="Validate the model and exit non-zero if there are warnings "
        "(missing specs or traceability, broken technical references, "
        "unknown use cases in a milestone). Suitable for CI.",
    )
    args = parser.parse_args(argv)
    start = Path(args.path)
    # From the template root, `python scripts/status.py` should look at ./product
    if args.path == "." and not (
        (start / "functional" / "use-cases").is_dir() or (start / "product").is_dir()
    ):
        # scripts/ may have been invoked from the template root or from scripts/
        candidates = [
            Path("product"),
            Path("templates/product"),
            Path(__file__).resolve().parent.parent / "product",
            Path(__file__).resolve().parent.parent / "templates" / "product",
        ]
        for cand in candidates:
            if cand.is_dir():
                start = cand
                break
    product_dir = resolve_product_dir(start)
    if args.check_only:
        return print_check(product_dir)
    return print_status(product_dir, next_only=args.next_only)


if __name__ == "__main__":
    sys.exit(main())
