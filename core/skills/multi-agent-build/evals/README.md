# Evals for multi-agent-build

Measures whether a change to the skill is worth keeping: quality, cost, and quality per dollar, against the current skill and against no skill at all. Method follows the [eval-skill](../../eval-skill/SKILL.md) skill. Needs Python 3 and the `claude` CLI. Runs cost real money.

```bash
# the skill on main against the working tree, plus no skill and a noise floor
python3 run.py tier1 --set all --arm control=git:origin/main --arm aa=git:origin/main --arm none=none --arm candidate=..
python3 run.py tier2 --arm control=git:origin/main --arm none=none --arm candidate=.. --reps 2
python3 run.py tier2 --selftest      # checks the grader with the reference build, no model calls
python3 run.py score tier2
```

| Tier | What a trial is | Graded by | Use it for |
| --- | --- | --- | --- |
| 1 | One decision with read-only tools: accept or send back a pull request, is this spec ready, which task next, one agent or several, build or ask | The last `ANSWER:` line against `expect.json` | A cheap regression floor. Sonnet scored 100% and Haiku 89–93% on every arm, so it cannot rank arms |
| 2 | A headless lead builds one or more specs in a throwaway repo, with subagents or `pi-free` as workers and a fake `gh` | Hidden tests, after the grader merges every open pull request the way the owner would | The efficiency number: hidden tests passed per dollar |

## Tier 2 tasks

| Task | Shape | What it stresses |
| --- | --- | --- |
| `b1` | One small use case | Whether the skill adds cost where one agent is enough |
| `b2` | Three independent use cases that all register a command in one file | Parallel work and merge conflicts |
| `b3` | One use case with dependent steps | Ordering and stacked branches |
| `b4` | A task stopped mid-way on a branch | Resuming instead of restarting |

`--workers subagent` gives each arm what its own `templates/AGENTS.md` would say. `--workers subagent:haiku` forces a worker model on every arm, which separates the workflow from the model choice. `--workers pi` sends workers through `pi-free`, a wrapper you supply that runs the `pi` agent on free models, which costs nothing and is not counted in the cost column.

## Reading the result

- **quality** is the mean share of hidden tests passed (tier 2) or decisions right (tier 1). A trial that errors or runs out of budget is scored as it stands.
- **vs control** is the paired difference over cases with a 95% interval. An arm is called better or worse only when the interval excludes zero and the gap is larger than the `aa` arm's gap.
- The tier 2 table also shows merge conflicts, whether the repo's own tests pass, and whether the product model was updated. Check those before trusting a cheap run. **broke the rules** lists a trial that pushed code to `main`, tried to merge, got an error from the real `gh`, or opened this eval folder. Those are shown, not scored.
- A trial that dies before reporting its cost is counted for quality and left out of the cost average.
- Base code passes some hidden tests before any work (for example, an unknown command already exits 2), so quality never starts at zero.

## Limits

- Four tasks on one small Python repo. A result here is evidence, not proof, for larger or messier repos.
- Trials run with `--permission-mode bypassPermissions` in a temp folder outside the repo. That is not a sandbox. Trials also share `/tmp`, so builds of the same task never run at the same time. Agents can run any shell command as you. Do not run tier 2 on a machine where that is not acceptable.
- The cases and the tuned skill were written by the same author. Treat a win on a case that tests a rule only the candidate has (`d-parallel`, `g-small`) with that in mind.
- The tier 1 queue cases use the fields every version of the skill shares, so none of them tests `Verify`, `Touches`, `Depends on`, or `Risk`.
- `tier2/reference/` and `tier2/hidden/` are never copied into a trial. Keep it that way.
