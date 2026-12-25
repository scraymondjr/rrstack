---
name: deep-prompt
description: >
  Use before a non-trivial analysis, design, architecture, strategy, or research
  task where a shallow or mis-aimed answer would be costly. Checks the goal and
  unstated assumptions, asks for deeper work, and for high stakes adds a blind
  critique. Not for small routine tasks.
---

# Deep Prompt

Aim the task correctly and deepen it before doing it. Deeper means better expertise, sources, methods, and checks, not a longer deliverable or a wider scope.

## Pick a tier

Choose by stakes. Do **not** run all three passes on every task.

| Stakes | Passes |
| --- | --- |
| Low risk or small | Skip this skill and do the task, or run Pass 1 only |
| Medium | Pass 1 + Pass 2, then pause for confirmation before executing |
| High: complex analysis, architecture, or strategy | Pass 1 + Pass 2 + Pass 3 |

## Pass 1: Alignment and unstated assumptions

Before doing the work:

1. Restate in your own words what you think the user's goals are and what problem they are trying to solve, phrased from the user's perspective.
2. Separately, list everything you assumed that the user never said: constraints, audience, scope, environment, what "done" means.

The list matters as much as the restatement. You can paraphrase the goal correctly and still be guessing the constraints. If a wrong assumption would change the work, ask about it.

## Pass 2: Deeper, not bigger

The aim is more depth on the same task, not more scope. Work out four things, then rewrite the prompt around them:

| Question | What to write down |
| --- | --- |
| Expert moves | The steps a leading practitioner would take here without being told to |
| Primary material | Where they would begin: code, logs, data, original documents, the people affected. Not a summary someone else already made |
| Method | The named techniques and tools they would reach for |
| Outside proof | A check that does not depend on your word or the user's: a test, a measurement, a primary source, an observed outcome |

The rewritten prompt asks for those four things and nothing wider. **Show it to the user and wait.** Run it only once they confirm, so a wrong aim costs one message and not a whole run. When nobody is there to confirm, such as a scheduled or delegated run, state the rewritten prompt and the assumptions at the top of the result and continue.

## Pass 3: Decompose and blind critique

1. Break the confirmed task into subproblems and solve each separately. Assemble a first answer.
2. Spawn a fresh subagent. Give it only the brief the user confirmed in Pass 2, and have it write acceptance tests **before it sees the first answer**.
3. Then give it the first answer and ask for a demanding specialist's review. It should mark where the answer:
   - stays on the surface or misses what a practitioner would know
   - ignores the actual situation and its constraints
   - assumes things will go well without evidence
   - spends too little thought on a hard part, or too much on an easy one
4. Each criticism and each failed test is a new problem. Solve them and return the revised version.

The order in steps 2 and 3 is the point: tests written after reading an answer tend to bend toward it. If you cannot spawn a subagent, say that the critique was not independent.

## What to return

- The alignment restatement and assumptions up front, when they help the user catch a wrong turn.
- The result. After Pass 3, the revised result, not the critique transcript.
- Anything still unverified, or a criticism you chose not to act on, in a line or two.

## Related

- [first-principles](../first-principles/SKILL.md): when the framing itself may be wrong or a problem is stuck.
- [decision-tree](../decision-tree/SKILL.md): sizes effort by risk.

## Attribution

The three-prompt stack is from George (@nurijanian), drawing on @poteto, @felixrieseberg, @alexalbert__, and @SanderSchulhoff, with thread refinements from @mevil_bhojani, @aitooldigger, and @TomAndTheDuck. See the [reference note](../../../references/nurijanian-prompt-stack.md).
