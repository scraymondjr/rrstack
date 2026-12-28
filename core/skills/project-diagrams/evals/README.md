# Evals for project-diagrams

Measures what the agent chooses to picture: the right product pictures, none when none is needed, and never more than the max. Modelled on tier 1 of the [multi-agent-build evals](../../multi-agent-build/evals/README.md). Needs Python 3 and the `claude` CLI. Runs cost real money.

```bash
# the skills on main against the working tree
python3 run.py run --set all --arm old=git:origin/main --arm new=../../../..
python3 run.py check      # checks the case files, no model calls
python3 run.py score
```

| Kind | What a trial is | Graded by |
| --- | --- | --- |
| `pick` | The arm's `SKILL.md` is loaded and the agent answers one prompt with read-only tools | A second model call lists the pictures in the reply without seeing the case or the arm. Code compares that list with `expect.json` |
| `route` | The arm's skills are installed as a plugin and nothing is loaded for the agent | Which skills the agent loads |

In `expect.json`, `must` pictures have to be there, `may` pictures are allowed, and anything else fails. `max` is the most allowed. `says` patterns must appear in the reply. For `route`, `not` lists skills that must not load.

Prompts do not say "diagram" unless the case tests an explicit request (`explicit`). `run.py check` enforces that.

## Limits

- The cases and the rule were written together. Wording was tuned on `dev` cases only.
- The trials are read-only, so they show what the agent posts before its first edit and not what it does later.
- One model family both answers and labels. Read the replies in `out/` before trusting a close result.
- Trials run with `--permission-mode bypassPermissions` in a temp folder. The tools allowed can only read files and load skills.
