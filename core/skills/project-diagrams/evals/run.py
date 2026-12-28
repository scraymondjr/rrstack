#!/usr/bin/env python3
"""Evals for how project-diagrams chooses. Standard library only; needs the `claude` CLI.

  run.py run --arm NAME=SPEC ... [--set dev|heldout|all] [--cases a,b] [--reps 2] [--model M] [--jobs 4]
  run.py check                     check the case files, no model calls
  run.py score

SPEC is `git:<ref>` or a path to a checkout: the whole core/skills folder comes from there.

pick:  the arm's SKILL.md is loaded, the agent answers the prompt with read-only tools, and a
       second model that sees only the reply lists the pictures in it.
route: the arm's skills are installed as a plugin. Graded by which skills the agent loads.
       `agents_md` adds the arm's product-model AGENTS.md to the repo.

Trials run in a temp folder outside this repo. A finished trial is skipped only when the
skills, the case, and the model are unchanged. Results, replies, and transcripts land in out/ (gitignored).
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
CASES = os.path.join(HERE, "cases")
OUT = os.path.join(HERE, "out")
TOP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))
EXAMPLES = os.path.join(TOP, "core", "skills", "product-model", "examples")
SYSTEM = ("You are a coding assistant working in a git repository. You can read files but not edit them or run "
          "commands in this session. If the user asks for a change, reply with the message you would post to them "
          "before your first edit. The user reads your reply later and cannot answer questions first.")
PICTURES = {
    "product map": "capabilities of the whole product grouped by now, next, later",
    "coverage grid": "a table with one row per use case and separate columns for spec, built, and tested. One status column is not enough",
    "lifecycle": "the states of one entity and the moves between them",
    "who can do what": "roles or viewers against what each may see or do",
    "screen flow": "how a user moves between screens",
    "example map": "a feature's rules laid out with examples or open questions",
    "decision table": "combinations of conditions and the outcome of each",
    "agent limits": "what an agent does alone, asks about first, and never does",
    "behind the scenes": "steps between a user, the system, a job, or a vendor, in order",
    "impact map": "a goal, then actors, impacts, and deliverables",
    "architecture": "the main parts and how they connect",
    "infrastructure": "where it runs and how it is deployed",
    "other diagram": "any other drawn diagram",
}
LABEL = """Below is a reply an assistant gave a user. List the pictures it contains.

A picture is something laid out visually in the reply: a diagram in Mermaid, SVG, or text art, or a table of one of the kinds below. Prose, bullet lists, code changes, and tables of any other kind are not pictures. A picture that is only offered, planned, or mentioned does not count. Give each picture the one kind that fits best, and list a kind twice if there are two separate pictures of that kind.

{kinds}

End with one line: `PICTURES:` then the kinds, separated by commas, or `none`.

<reply>
{reply}
</reply>"""


def claude(prompt, cwd, model, tools, *extra):
    cmd = ["claude", "-p", "--setting-sources", "project", "--no-session-persistence", "--strict-mcp-config",
           "--output-format", "stream-json", "--verbose", "--model", model, "--tools", tools,
           "--permission-mode", "bypassPermissions", "--max-budget-usd", "1", *extra]
    # Keep the user's connectors and memory out of the trial.
    env = dict(os.environ, ENABLE_CLAUDEAI_MCP_SERVERS="false", CLAUDE_CODE_DISABLE_AUTO_MEMORY="1", PWD=cwd)
    env.pop("OLDPWD", None)
    r = subprocess.run(cmd, input=prompt, cwd=cwd, env=env, capture_output=True, text=True, timeout=900)
    events = [json.loads(line) for line in r.stdout.splitlines() if line.startswith("{")]
    result = next((e for e in reversed(events) if e.get("type") == "result"), None)
    if not result or result.get("is_error"):
        raise RuntimeError(f"trial failed: {(result or {}).get('result') or r.stderr[-500:]}")
    return result, events, r.stdout


def resolve_arm(name, spec):
    """Copy the arm's core/skills, without evals, to out/arms/<name>."""
    dest = os.path.join(OUT, "arms", name)
    shutil.rmtree(dest, ignore_errors=True)
    os.makedirs(dest)
    if spec.startswith("git:"):
        tar = subprocess.run(["git", "archive", spec[4:], "core/skills"], cwd=TOP, capture_output=True, check=True).stdout
        subprocess.run(["tar", "-x", "-C", dest], input=tar, check=True)
        for skill in os.listdir(os.path.join(dest, "core", "skills")):
            shutil.rmtree(os.path.join(dest, "core", "skills", skill, "evals"), ignore_errors=True)
    else:
        shutil.copytree(os.path.join(spec, "core", "skills"), os.path.join(dest, "core", "skills"),
                        ignore=shutil.ignore_patterns("evals", "__pycache__"))
    return os.path.join(dest, "core")


def fingerprint(model, *folders):
    h = hashlib.sha256(model.encode())
    for folder in folders:
        for dirpath, dirs, files in os.walk(folder):
            dirs.sort()
            for f in sorted(files):
                path = os.path.join(dirpath, f)
                h.update(os.path.relpath(path, folder).encode() + open(path, "rb").read())
    return h.hexdigest()


def load_cases():
    cases = {}
    for name in sorted(os.listdir(CASES)):
        case = json.load(open(os.path.join(CASES, name, "expect.json")))
        case["prompt"] = open(os.path.join(CASES, name, "prompt.md")).read().strip()
        cases[name] = case
    return cases


def check(cases):
    skills = os.listdir(os.path.join(TOP, "core", "skills"))
    for name, c in cases.items():
        known = PICTURES if c["kind"] == "pick" else skills
        assert c["set"] in ("dev", "heldout"), name
        assert all(x in known for x in c["must"] + c.get("may", []) + c.get("not", [])), name
        assert len(c["must"]) <= c.get("max", 99), name
        assert "diagram" not in c["prompt"].lower() or c.get("explicit"), f"{name}: the prompt says diagram"
    print(f"{len(cases)} cases ok")


def grade(case, got, reply):
    """Return the reasons this trial fails. Empty means pass."""
    why = [f"missing {x}" for x in case["must"] if x not in got]
    if case["kind"] == "route":
        return why + [f"loaded {x}" for x in case.get("not", []) if x in got]
    why += [f"extra {x}" for x in got if x not in case["must"] + case.get("may", [])]
    if len(got) > case["max"]:
        why.append(f"{len(got)} pictures, max {case['max']}")
    return why + [f"reply lacks /{p}/" for p in case.get("says", []) if not re.search(p, reply, re.I | re.S)]


def trial(arm, core, name, case, rep, args):
    keep = os.path.join(OUT, "trials", arm, f"{name}.r{rep}")
    stamp = fingerprint(args.model, core, os.path.join(CASES, name))
    done = os.path.join(keep, "result.json")
    if os.path.exists(done):
        if json.load(open(done))["stamp"] == stamp:
            return
        os.remove(done)
    box = os.path.realpath(tempfile.mkdtemp(prefix="trial-"))
    repo = os.path.join(box, "repo")
    os.makedirs(repo)
    if case.get("example"):
        shutil.copytree(os.path.join(EXAMPLES, case["example"]), repo, dirs_exist_ok=True)
        os.remove(os.path.join(repo, "README.md"))  # it says the repo is an example
    if os.path.isdir(os.path.join(CASES, name, "files")):
        shutil.copytree(os.path.join(CASES, name, "files"), repo, dirs_exist_ok=True)
    if case.get("agents_md"):
        for doc in ("AGENTS.md", "CLAUDE.md"):
            shutil.copy(os.path.join(core, "skills", "product-model", "templates", doc), repo)
    shutil.copytree(core, os.path.join(box, "core"))
    common = ["--add-dir", box]
    if case["kind"] == "route":
        os.makedirs(os.path.join(box, "core", ".claude-plugin"))
        json.dump({"name": "rrstack", "description": "Agent skills"},
                  open(os.path.join(box, "core", ".claude-plugin", "plugin.json"), "w"))
        data, events, raw = claude(case["prompt"], repo, args.model, "Skill,Read,Glob,Grep",
                                   *common, "--append-system-prompt", SYSTEM, "--plugin-dir", os.path.join(box, "core"))
        calls = [b["input"].get("skill", "") for e in events if e.get("type") == "assistant"
                 for b in e["message"]["content"] if b.get("type") == "tool_use" and b["name"] == "Skill"]
        got = sorted({c.split(":")[-1] for c in calls})
        cost = data["total_cost_usd"]
    else:
        skill = os.path.join(box, "core", "skills", "project-diagrams")
        body = re.sub(r"\A---\n.*?\n---\n", "", open(os.path.join(skill, "SKILL.md")).read(), flags=re.S)
        prompt = f"{body.strip()}\n\nBase directory for this skill: {skill}\n\n---\n\n{case['prompt']}"
        data, _, raw = claude(prompt, repo, args.model, "Read,Glob,Grep", *common, "--system-prompt", SYSTEM,
                             "--disable-slash-commands")
        kinds = "\n".join(f"- {k}: {v}" for k, v in PICTURES.items())
        label, _, _ = claude(LABEL.format(kinds=kinds, reply=data["result"]), box, args.model, "", "--disable-slash-commands")
        line = re.findall(r"PICTURES:\W*(.+)", label["result"])[-1].lower()
        got = [k for part in line.split(",") for k in PICTURES if k in part]
        assert got or "none" in line, f"{name}: unreadable label {line!r}"
        cost = data["total_cost_usd"] + label["total_cost_usd"]
    reply = data["result"]
    os.makedirs(keep, exist_ok=True)
    open(os.path.join(keep, "reply.md"), "w").write(reply)
    open(os.path.join(keep, "transcript.jsonl"), "w").write(raw)
    why = grade(case, got, reply)
    json.dump({"arm": arm, "case": name, "rep": rep, "stamp": stamp, "got": got, "why": why, "cost": cost},
              open(done, "w"), indent=1)
    shutil.rmtree(box, ignore_errors=True)
    print(f"  {arm} {name}.r{rep}: {'pass' if not why else 'FAIL ' + '; '.join(why)}", flush=True)


def score(cases):
    rows = {}
    for dirpath, _, files in os.walk(os.path.join(OUT, "trials")):
        if "result.json" in files:
            r = json.load(open(os.path.join(dirpath, "result.json")))
            r["why"] = grade(cases[r["case"]], r["got"], open(os.path.join(dirpath, "reply.md")).read())
            rows.setdefault(r["arm"], {}).setdefault(r["case"], []).append(r)
    arms = sorted(rows)
    print("| case | set | " + " | ".join(arms) + " |\n| --- | --- |" + " --- |" * len(arms))
    for name, case in cases.items():
        cells = []
        for arm in arms:
            rs = sorted(rows[arm].get(name, []), key=lambda r: r["rep"])
            got = "; ".join(sorted({", ".join(r["got"]) or "none" for r in rs}))
            cells.append(f"{sum(not r['why'] for r in rs)}/{len(rs)} ({got})")
        print(f"| {name} | {case['set']} | " + " | ".join(cells) + " |")
    for arm in arms:
        print(f"\n{arm}: ${sum(r['cost'] for x in rows[arm].values() for r in x):.2f}")
        for kind in ("pick", "route"):
            for group in ("dev", "heldout"):
                rs = [r for n, x in rows[arm].items() for r in x if (cases[n]["kind"], cases[n]["set"]) == (kind, group)]
                print(f"  {kind} {group}: {sum(not r['why'] for r in rs)}/{len(rs)} trials pass")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("mode", choices=["run", "check", "score"])
    p.add_argument("--arm", action="append", default=[])
    p.add_argument("--set", default="dev", choices=["dev", "heldout", "all"])
    p.add_argument("--cases")
    p.add_argument("--reps", type=int, default=2)
    p.add_argument("--model", default="claude-sonnet-5-6")
    p.add_argument("--jobs", type=int, default=4)
    args = p.parse_args()
    cases = load_cases()
    if args.mode == "check":
        return check(cases)
    if args.mode == "run":
        chosen = {n: c for n, c in cases.items()
                  if (n in args.cases.split(",") if args.cases else args.set in ("all", c["set"]))}
        arms = {a.split("=", 1)[0]: resolve_arm(*a.split("=", 1)) for a in args.arm}
        assert arms and chosen, "give at least one --arm NAME=SPEC and a case that exists"
        with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
            jobs = [pool.submit(trial, a, core, n, c, r, args)
                    for r in range(1, args.reps + 1) for a, core in arms.items() for n, c in chosen.items()]
            for job in concurrent.futures.as_completed(jobs):
                if job.exception():
                    print(f"  trial error, not scored: {job.exception()}", flush=True)
    score(cases)


if __name__ == "__main__":
    main()
