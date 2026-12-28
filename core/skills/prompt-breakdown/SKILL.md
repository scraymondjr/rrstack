---
name: prompt-breakdown
description: >
  Load before the first edit when a coding prompt adds a feature, lists two or
  more requirements, touches several parts of a system, or involves a choice
  that is hard to undo. You post the user's intent before coding, then report
  intent, outcome, decisions, and talking points. Skip for questions, small
  fixes, and follow-ups.
---

# Prompt breakdown

Show the user how you read a large coding prompt before you build it, then leave a record they can explain to someone else. If the task turns out to be small, skip this and do the task.

## Before coding

**For a product feature, load [project-diagrams](../project-diagrams/SKILL.md) now.** It decides whether a picture goes under **Intent** (outside the 8 lines). Usually none.

Look at the code quickly, then **write this to the user as a message before your first edit**. Do it even when nothing is open and you will carry on straight away, because it lets the user stop a misread early. Keep it under about 8 lines:

```markdown
**Intent**
- Why the user wants this, in 1 to 3 bullets. Include any assumption that would change the work if it is wrong.

**My decisions**
- Only choices that are still open and would change the work, each with your recommendation.
```

- Do not repeat the prompt or list the steps you will take.
- With no open choice, leave out **My decisions**, post the intent, and start work in the same turn.
- With an open choice that is costly to undo, ask and wait. For a cheap one, go with your recommendation and say so.

## After coding

Put these four sections in the final reply:

| Section | What goes in it |
| --- | --- |
| **Intent** | Why it was asked for, corrected if you learned more |
| **Outcome** | What exists now, and what was tested or not |
| **My decisions** | Each choice and its reason |
| **Talking points** | Trade-offs, limits, and what you would change for production or at a larger scale |

- **"My" is the user.** List the choices the user made or approved. Put choices you made alone in the same section, marked `(agent's choice)`, so the user can check them.
- Use 2 to 5 one-line bullets per section. Leave out anything the diff already makes obvious.
- When you open a pull request, put the four sections in its description. If the repo or another skill sets a pull request format, keep that format and fit this content under its headings.
- Do not create a log file unless the user or the repo asks for one. If there is one, follow its template and quote the prompt word for word.
- For a follow-up to the same task, update these sections. Do not start a new breakdown.
