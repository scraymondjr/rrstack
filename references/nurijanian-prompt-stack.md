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
- Ask for a deeper version of the task, not a bigger one (via @felixrieseberg). Before rewriting the prompt, the model says what a top professional in the field would do unasked, which raw source material they would start from instead of digested summaries, which methods and tools they would use, and what besides the user or the model would show the result is right. Then it rewrites the prompt to ask for exactly that.
- @aitooldigger's refinement: show the rewritten prompt and get confirmation before running it, so a wrong turn does not waste a whole run. For small tasks, the alignment prompt alone is enough.
- Decompose the task into subproblems and solve each separately, then have a fresh subagent critique the first outputs like a picky expert: naivete, lack of depth, missing situational understanding or context, wishful thinking, under-thinking, over-thinking. Treat the critique as more problems to solve, fix them, and return the revised version (George, inspired by @alexalbert__ and @SanderSchulhoff).
- @TomAndTheDuck's refinement: give the fresh critic the original brief and have it write acceptance tests before it sees the first answer, so the tests are not bent toward that answer.

## How we use it

It is the source for the [deep-prompt](../core/skills/deep-prompt/SKILL.md) skill, applied by stakes rather than on every task.
