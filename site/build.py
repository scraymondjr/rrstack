#!/usr/bin/env python3
"""Build the rrstack site into _site/.

    python site/build.py

Skills, groups, links and brain claims are read from the repo on every build.
Fails when hand-written content names a skill that is gone, when the README
groups change, or when the deployment rules the page repeats have changed.
"""

import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent
ROOT = SITE.parent
OUT = ROOT / "_site"
GROUPS = ["Decide what to build", "Build with agents", "Review and verify", "Communicate"]
# "Pick a path" in DEPLOYMENT-PATHS.md, which RULES in factory.js repeats.
# When this fails, update factory.js to match, then paste the new value here.
PICK_A_PATH = "9a1842bacc82bdbb65febe2ec72c835834998a6df5fb5fd43f3fb54cd43ef025"


def plain(text: str) -> str:
    text = re.sub(r"\s*\[(Details|Turn on the hook)\]\([^)]*\)\.?", "", text)
    text = re.sub(r"\s*Needs \[one line[^\]]*\]\([^)]*\)\.?", "", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    return re.sub(r"[`*]", "", text)


def example_product(errors: list[str]) -> dict:
    """The invoicing example, for the "How a product breaks down" page."""
    skill = ROOT / "core/skills/product-model"
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("status", skill / "scripts/status.py")
    status = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(status)
    product = skill / "examples/invoicing-app/product"
    meta = status.load_milestones(product)
    cases = {}
    for uc in status.load_use_cases(product):
        spec_file = product / f"functional/specs/{uc['id']}.md"
        rules = re.findall(r"^## AC-\d+: (.+)$", spec_file.read_text() if spec_file.is_file() else "", re.M)
        why = next(([k, uc[k]] for k in ("solves", "delights") if uc.get(k)), None)
        if not (why and rules):
            errors.append(f"invoicing example: {uc['id']} needs solves or delights, and a spec with criteria")
        cases[uc["id"]] = [uc["title"], uc["statement"], rules, why]
    demos = {}
    for flow in re.split(r"^## F-\d+: ", (product / "functional/flows.md").read_text(), flags=re.M)[1:]:
        if "\nDemo: yes\n" in flow:
            steps = [re.sub(r" \([^)]*UC-[^)]*\)", "", s) for s in re.findall(r"^\d+\. (.+)$", flow, re.M)]
            milestone = re.search(r"^Milestone: (\S+)$", flow, re.M)
            demos.setdefault(milestone and milestone[1], [flow.split("\n", 1)[0], steps])
    milestones = meta["milestones"]
    errors += [f"invoicing example: {m['id']} has no flow marked Demo: yes" for m in milestones if m["id"] not in demos]
    project = (meta.get("projects") or [{}])[0]
    if project.get("milestones") != [m["id"] for m in milestones]:
        errors.append("invoicing example: the page draws one project around every milestone. Change pages.js to draw it differently")
    return {
        "cases": cases,
        "milestones": [[m["id"], m["name"], m["use_cases"], *demos.get(m["id"], [])] for m in milestones],
        "project": project.get("name"),
    }


def main() -> None:
    errors = []
    readme = (ROOT / "README.md").read_text()
    names = sorted(p.parent.name for p in (ROOT / "core/skills").glob("*/SKILL.md"))

    skills_part = readme.split("\n## Skills\n", 1)[1].split("\n### Credits", 1)[0]
    what, groups = {}, {}
    for part in skills_part.split("\n### ")[1:]:
        heading = part.split("\n", 1)[0].strip()
        rows = re.findall(r"^\| \[([a-z0-9-]+)\]\(core/skills/[^)]*\) \| (.*?) \|$", part, re.M)
        what.update(rows)
        groups[heading] = [name for name, _ in rows]
    if list(groups) != GROUPS:
        errors.append(f"README skill groups are {list(groups)}, but map.js draws {GROUPS}")
    errors += [f"{n} is in core/skills but in no README table" for n in names if n not in what and n != "rrstack"]
    what["rrstack"] = "Works in this repo: install, sync, package, and add skills."

    brain = []
    for title, path, claim in re.findall(r"^\| \[([^\]]+)\]\((brain/[^)]+)\) \| (.*?) \|$", readme, re.M):
        draft = claim.startswith("*Draft.*")
        brain.append([title, plain(claim.removeprefix("*Draft.* ")), path, draft])

    skills = {}
    for name in names:
        text = (ROOT / f"core/skills/{name}/SKILL.md").read_text()
        body = re.sub(r"```.*?```", "", text.split("\n---", 1)[1], flags=re.S)
        linked = set(re.findall(r"\]\((?:\.\./)+([a-z0-9-]+)/", body))
        skills[name] = {
            "w": plain(what.get(name, "")),
            "h": [plain(h) for h in re.findall(r"^## (.+)$", body, re.M)][:9],
            "l": sorted(n for n in linked if n in names and n != name),
            "b": [i for i, b in enumerate(brain) if b[2] in text or f"skills/{name}/" in (ROOT / b[2]).read_text()],
            "f": sum(1 for p in (ROOT / f"core/skills/{name}").rglob("*") if p.is_file() and "__pycache__" not in p.parts),
        }

    content = json.loads((SITE / "content.json").read_text())
    used = [r[0] for r in content["ride"]] + [s for p in content["people"] for s in p[4]]
    used += re.findall(r"^'([a-z0-9-]+)':\{t:'Try it", (SITE / "map.js").read_text(), re.M)
    errors += [f"site content names the skill {n}, which does not exist" for n in sorted(set(used)) if n not in skills]

    paths = (ROOT / "tooling/app-factory/docs/DEPLOYMENT-PATHS.md").read_text()
    found = hashlib.sha256(paths.split("## Pick a path", 1)[1].split("\n## ", 1)[0].encode()).hexdigest()
    if found != PICK_A_PATH:
        errors.append(f"'Pick a path' in DEPLOYMENT-PATHS.md changed. Update RULES in site/factory.js, then set PICK_A_PATH to {found}")

    example = example_product(errors)
    if errors:
        sys.exit("\n".join(errors))

    sha = os.environ.get("SITE_SHA") or subprocess.run(
        ["git", "-C", str(ROOT), "rev-parse", "HEAD"], capture_output=True, text=True, check=True
    ).stdout.strip()
    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir()
    for name in ("index.html", "site.css", "map.js", "factory.js", "pages.js"):
        shutil.copy(SITE / name, OUT / name)
    data = {"sha": sha, "skills": skills, "groups": list(groups.values()), "brain": brain, "example": example, **content}
    (OUT / "data.js").write_text("const DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"built _site/: {len(skills)} skills, {len(brain)} ideas")


if __name__ == "__main__":
    main()
