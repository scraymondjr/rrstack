<!--
The orchestrator fills this in and sends it as the worker's whole prompt.
Delete this comment. Leave the Rules section as it is.
-->

# Task T-00: outcome in ten words or fewer

- Use case: UC-00
- Worktree: <!-- path -->
- Branch: <!-- name. For a resumed task, say so and give the next step -->
- Base: <!-- default branch, or the accepted branch this task depends on -->

## Outcome

<!-- one sentence: the result, not the implementation -->

## Acceptance and checks

| Acceptance | Verify |
| --- | --- |
| <!-- bullet copied from the task --> | <!-- command and expected result, or "review" --> |

## Read first

<!-- the spec file, the technical files it names, and the code files to start from -->

## May change

<!-- the task's Touches -->

## Constraints

<!-- limits for this task -->

## Rules

1. Work only in the worktree and on the branch above.
2. Build the acceptance bullets and nothing else. Change only the paths under "May change".
3. Do not edit the queue file or anything under `product/`. Do not merge.
4. Do not change a check that existed before you started. Keep a failing check failing until the behavior is real.
5. If a product decision is missing, do not guess. Report the question and stop.
6. Run every Verify command and keep the output. Passing is not enough: go through the outcome, acceptance bullets, and constraints line by line, and use the result to check that each one really works. Then check your diff for the three commonest mistakes: showing a state as true without proof, trusting input or identity too much, and handling only the clean case (not changed state, old data, or real data).
7. Commit, push, and open a pull request. Put a proof block in it: for each acceptance bullet, pass or fail and the evidence; what you ran; what failed; and what the task added to or removed from the product (screens, tools, entities, workflows, policies). Do not document or claim anything you did not build.
8. If you must stop early: commit and push the work in progress, with `State:` and `Next step:` lines in the commit message, and leave the pull request as a draft.
9. End with one message: the pull request URL, or the question, or the State and Next step lines.
