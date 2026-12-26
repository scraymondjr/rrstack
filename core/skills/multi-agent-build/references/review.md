# Review

Read this when you review a pull request for a task a worker built. When the lead built it, [Direct build](lead.md#direct-build) says who reviews.

Review checks the pull request against the task's acceptance bullets and the spec. Taste is not a criterion. The steps run cheapest first. Stop at the first one that fails and send the work back.

1. **Scope.** The diff stays inside the task's `Touches`. It does not change the queue, `product/`, or a check that existed before the task started.
2. **Checks.** The orchestrator runs every `Verify` command on the head of the pull request and compares the result with the expected one. The worker's report of a pass does not count.
3. **Proof.** The proof block covers every acceptance bullet, links evidence, and lists failures.
4. **Fresh review, when the checks are not enough.** Dispatch a fresh reviewer when any of these is true:
   - A bullet's `Verify` is `review`.
   - The worker wrote or changed the check that proves a bullet.
   - The task's `Risk` is `high`.

   Give the reviewer the task, the spec, the proof, and the pull request, and nothing from the lead's conversation. It confirms that each check really tests its bullet, and judges the `review` bullets against the spec. It reports accept or send back with the gaps. An orchestrator that did not write the spec can do this step itself.

When none of the three is true, steps 1 to 3 are the whole review.

## Accept

Set the queue status to `done` and write the review note with the head commit and the date. Then, on the pull request's branch, update the model from the proof's list of changes by following [/update-model](../../../commands/update-model.md), and push that as its own commit. The use case becomes `done` when its last task is accepted. If two open pull requests conflict in `product/`, the orchestrator resolves it. Tell the merger the pull request is ready.

`done` on the use case means the implementation is in place. `verified` still follows the product-model skill: mapped tests or evals passed, or a human signed off in the use case file. A pull request is not that sign-off.

A new commit after acceptance needs another review, because the note covers the head it names. The one exception is the orchestrator's own commit that changes only `product/`.

## Send back

Name the failed step, the failed bullets, and the missing proof as the next step. Set the status to `doing` on the same branch and send the next step to a worker. On the second send-back of one task, dispatch on the escalation model.

Do not widen the spec so the pull request passes. If the spec itself is wrong, set `blocked: coordinator` and hand the use case ID back. The coordinator changes the spec or drops the task.
