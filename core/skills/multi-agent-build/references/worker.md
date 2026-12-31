# Worker

Read this when you build a task. Your brief has the same rules in short form. If the two disagree, the brief wins.

## Worker procedure

1. Check out the branch the brief names, in the worktree it names. For a resumed task, that branch already has work on it. Do the recorded next step first.
2. Read the files the brief lists. Do not explore beyond them unless the task cannot be done without it.
3. Implement the task's acceptance bullets and nothing else. Stay inside `Touches`.
4. Run every `Verify` command. Keep the output. Then go through the outcome, acceptance bullets, and constraints line by line, and use the result to check that each one really works. Passing checks can still miss a requirement. Do not document or claim anything you did not build.
5. Fill in the proof block. Open a pull request with the proof in it. If you have the [pr-description](../../pr-description/SKILL.md) skill, use it for the text above the proof. Report the pull request URL to the orchestrator. Stop.
6. If you must stop early, follow [Stopping early](#stopping-early).

You do not edit the queue file or anything under `product/`. You do not merge. If the spec leaves a product decision open, do not guess. Report the question and stop.

## Definition of done

A worker calls its task done by reporting an open pull request with proof attached.

Fill in [templates/proof.md](../templates/proof.md). Proof is evidence a reviewer can check without replaying the session: which acceptance bullets were exercised, what was run, where the evidence is (command output, logs, screenshots, or a short recording), and what failed. Cover the acceptance path from a clean start. When the behavior depends on inputs and environments, attach a table of those inputs against those environments with evidence in every cell. A sentence that says the tests passed, with no output and no link, is not proof. List failures in the same detail as passes.

The proof also lists what the task added to or removed from the product: screens, tools, entities, workflows, policies. The orchestrator uses that list to update the model.

Keep a failing check failing until the product behavior is real. Do not change a check that existed before you started. If one is wrong, report it.

## Stopping early

When you hit a usage limit, or stop for any other reason before the pull request is ready:

1. Commit the work in progress and push it to the task branch.
2. Put two lines in the body of that commit message: `State:` with what is already true, and `Next step:` with the single next action.
3. Leave any pull request as a draft. Report the same two lines to the orchestrator if you still can.
4. Stop.

The next worker checks out that branch and does the recorded next step. It does not open a second branch for the same task.
