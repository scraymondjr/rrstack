---
title: "how i build extraordinary ai agents in about 30 minutes"
url: https://x.com/gregisenberg/status/2136834481025925190
author: Greg Isenberg (@gregisenberg)
saved: 2026-12-26
tags: agents, delegation, job-description, evals, feedback-loop
related_skills:
---

# how i build extraordinary ai agents in about 30 minutes

Greg Isenberg (@gregisenberg) on X. A 10-slide walkthrough of setting up an agent that writes its own job description, checks its own work, and learns from every fix.

## Summary

- Start by asking the agent to interview you, one question at a time and no more than ten, before it does any work. Each answer fills one line of a job file: mission, tasks, what it reads, what it must not do, what needs your approval, schedule, and how you will both know the work is good. You answer questions instead of writing a prompt.
- Show the agent what good looks like with two good examples that differ in style and one bad example with the reason, kept in a file it reads before every task.
- Add a second agent that only judges. It scores each piece of work from 1 to 5 against those examples. Scores of 3 or less go back to the agent with notes; only 4 or 5 reaches you, with the score, for a go or no-go.
- When you change the agent's work, record what was wrong, why it matters, and the rule to follow. The agent reads those lessons before every task, so it repeats each mistake only once.
- Keep facts every agent needs, such as the company, customers, voice, and prices, in one shared folder that every agent reads first, while each agent keeps its own job, examples, and lessons.

## How we use it

It is the source for the [agent direction baseline](../brain/patterns/agent-direction-baseline.md) pattern in `brain/patterns/`.
