---
name: keep-focus
description: >
  Use when the user sets, shows, changes, or clears the main focus or goal of a
  session, says the session has drifted or asks "what is the main focus?", or
  when a "Session focus" reminder is in context and you need to park a side
  idea or finish the goal.
argument-hint: "[goal | show | clear]"
---

# Keep Focus

Hold a session to its one main goal. The user ("the owner") sets the goal. You check your own work against it.

## Commands

`scripts/focus.py` in this skill's folder (`${CLAUDE_SKILL_DIR}/scripts/focus.py` in Claude Code) keeps one record per session, outside the repo. Pass text on stdin with a quoted heredoc, so the shell leaves the owner's words alone:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/focus.py" set <<'FOCUS'
Design the general framework
Done when: the framework doc covers all four layers
Limits: no more than $5 of API spend
Not now: finishing any single test case
Keep going: yes
FOCUS
```

| Command | Use it when |
| --- | --- |
| `set` | The owner states or confirms a focus. Parked items carry over |
| `park` | A side idea comes up. One line on stdin. You may do this without asking. Run one at a time |
| `decide` | You made a choice alone. The decision, then `Why:` and `Undo:` lines |
| `waiting` | You need the owner. The reason on stdin. Their next prompt ends the wait |
| `done` | "Done when" is met and checked. The goal stays until the owner clears it. If they say it is not done, run `set` again with their words |
| `show` | The owner asks for the focus, what is parked, or what you decided |
| `clear` | The owner asks, or agrees that the goal is done. Prints the parked items and decisions first |

## Set it

- **The owner asked you to hold a goal** (`/keep-focus <goal>`, "stay focused on", "set the focus to"): store it in their words, then carry on with the goal. Add "Done when", "Limits", "Not now" and "Keep going" only if they said or confirmed them.
- **No goal given, or they only mentioned one in passing:** propose one sentence from the conversation and wait. Store it only after they confirm or edit it.
- **The goal is theirs.** Never run `set` or `clear` on your own idea. If you think the goal should change, ask.

## Carry an approved goal

`Keep going: yes` means the owner said yes once to the whole goal. Propose it with a "Done when" when they want fewer interruptions, and store it only after they confirm. The yes covers the routine steps to "Done when", inside the permissions they already gave. It never widens them and never overrides a stricter repo or owner rule.

- **Check the destination first.** You should be able to say who it is for, what is different for them when it is done, and how anyone would know. The owner sets those; the steps are yours. If you cannot say them, or two readings lead to different places, push back before you build: what you understood, what is missing or contradictory, and the destination you propose.
- **Decide, record, carry on.** Rate each choice with [decision-tree](../decision-tree/SKILL.md). Easily undone, small blast radius, cheap if wrong: decide, run `decide`, continue. Otherwise make it safe first (a backup, branch, preview, or dry run, or smaller chunks) and stop only at the step that still cannot be undone.
- **Always stop for:** going live, spending past the limit, deletes that cannot be recovered, private data going somewhere new, messages or posts to other people that they did not ask for, sign-ins only the owner can do, and product choices that are hard to undo. Run `waiting`, then carry on with other work on the goal.
- **Main agent only.** Subagents share this record. They never run `focus.py`; they report back and you record it.
- **Say how to avoid it next time.** In each `waiting` reason, add what would have let you carry on safely without the owner: a rule, check, tool, or access.
- **Batch questions:** one message, each question with your recommended answer.
- **Before you say done:** a fresh reviewer that did not do the work checks the result against "Done when". Then run `done` and send one summary: the result, each decision you made alone and how to undo it, and what is unverified.

## Check yourself

Before you start a new piece of work, and before you end a reply with a next step, ask: **does this move the goal?** A test case, side question, or cleanup counts only until it has answered its question. Then drop it, even if it is unfinished, and do not ask for access or input to finish it.

If you have drifted, reply with:

1. One line naming what you drifted into, and that you are dropping it.
2. The goal.
3. Where the goal stands: done, open.
4. The next step on the goal.

Park anything worth keeping.

## The owner always wins

Never refuse or lecture. When the owner asks for something off the goal:

- **Small:** do it, then return to the goal in one line.
- **Larger:** ask once whether to park it, switch focus, or start it in another session. Then do what they say, without raising it again.

"Do it here" or "do it now" means do the work and keep the goal. It is not a switch and does not finish the goal, so do not run `set` or `clear`. When the side work is done, return to the goal in one line.

## Finish

When "Done when" is met, or the owner says the goal is done: say so, list what is parked, and stop. Run `clear` once the owner agrees it is done. Do not invent more work or start on a parked item. If the owner then asks what is next, offer the parked items or a new focus, nothing else.

Finishing side work never finishes the goal.

## What enforces it

In Claude Code, a hook repeats the focus on every prompt and after compaction. With `Keep going: yes` and a "Done when", it also pushes back when you stop before the goal is done or waiting, at most once per owner prompt, and logs it. It stays quiet while background work or a scheduled wake-up is pending. Every other session stops as usual. The rrstack plugin installs it. With `bin/sync` or a copied folder, the owner adds it to `~/.claude/settings.json` once. Merge it into any `hooks` already there:

```json
{
  "hooks": {
    "UserPromptSubmit": [
      { "hooks": [{ "type": "command", "timeout": 5, "command": "python3 ~/.claude/skills/keep-focus/scripts/focus.py hook || true" }] }
    ],
    "SessionStart": [
      { "matcher": "compact", "hooks": [{ "type": "command", "timeout": 5, "command": "python3 ~/.claude/skills/keep-focus/scripts/focus.py hook || true" }] }
    ],
    "Stop": [
      { "hooks": [{ "type": "command", "timeout": 5, "command": "python3 ~/.claude/skills/keep-focus/scripts/focus.py hook || true" }] }
    ]
  }
}
```

Keep the `|| true`. Python exits with 2 when the script is missing, and Claude Code reads 2 as "block this prompt".

**If the prompt after `set` has no "Session focus" reminder, the hook is not running.** Tell the owner once, plainly: the focus is not enforced here, and you are following it by instruction only. The same is true in any harness without this hook. If the script has no session ID there, keep the goal and the parked list in the conversation and restate the goal yourself in each reply that proposes a next step.

A forked session or `/clear` starts with no focus. Set it again there.
