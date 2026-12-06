---
name: catch-me-up
description: Get the user caught up after they've stepped away. Session mode (default) — what was done, decided, asked and left open in THIS session, verified against live state. Project mode — "catch me up on <project>" — everything across that project's sessions, worktrees, agents, repo and trackers. Not for general news or topics outside the user's own work ("catch me up on bitcoin news" is a web/news request, not this skill). Use when they say "catch me up", "catch me up on <their project>", "I'm back", "what did I miss", "where are we", "status?", or return after a gap. Ends with one-line-answerable questions.
---

# Catch me up

The user runs long sessions and steps away. They care most about **this session**: what I did, what was decided, what I asked them, and what's left open. Goal: in under a minute of reading they know (1) what needs them, (2) what happened in the session, (3) what's next — and can reply in one line.

## 0. Pick the mode
- **Session mode** (default): "catch me up", "I'm back", "what did I miss". Steps 1–5.
- **Project mode**: "catch me up on <project>", "what's happening with <project>", "catch me up on everything in X". Follow **Project mode** below, then the same output (step 4) and rules (step 5).
- **Not this skill**: X is a general topic, not the user's work — news, markets, a technology, a person ("catch me up on bitcoin news", "on the AI news this week"). Check quickly: no matching project dir, repo, memory, or session work. Then drop this skill and answer as a normal research request (web search, sourced, bullets). Only ask if X plausibly is both (e.g. a repo named `bitcoin`).

## 1. Fix the window
- Default: since the user last **engaged** — their last substantive message before this one (not a one-word ack like "done"/"ok"). If they name a window ("since this morning", "last 2h", "today"), use it.
- If a previous catch-up ran in this session, start from it instead — look for your last catch-up message in the transcript; don't repeat it.

## 2. Reconstruct the session (primary source)
Read the session itself first; it's the main thing they want.
- **Context compacted?** The visible conversation may be a summary. Read the full transcript (`~/.claude/projects/<cwd-with-slashes-as-dashes>/<session-id>.jsonl`; the compaction summary usually names the path) for the window — grep user messages, assistant text, and task notifications rather than reading it whole.
- Extract, in order:
  - **Asks from the user** in the window — each one: done, in progress, queued, or dropped? Include messages sent mid-turn that may have been only partly addressed.
  - **Questions I asked them that are still unanswered** — including ones buried in long replies or superseded by later work. These are the most likely things they missed.
  - **Decisions** made (by them or by me on a default) — flag any I made on their behalf.
  - **What I did** — changes, commits, things started/stopped, items created; collapse routine steps.
  - **Promises** ("next I'll…", "I'll watch…") — kept or not.
  - **Background work** — tasks, agents, pollers started in the session and their notifications.
  - **Steps assigned to them** (commands to run, pages to visit) — done or still open?

## 3. Verify what the session touched (secondary)
The transcript is a stale snapshot. For each thing the session touched, check current state with a command run **this turn**; where transcript and world disagree, the world wins (say so).
- Background processes from this session — still alive? finished? output?
- Work items / tickets / runs the session created or was tracking (tracker or app API found via CLAUDE.md, memory, or the transcript) — current status.
- Git for repos the session changed — new commits, unmerged branches, uncommitted work.
- Endpoints/deploys/services the session set up — one probe each.

Don't sweep unrelated sources. Anything unreachable goes in **Unchecked**; never assume.

## Project mode
Broader than this session: everything that happened in the project.

**Resolve the project.** Match the name against `~/.claude/projects/` directory names (cwd paths with `/` → `-`), repos under the user's code dirs, and memory. Include the project's **worktree dirs** (agent/feature worktrees appear as separate project dirs) and other harnesses' sessions whose cwd is in the project (e.g. `~/.codex/sessions/**/*.jsonl`). If ambiguous, ask with the candidates listed.

**Window.** Named window if given; else since the last project catch-up (`~/.claude/catch-me-up/<project>.json`, `{"at": ISO}`); else last 24h. State the window used.

**Sessions.** List every transcript modified in the window. For each, extract the same things as step 2 (asks, unanswered questions, decisions, what was done, promises, open steps for the user), scoped to the window. More than ~3 sessions: delegate one cheap read-only subagent per session in parallel, each returning ≤10 bullets in that shape; synthesize, don't paste. Mark which session is the current one.

**Project state.** Verify with commands run this turn: git (default-branch commits in window, active/unmerged branches, worktrees, uncommitted work in each), PRs/CI via `gh`, the project's trackers/app API (from CLAUDE.md, memory), running processes and services, deploys/endpoints.

**Output additions** (on top of step 4):
- **Sessions** table, right after Needs you: session (first prompt, short) · last active · state (active / idle / ended) · open items for the user.
- **Your asks** grouped by session.
- **Conflicts** — sessions or agents working on overlapping files/items, or contradicting decisions. Omit if none.

After presenting, write the project marker with the current time.

## 4. Write the catch-up (chat, one screen)

**Bottom line** — one sentence: the most important thing.

**Needs you** (first; omit if empty) — unanswered questions, open steps assigned to them, decisions pending, reviews waiting. Ordered by what unblocks the most. Each: what + why it's on them with full context inline (never make them scroll back or look up an ID), the action, a link, and "Want me to open it?" for any page. Decisions: options side by side, recommendation marked.

**Your asks** — table: ask (short paraphrase) · status (done / in progress / queued / dropped) · note. Only asks from the window.

**What happened** — ≤7 bullets in session order; collapse routine work ("reviewed and merged 3 items, all tests green").

**Decided for you** — defaults I chose without an answer from them, each one line, so they can overrule. Omit if none.

**In flight** — table: thing · state · age · waiting on.

**Problems** — failures, dead background processes, broken promises, drift between what I said and reality. Omit if none.

**Next (unless you say otherwise)** — what I'll do, in order.

**Questions** — numbered, lettered options, recommended default marked, answerable as "1A 2 yes". Max 4; fold the rest into Needs you.

**Unchecked** — one line per unreachable source. Omit if none.

If the window spans more than ~1 day of activity or won't fit one screen, also write a self-contained HTML report to `/tmp/catch-up-<date>.html` and give the path; keep the chat to Bottom line + Needs you + Questions.

## 5. Rules
- **Read-only until answered.** No merges, restarts, deploys, or new work during the catch-up. Already-authorized background work keeps running.
- **Only what's new since the window**; don't re-summarize what they already read.
- **Spell out references** the first time (e.g. "#412 (login redirect bug)").
- Then wait for their answers.
