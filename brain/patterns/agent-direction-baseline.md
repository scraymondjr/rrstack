---
type: pattern
title: Agent direction baseline
status: active
tags:
  - agents
  - delegation
  - job-description
  - evals
  - feedback-loop
related:
  - "[[principles/planner-vs-builder-separation]]"
  - "[[patterns/verification-ladder-and-banned-patterns]]"
related_skills:
  - multi-agent-build
  - eval-skill
---

# Agent direction baseline

A baseline for getting an agent to do what you want without writing its prompt yourself. The agent interviews you, writes its own job description, learns what good looks like from examples, has a separate judge score its work before you see it, and turns every fix you make into a written rule. Shared context lives in one folder that every agent reads first.

Source: [Greg Isenberg's slide thread](../../references/gregisenberg-build-ai-agents.md), restated in our own words.

## The loop

```mermaid
flowchart TD
  BRAIN["brain/<br/>shared context every agent reads first"] --> AGENT
  AGENT["agent<br/>job.md, good.md, lessons.md"] --> JUDGE["judge<br/>scores the work 1 to 5 against good.md"]
  JUDGE -- "3 or less: back with notes" --> AGENT
  JUDGE -- "4 or 5, with the score" --> YOU["you<br/>go or no-go"]
  YOU -- "you change the work" --> FIX["your fix<br/>what was wrong, why, and the rule"]
  FIX -- "rule added to lessons.md" --> AGENT
```

## Steps

| Step | What happens | File it produces |
| --- | --- | --- |
| 1. Hand off | Tell any agent you want to hand it a job, ask it to interview you one question at a time (10 at most), then write its job file. | none yet |
| 2-4. Interview | Each answer fills one line of the job file. After the questions, the agent has written its own job. You answered questions; you never wrote a prompt. | `job.md` |
| 5. Show good | Give two good examples (the best you have seen, and one good in a different way) and one bad example with the reason it fails. Tell the agent to read them before every task. | `good.md` |
| 6. Add a judge | A second agent only judges. It scores each piece of work 1 to 5 against `good.md`, where 5 means you would send it as is. | none |
| 7. Filter | Work scored 3 or less goes back to the agent with what to fix. Only 4 or 5 reaches you, with the score, and you say go or no-go. | none |
| 8. Turn fixes into rules | When you change the work, say what was wrong, why it matters, and the rule to follow next time. The agent reads the rules before every task, so each mistake happens once. | `lessons.md` |
| 9. Share context | Keep what every agent needs (what you sell and why, who buys, how you sound, prices) in one shared folder. Each agent keeps its own job, good, and lessons files. | `brain/` |

## The job file

The interview fills seven lines:

| Line | What it holds |
| --- | --- |
| Mission | The job in one sentence. |
| Tasks | What the agent will do. |
| Reads | What it will read. |
| Not allowed | What it must never do. |
| Needs my ok | What it may do only after you approve. |
| Schedule | When it runs. |
| Good work | How both of you will know the work is good. |

In the thread's support-inbox example, the mission is to read the inbox each morning and report what broke. The agent tags tickets, drafts replies, and writes a short summary. It reads the inbox and the help docs, never sends anything to a customer, asks before refunds, runs daily at 7am, and good work is a summary you can read in a minute and trust.

## Why it works

- **The interview surfaces what you would leave out of a prompt.** Questions pull out boundaries, approvals, schedule, and the definition of good, one at a time.
- **Examples define quality better than adjectives.** Two good examples in different styles plus one explained bad example give the judge something concrete to score against.
- **The judge protects your attention.** You review only work that already scored 4 or 5, and the agent redoes the rest before you see it.
- **Corrections compound.** A fix recorded as wrong, why, and rule becomes a standing instruction instead of a one-off edit.
- **Shared context is written once.** Every agent reads the same `brain/` first, so company facts are explained once and each agent keeps only its own job files.

Related: [[principles/planner-vs-builder-separation]], [[patterns/verification-ladder-and-banned-patterns]].

Related skills: `multi-agent-build`, `eval-skill`.

---

## Timeline

- **2026-12-26:** Added from Greg Isenberg's 10-slide thread on building an AI agent in about 30 minutes, as a baseline pattern for directing agents.
