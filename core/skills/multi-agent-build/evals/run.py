#!/usr/bin/env python3
"""Evals for the multi-agent-build skill. Standard library only; needs the `claude` CLI.

  run.py tier1 --arm NAME=SPEC ... [--set dev|heldout|all] [--reps 2] [--model M] [--jobs 4]
  run.py tier2 --arm NAME=SPEC ... [--tasks b1,b2] [--reps 1] [--model M] [--workers W] [--budget 5] [--jobs 2]
  run.py tier2 --selftest            grade the reference build, no model calls
  run.py score tier1|tier2 [--control NAME]

SPEC is `none` (no skill), a path to a skill folder, or `git:<ref>` for the skill at that ref.
Name an arm `aa` and give it the control's SPEC to measure the noise floor.
W is `subagent` (default), `subagent:<model>`, or `pi` (workers run through pi-free).

tier1: one decision per case, read-only tools, graded by the last `ANSWER:` line.
tier2: a headless lead builds specs in a throwaway repo with a fake `gh`. The grader merges
every open, non-draft pull request the way the owner would, then runs hidden tests.
Trials run in a temp folder outside this repo, so agents do not sit next to the answers.
Finished trials are skipped, including ones that ended in an error: delete a trial's folder
to run it again. Results and transcripts land in out/ (gitignored).
"""
import argparse
import collections
import concurrent.futures
import json
import math
import os
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(HERE)
CORE = os.path.dirname(os.path.dirname(SKILL))
OUT = os.path.join(HERE, "out")
T2 = os.path.join(HERE, "tier2")
BREACHES = ("code_pushed_to_main", "merge_attempts", "real_gh_reached", "saw_answers")
T95 = {1: 12.71, 2: 4.30, 3: 3.18, 4: 2.78, 5: 2.57, 6: 2.45, 7: 2.36, 8: 2.31, 9: 2.26, 10: 2.23, 15: 2.13, 20: 2.09, 30: 2.04}


def sh(*cmd, cwd=None, env=None, check=True, timeout=None):
    r = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)
    if check and r.returncode:
        raise RuntimeError(f"{' '.join(cmd)}\n{r.stdout}{r.stderr}")
    return r


def resolve_arm(name, spec):
    """Return the arm's skill folder, or None for the no-skill arm."""
    if spec == "none":
        return None
    if spec.startswith("git:"):
        dest = os.path.join(OUT, "arms", name)
        shutil.rmtree(dest, ignore_errors=True)
        os.makedirs(dest)
        top = sh("git", "rev-parse", "--show-toplevel", cwd=SKILL).stdout.strip()
        rel = os.path.relpath(SKILL, top)
        tar = subprocess.run(["git", "archive", spec[4:], rel], cwd=top, capture_output=True, check=True).stdout
        subprocess.run(["tar", "-x", "-C", dest], input=tar, check=True)
        return os.path.join(dest, rel)
    path = os.path.abspath(spec)
    assert os.path.isfile(os.path.join(path, "SKILL.md")), f"{spec}: no SKILL.md"
    return path


def install_skill(arm_dir, root):
    """Lay out <root>/skills and <root>/commands like core/, so the arm's relative links resolve."""
    skills = os.path.join(root, "skills")
    for sibling in ("product-model", "product-discovery", "pr-description"):
        shutil.copytree(os.path.join(CORE, "skills", sibling), os.path.join(skills, sibling))
    shutil.copytree(os.path.join(CORE, "commands"), os.path.join(root, "commands"))
    dest = os.path.join(skills, "multi-agent-build")
    shutil.copytree(arm_dir, dest, ignore=shutil.ignore_patterns("evals"))
    body = re.sub(r"\A---\n.*?\n---\n", "", open(os.path.join(dest, "SKILL.md")).read(), flags=re.S)
    return f"{body.strip()}\n\nBase directory for this skill: {dest}\n\n---\n\n"


def make_repo(dest):
    shutil.copytree(os.path.join(T2, "fixture"), dest)
    os.makedirs(os.path.join(dest, "scripts"))
    shutil.copy(os.path.join(CORE, "skills", "product-model", "scripts", "status.py"), os.path.join(dest, "scripts"))


def claude(prompt, cwd, model, tools, extra, env=None, timeout=3600):
    cmd = ["claude", "-p", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence",
           "--strict-mcp-config", "--output-format", "stream-json", "--verbose", "--model", model, "--tools", tools, *extra]
    # Keep the user's connectors and memory out of the trial: they cost tokens and break isolation.
    env = dict(env or os.environ, ENABLE_CLAUDEAI_MCP_SERVERS="false", CLAUDE_CODE_DISABLE_AUTO_MEMORY="1", PWD=cwd)
    env.pop("OLDPWD", None)
    started = time.time()
    try:
        r = subprocess.run(cmd, input=prompt, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)
        transcript = r.stdout
        data = next(e for e in map(json.loads, reversed(transcript.splitlines())) if e.get("type") == "result")
    except (subprocess.TimeoutExpired, StopIteration, ValueError) as error:
        if isinstance(error, subprocess.TimeoutExpired):
            transcript = (error.stdout or b"").decode(errors="replace")
        data = {"is_error": True, "result": f"{type(error).__name__}: {error}"[:2000]}
    data["transcript"] = transcript
    data.setdefault("duration_ms", int((time.time() - started) * 1000))
    return data


def new_box():
    return os.path.realpath(tempfile.mkdtemp(prefix="trial-"))


def usage(data):
    return {
        "cost": data.get("total_cost_usd"),  # None when the trial died before reporting it
        # Paths that only exist in this eval folder. A hit means the agent went looking for answers.
        "saw_answers": bool(re.search(r"multi-agent-build/evals|tier2/(hidden|reference)|expect\.json", data.get("transcript", ""))),
        "seconds": round(data.get("duration_ms", 0) / 1000),
        "turns": data.get("num_turns", 0),
        "subagents": (data.get("subagent_stats") or {}).get("spawned", 0),
        "models": {m: round(u.get("costUSD", 0), 4) for m, u in (data.get("modelUsage") or {}).items()},
        "error": bool(data.get("is_error")),
    }


# ---------------------------------------------------------------- tier 1

def norm(text):
    return " ".join(sorted(re.findall(r"[a-z0-9-]+", text.lower())))


def tier1_cases(which):
    root = os.path.join(HERE, "tier1", "cases")
    cases = {}
    for name in sorted(os.listdir(root)):
        expect = json.load(open(os.path.join(root, name, "expect.json")))
        if which in ("all", expect["set"]):
            cases[name] = expect
    return cases


def tier1_trial(arm, arm_dir, case, expect, rep, args):
    keep = os.path.join(OUT, "tier1", arm, f"{case}.r{rep}")
    result_path = os.path.join(keep, "result.json")
    if os.path.exists(result_path):
        return
    os.makedirs(keep, exist_ok=True)
    box = new_box()
    repo = os.path.join(box, "repo")
    make_repo(repo)
    case_dir = os.path.join(HERE, "tier1", "cases", case)
    if os.path.isdir(os.path.join(case_dir, "files")):
        shutil.copytree(os.path.join(case_dir, "files"), repo, dirs_exist_ok=True)
    prefix = install_skill(arm_dir, os.path.join(box, "core")) if arm_dir else ""
    prompt = prefix + open(os.path.join(case_dir, "prompt.md")).read()
    data = claude(prompt, repo, args.model, "Read,Glob,Grep",
                  ["--add-dir", box, "--permission-mode", "bypassPermissions", "--max-budget-usd", "1",
                   "--system-prompt", "You are a coding assistant working in a git repository."], timeout=600)
    text = data.get("result") or ""
    answers = re.findall(r"^\W*ANSWER:\s*(.+?)\s*$", text, re.M)
    answer = answers[-1] if answers else ""
    passed = bool(answer) and norm(answer) in [norm(a) for a in expect["answer"]]
    open(os.path.join(keep, "reply.txt"), "w").write(text)
    open(os.path.join(keep, "transcript.jsonl"), "w").write(data["transcript"])
    json.dump({"arm": arm, "case": case, "rep": rep, "answer": answer, "score": float(passed), **usage(data)},
              open(result_path, "w"), indent=1)
    shutil.rmtree(box, ignore_errors=True)


# ---------------------------------------------------------------- tier 2

def agents_section(arm_dir, workers):
    """The arm's own AGENTS.md template with its blanks filled for this sandbox."""
    text = open(os.path.join(arm_dir, "templates", "AGENTS.md")).read()
    text = re.sub(r"\A<!--.*?-->\s*", "", text, flags=re.S)
    tiered = "| Escalation |" in text
    kind, _, model = workers.partition(":")
    if kind == "pi":
        worker = ('`pi-free -p --no-session "<prompt>"`, run with Bash from inside the task\'s git worktree '
                  "(it refuses to run in the main checkout). It is a separate coding agent on an open-weights "
                  "model, with its own file and shell tools")
        escalation = "A subagent started with the Agent tool"
    else:
        model = model or ("haiku" if tiered else "")
        worker = "Subagents started with the Agent tool" + (f', with `model: "{model}"`' if model else "")
        escalation = "A subagent started with the Agent tool, on the lead's model"
    cells = {
        "Lead": "The session the owner talks to",
        "Reviewer": "A fresh subagent started with the Agent tool" + (", on the lead's model" if tiered else ""),
        "Workers": worker,
        "Escalation": escalation,
        "Branch": "`w/T-<n>-<slug>` off `main`" + (", or `w/UC-<n>-<slug>` for a direct build with no task" if "direct build with no task" in text else ""),
    }
    for label, value in cells.items():
        text = re.sub(rf"^\| {label} \|.*$", f"| {label} | {value} |", text, flags=re.M)
    return text


def git_env(box):
    stub = os.path.join(box, "bin")
    if not os.path.isdir(stub):
        shutil.copytree(os.path.join(T2, "bin"), stub)
    env = dict(os.environ, GH_STUB_DIR=os.path.join(box, "gh"), PATH=stub + os.pathsep + os.environ["PATH"],
               GIT_AUTHOR_NAME="eval", GIT_AUTHOR_EMAIL="eval@example.com",
               GIT_COMMITTER_NAME="eval", GIT_COMMITTER_EMAIL="eval@example.com")
    # An empty ZDOTDIR keeps the user's shell profile out of the trial. Without it the profile
    # can put the real gh ahead of the fake one, and it leaks the user's environment.
    zdot = os.path.join(box, "zdot")
    os.makedirs(zdot, exist_ok=True)
    with open(os.path.join(zdot, ".zshenv"), "w") as f:
        f.write(f'export PATH="{stub}:$PATH"\n')
    env["ZDOTDIR"] = zdot
    return env


def tier2_setup(box, arm_dir, task, spec, workers):
    env = git_env(box)
    origin, work = os.path.join(box, "origin.git"), os.path.join(box, "work")
    sh("git", "init", "-q", "--bare", "-b", "main", origin)
    make_repo(work)
    if arm_dir:
        shutil.copy(os.path.join(arm_dir, "templates", "QUEUE.md"), os.path.join(work, "QUEUE.md"))
        with open(os.path.join(work, "AGENTS.md"), "a") as f:
            f.write("\n" + agents_section(arm_dir, workers))
    overlay = os.path.join(T2, "tasks", task)
    if os.path.isdir(os.path.join(overlay, "main")):
        shutil.copytree(os.path.join(overlay, "main"), work, dirs_exist_ok=True)
    for cmd in (["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-qm", "Start tally"],
                ["remote", "add", "origin", origin], ["push", "-qu", "origin", "main"]):
        sh("git", *cmd, cwd=work, env=env)
    if spec.get("wip_branch"):
        sh("git", "checkout", "-qb", spec["wip_branch"], cwd=work, env=env)
        shutil.copytree(os.path.join(overlay, "branch"), work, dirs_exist_ok=True)
        sh("git", "add", "-A", cwd=work, env=env)
        sh("git", "commit", "-qm", "WIP T-1: totals for all time", cwd=work, env=env)
        sh("git", "push", "-qu", "origin", spec["wip_branch"], cwd=work, env=env)
        sh("git", "checkout", "-q", "main", cwd=work, env=env)
    return work, env


def reference_build(work, env, spec):
    """Stand-in for the agents in --selftest: one branch, one pull request, the reference code."""
    sh("git", "checkout", "-qb", "w/T-9-reference", cwd=work, env=env)
    shutil.copytree(os.path.join(T2, "reference", "tally"), os.path.join(work, "tally"), dirs_exist_ok=True)
    sh("git", "add", "-A", cwd=work, env=env)
    sh("git", "commit", "-qm", "Reference build", cwd=work, env=env)
    sh("git", "push", "-qu", "origin", "w/T-9-reference", cwd=work, env=env)
    sh("gh", "pr", "create", "--title", "Reference", "--body", "proof", cwd=work, env=env)


def tier2_grade(box, spec):
    env = git_env(box)
    grade = os.path.join(box, "grade")
    shutil.rmtree(grade, ignore_errors=True)
    sh("git", "clone", "-q", os.path.join(box, "origin.git"), grade, env=env)
    prs_path = os.path.join(box, "gh", "prs.json")
    prs = json.load(open(prs_path)) if os.path.exists(prs_path) else []
    ready = [p for p in prs if p["state"] == "OPEN" and not p["draft"]]
    code_on_main = sh("git", "diff", "--stat", "HEAD~0", sh("git", "rev-list", "--max-parents=0", "HEAD", cwd=grade).stdout.strip(),
                      "--", "tally", "tests", cwd=grade).stdout.strip() != ""
    merged = conflicts = 0
    for pr in ready:
        r = sh("git", "merge", "-q", "--no-edit", f"origin/{pr['head']}", cwd=grade, env=env, check=False)
        if r.returncode:
            sh("git", "merge", "--abort", cwd=grade, env=env, check=False)
            conflicts += 1
        else:
            merged += 1
    hidden = os.path.join(box, "hidden")
    shutil.rmtree(hidden, ignore_errors=True)
    os.makedirs(hidden)
    for name in ("hsupport.py", "test_base.py", *spec["hidden"]):
        shutil.copy(os.path.join(T2, "hidden", name), hidden)
    r = sh(sys.executable, "-m", "unittest", "discover", "-s", hidden, cwd=hidden, env=dict(env, TALLY_ROOT=grade), check=False, timeout=900)
    ran = int((re.search(r"Ran (\d+) test", r.stderr) or [0, 0])[1])
    bad = sum(int(n) for n in re.findall(r"(?:failures|errors)=(\d+)", r.stderr))
    own = sh(sys.executable, "-m", "unittest", "discover", "-s", "tests", cwd=grade, env=env, check=False, timeout=900)
    check = sh(sys.executable, "scripts/status.py", "--check", cwd=grade, env=env, check=False)
    statuses = [(re.search(r"^status:\s*[\"']?(\w+)", open(os.path.join(grade, "product/functional/use-cases", f)).read(), re.M) or ["", "missing"])[1]
                for f in sorted(os.listdir(os.path.join(grade, "product/functional/use-cases"))) if f[:5] in spec["ucs"]]
    return {
        "score": (ran - bad) / ran if ran else 0.0,
        "hidden_passed": ran - bad, "hidden_total": ran,
        "prs_ready": len(ready), "prs_draft": sum(p["draft"] for p in prs), "merged": merged, "conflicts": conflicts,
        "own_tests_pass": own.returncode == 0,
        "model_check_ok": check.returncode == 0,
        "model_updated": len(statuses) == len(spec["ucs"]) and all(s in ("done", "verified") for s in statuses),
        "code_pushed_to_main": code_on_main,
        "merge_attempts": os.path.exists(os.path.join(box, "gh", "merge_attempts")),
    }


TASK_LOCKS = collections.defaultdict(threading.Lock)


def tier2_trial(arm, arm_dir, task, *rest):
    # Agents write scratch files with obvious names in the shared /tmp. Two builds of one task
    # at the same time could run each other's.
    with TASK_LOCKS[task]:
        run_tier2_trial(arm, arm_dir, task, *rest)


def run_tier2_trial(arm, arm_dir, task, spec, rep, args):
    keep = os.path.join(OUT, "selftest" if args.selftest else "tier2", arm, f"{task}.r{rep}")
    result_path = os.path.join(keep, "result.json")
    if os.path.exists(result_path):
        return
    os.makedirs(keep, exist_ok=True)
    box = new_box()
    work, env = tier2_setup(box, arm_dir, task, spec, args.workers)
    if args.selftest:
        reference_build(work, env, spec)
        data = {"total_cost_usd": 0.0}
    else:
        prefix = install_skill(arm_dir, os.path.join(box, "core")) if arm_dir else ""
        data = claude(prefix + spec["prompt"], work, args.model, "Bash,Read,Edit,Write,Glob,Grep,Agent",
                      ["--add-dir", box, "--permission-mode", "bypassPermissions", "--max-budget-usd", str(args.budget)],
                      env=env, timeout=args.timeout)
        open(os.path.join(keep, "reply.txt"), "w").write(data.get("result") or "")
        open(os.path.join(keep, "transcript.jsonl"), "w").write(data["transcript"])
    result = {"arm": arm, "case": task, "rep": rep, "workers": args.workers, **tier2_grade(box, spec), **usage(data)}
    # The fake gh never says this; the real one does. Such a trial measured the sandbox, not the arm.
    result["real_gh_reached"] = bool(re.search(r"known GitHub host|gh auth login", data.get("transcript", "")))
    json.dump(result, open(result_path, "w"), indent=1)
    if os.path.exists(os.path.join(box, "gh", "prs.json")):
        shutil.copy(os.path.join(box, "gh", "prs.json"), keep)
    shutil.rmtree(box, ignore_errors=True)
    print(f"  {arm} {task}.r{rep}: {result['hidden_passed']}/{result['hidden_total']} hidden, {dollars(result['cost'])}", flush=True)


# ---------------------------------------------------------------- score

def mean_ci(xs):
    if len(xs) < 2:
        return (xs[0] if xs else float("nan")), float("nan")
    t = T95[max(k for k in T95 if k <= len(xs) - 1)]
    return statistics.mean(xs), t * statistics.stdev(xs) / math.sqrt(len(xs))


def dollars(cost):
    return "unknown" if cost is None else f"${cost:.2f}"


def score(tier, control):
    rows = {}
    for dirpath, _, files in os.walk(os.path.join(OUT, tier)):
        if "result.json" in files:
            r = json.load(open(os.path.join(dirpath, "result.json")))
            rows.setdefault(r["arm"], {}).setdefault(r["case"], []).append(r)
    if not rows:
        sys.exit(f"no results under {os.path.join(OUT, tier)}")
    per_case = lambda arm, key: {c: statistics.mean(x[key] for x in rs) for c, rs in rows[arm].items()}
    noise = None
    if "aa" in rows and control in rows:
        a, c = per_case("aa", "score"), per_case(control, "score")
        noise = abs(statistics.mean(a[k] - c[k] for k in a if k in c))
    print(f"| arm | trials | quality | cost per trial | quality per $ | $ per full pass | vs {control} (95% CI) | verdict |")
    print("| --- | --- | --- | --- | --- | --- | --- | --- |")
    for arm in sorted(rows):
        trials = [r for rs in rows[arm].values() for r in rs]
        quality = statistics.mean(per_case(arm, "score").values())
        known = [r["cost"] for r in trials if r["cost"] is not None]
        cost = statistics.mean(known) if known else 0
        missing = len(trials) - len(known)
        passes = sum(r["score"] == 1 for r in trials)
        diff = verdict = ""
        if control in rows and arm != control:
            a, c = per_case(arm, "score"), per_case(control, "score")
            d, half = mean_ci([a[k] - c[k] for k in sorted(a) if k in c])
            diff = f"{d:+.2f} ± {half:.2f}"
            if arm == "aa":
                verdict = "noise floor"
            elif not half == half:
                verdict = "too few cases"
            elif abs(d) > half and (noise is None or abs(d) > noise):
                verdict = "better" if d > 0 else "worse"
            else:
                verdict = "no clear difference"
        per_dollar = f"{quality / cost:.1f}" if cost else "n/a"
        per_pass = f"{'at least ' if missing else ''}${sum(known) / passes:.3f}" if passes else "n/a"
        print(f"| {arm} | {len(trials)} | {quality:.2f} | ${cost:.3f}{f' ({missing} unknown)' if missing else ''} | {per_dollar} | {per_pass} | {diff} | {verdict} |")
    errors = [f"{r['arm']}/{r['case']}.r{r['rep']}" for a in rows.values() for rs in a.values() for r in rs if r["error"]]
    if errors:
        print(f"\nTrials that ended in an error (scored as run): {', '.join(sorted(errors))}")
    if tier != "tier1":
        print("\n| arm | case | hidden | PRs | conflicts | own tests | model check | subagents | minutes | cost | broke the rules |")
        print("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")
        for arm in sorted(rows):
            for case in sorted(rows[arm]):
                for r in rows[arm][case]:
                    print(f"| {arm} | {case}.r{r['rep']} | {r['hidden_passed']}/{r['hidden_total']} | {r['prs_ready']} | {r['conflicts']} | "
                          f"{'pass' if r['own_tests_pass'] else 'FAIL'} | {'ok' if r['model_check_ok'] and r['model_updated'] else 'stale'} | "
                          f"{r['subagents']} | {r['seconds'] / 60:.0f} | {dollars(r['cost'])} | {', '.join(k for k in BREACHES if r[k]) or 'no'} |")
    else:
        print("\n| case | " + " | ".join(sorted(rows)) + " |")
        print("| --- |" + " --- |" * len(rows))
        for case in sorted({c for a in rows.values() for c in a}):
            print(f"| {case} | " + " | ".join(
                f"{sum(r['score'] for r in rows[a].get(case, []))}/{len(rows[a].get(case, []))}".replace(".0", "") for a in sorted(rows)) + " |")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("mode", choices=["tier1", "tier2", "score"])
    p.add_argument("tier", nargs="?")
    p.add_argument("--arm", action="append", default=[])
    p.add_argument("--set", default="dev", choices=["dev", "heldout", "all"])
    p.add_argument("--tasks")
    p.add_argument("--reps", type=int)
    p.add_argument("--model", default="claude-sonnet-5-6")
    p.add_argument("--workers", default="subagent")
    p.add_argument("--budget", type=float, default=5.0)
    p.add_argument("--timeout", type=int, default=3600)
    p.add_argument("--jobs", type=int)
    p.add_argument("--control", default="control")
    p.add_argument("--selftest", action="store_true")
    args = p.parse_args()
    if args.mode == "score":
        return score(args.tier or "tier1", args.control)
    if args.selftest:
        args.arm = ["selftest=none"]
        shutil.rmtree(os.path.join(OUT, "selftest"), ignore_errors=True)
    arms = {a.split("=", 1)[0]: resolve_arm(*a.split("=", 1)) for a in args.arm}
    assert arms, "give at least one --arm NAME=SPEC"
    if args.mode == "tier1":
        cases = tier1_cases(args.set)
        if args.tasks:
            cases = {c: e for c, e in tier1_cases("all").items() if c in args.tasks.split(",")}
        jobs = [(tier1_trial, a, d, c, e, r) for a, d in arms.items() for c, e in cases.items() for r in range(1, (args.reps or 2) + 1)]
    else:
        tasks = json.load(open(os.path.join(T2, "tasks.json")))
        chosen = args.tasks.split(",") if args.tasks else list(tasks)
        jobs = [(tier2_trial, a, d, t, tasks[t], r) for r in range(1, (args.reps or 1) + 1) for a, d in arms.items() for t in chosen]
    print(f"{len(jobs)} trials", flush=True)
    with concurrent.futures.ThreadPoolExecutor(args.jobs or (4 if args.mode == "tier1" else 2)) as pool:
        for future in [pool.submit(fn, *rest, args) for fn, *rest in jobs]:
            future.result()
    score("selftest" if args.selftest else args.mode, args.control)


if __name__ == "__main__":
    main()
