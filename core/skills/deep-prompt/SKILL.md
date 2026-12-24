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
| Medium or higher | Pass 1 + Pass 2, then pause for confirmation before executing |
| High: complex analysis, architecture, or strategy | Pass 1 + Pass 2 + Pass 3 |

## Pass 1: Alignment and unstated assumptions

Before doing the work:

1. Restate in your own words what you think the user's goals are and what problem they are trying to solve, phrased from the user's perspective.
2. Separately, list everything you assumed that the user never said: constraints, audience, scope, environment, what "done" means.

The list matters as much as the restatement. You can paraphrase the goal correctly and still be guessing the constraints. If a wrong assumption would change the work, ask about it.

## Pass 2: Deeper, not bigger

Ask for a deeper version of the task, not a bigger one. Before rewriting the prompt, answer:

1. What would a top professional in this field do here that is not being asked for?
2. What is the rawest source material they would start from, instead of what has already been digested? (Code, logs, data, primary documents, the people affected.)
3. Which specific methods and tools would they use?
4. What, other than the user or you, would independently show the result is right? (A test, a measurement, a primary source, an observed outcome.)

Rewrite the prompt to ask for exactly that. Then **stop and show the rewritten prompt** to the user. Run it only after they confirm, so a wrong turn does not burn a whole run.

## Pass 3: Decompose and blind critique

1. Break the confirmed task into subproblems and solve each separately. Assemble a first answer.
2. Spawn a fresh subagent. Give it the original brief only, and have it write acceptance tests **before it sees the first answer**.
3. Then give it the first outputs. Have it critique them like a picky expert, looking for:
   - naivete and lack of depth
   - lack of situational understanding or context
   - wishful thinking
   - under-thinking and over-thinking
4. Treat the criticisms and failed tests as a second layer of problems. Solve them and return the revised version.

The order in steps 2 and 3 is the point: tests written after reading an answer tend to bend toward it. If you cannot spawn a subagent, say that the critique was not independent.

## What to return

- The alignment restatement and assumptions up front, when they help the user catch a wrong turn.
- The result. After Pass 3, the revised result, not the critique transcript.
- Anything still unverified, or a criticism you chose not to act on, in a line or two.

## Related

- [first-principles](../first-principles/SKILL.md): when the framing itself may be wrong or a problem is stuck.
- `decision-tree`: the skill that sizes effort by risk.

## Attribution

The three-prompt stack is from George (@nurijanian), drawing on @poteto, @felixrieseberg, @alexalbert__, and @SanderSchulhoff, with thread refinements from @mevil_bhojani, @aitooldigger, and @TomAndTheDuck. See the [reference note](../../../references/nurijanian-prompt-stack.md).
