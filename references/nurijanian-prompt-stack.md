---
title: A three-prompt stack for deeper work
url: https://x.com/nurijanian/status/2135827030969287106
author: George (@nurijanian)
saved: 2026-12-24
tags: prompting, prompt-engineering, reasoning, critique
related_skills: [deep-prompt, first-principles]
---

# A three-prompt stack for deeper work

A post by George (@nurijanian) on X that chains three prompts to check aim, add depth, and critique the result, with replies that tighten each one.

## Summary

- Alignment first (via @poteto): the model restates, from the user's point of view, the user's goals and the problem being solved. @mevil_bhojani adds that it should also list what it assumed but was never told, because a correct paraphrase of the goal can hide guessed constraints.
- Ask for a deeper version of the task, not a bigger one (via @felixrieseberg). Before rewriting the prompt, the model works out what an expert would do without being told, what primary material they would begin with, what methods they would use, and what outside check would prove the result. The prompt is then rewritten around those answers.
- @aitooldigger's refinement: show the rewritten prompt and get confirmation before running it, so a wrong aim is caught before a full run. For small tasks, the alignment prompt alone is enough.
- Decompose the task into subproblems and solve each separately, then have a fresh subagent review the first outputs as a demanding specialist would, looking for shallow work, missed context, optimism without evidence, and effort spent in the wrong places. The criticisms become a second round of problems to solve before the revised version is returned (George, inspired by @alexalbert__ and @SanderSchulhoff).
- @TomAndTheDuck's refinement: give the fresh critic the original brief and have it write acceptance tests before it sees the first answer, so the tests are not bent toward that answer.

## How we use it

It is the source for the [deep-prompt](../core/skills/deep-prompt/SKILL.md) skill, applied by stakes rather than on every task.
