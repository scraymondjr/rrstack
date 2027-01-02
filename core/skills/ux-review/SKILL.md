---
name: ux-review
description: Review a UI change the way an experienced UX researcher and designer would — first understand who the users are, what problem and goals they have, and what interaction would serve them best, then judge the rendered change against that, with UI heuristics as a final sanity check. Use when reviewing a PR, branch, or work item that changes UI; when asked for a "UX review", "design review", or "is this UI sloppy"; or as a review gate for front-end changes. Judges the rendered result (screenshots, a running preview), not just the code. Reads the project's USER_EXPERIENCE.md if present.
---

# UX review

Judge what the user will **see and do**, not the code. A change can be correct and still make the product worse; this review catches that. While building the UI, apply the companion ruleset, [`ui-craft`](../ui-craft/SKILL.md).

To review or rewrite the words inside the product, use [`better-microcopy`](../better-microcopy/SKILL.md).

Usability is always relative to **specified users, goals, and context of use** (ISO 9241-11). A screen is not "good" in the abstract; it is good *for someone doing something*. So the review runs in order:

1. **Understand** the users and their problem.
2. **Define** the goals and tasks the change must serve, and what success looks like.
3. **Expect**: decide what interaction would serve them best, *before* looking closely at the change.
4. **Walk through** the rendered change, task by task, against that expectation.
5. **Sanity-check** with heuristics.
6. **Rate** severity, decide the verdict, and say what only real users can settle.

Phases 1–3 are short — a few lines each, not a research project. A reviewer cannot do discovery research. It can collect the evidence that exists, and label everything else as an assumption.

Method details, heuristic definitions, and sources live in `references/`:
- [`references/methods.md`](references/methods.md) — job stories, walkthrough questions, severity, critique rules, limits of expert review.
- [`references/heuristics.md`](references/heuristics.md) — the sanity-check areas, with definitions, thresholds, and where each comes from.
- [`references/power-user-apps.md`](references/power-user-apps.md) — dense tools, dashboards, boards, logs, developer tools.
- [`references/rubric-template.md`](references/rubric-template.md) — a starting `USER_EXPERIENCE.md` with a "Users & problems" section.
- [`references/sources.md`](references/sources.md) — the source log behind every rule here.

## 0. Inputs
Gather before judging; say which were missing.
- **Rendered evidence**: screenshots of every changed view (before and after if possible), or a running preview you can open and use. Code-only review is a fallback; mark the verdict "low confidence" if you never saw it rendered.
- **The change**: diff or summary — what views, components, and styles changed.
- **The intent**: the item/PR goal — what problem the change is meant to solve, for whom.
- **Project rubric**: the first that exists of `USER_EXPERIENCE.md`, `docs/USER_EXPERIENCE.md`, `.ux/USER_EXPERIENCE.md`. Its rules **override** the general rubric where they conflict. Its "Users & problems" section (if any) is the main input to Phase 1.
- **Evidence about users** (if any): research notes, support tickets, issue threads, analytics, the human's own complaints. These outrank your guesses.

If there is no project rubric, say so, and propose one from [`references/rubric-template.md`](references/rubric-template.md) filled with what this review learned.

## 1. Understand the users and the problem
Write down, briefly:
- **Who**: the user types this change affects, and how often and how expertly they use it (first-time learner, daily expert, returning occasional user).
- **Situation**: where and when they meet this view, and what they were doing just before.
- **Pain points**: what is hard, slow, confusing, or risky for them today — the problem the change should fix.

Tag every statement as **evidence** (cite it: rubric line, ticket, research note, a human quote) or **assumption**. Do not present assumptions as facts. Opinions that do not come from users are assumptions to be proven (GOV.UK Service Manual). If the only source is your own inference, say so and lower confidence.

If the change has no stated problem and none can be inferred, that is itself a finding: ask what problem it solves.

## 2. Define goals, tasks, and success
- Write 1–3 **job stories**: *When \<situation\>, I want to \<motivation\>, so I can \<outcome\>.* Describe the need, not the UI ("know which items need me", not "see a red badge").
- List the **key tasks** the change touches, as concrete steps a user would take.
- Name which quality matters most here: **learnability** (rare or first-time use), **efficiency** (frequent expert use), **error prevention** (costly or irreversible actions), or **glanceability** (status at a glance). This choice changes what "good" means — dense and keyboard-driven can be right for an expert tool and wrong for a once-a-year form.
- State **success**: what a user should be able to do, notice, or avoid after this change.

## 3. Expect: decide what would serve them best
Before judging the change in detail, sketch in 2–5 bullets what a strong design for these jobs would do:
- what the user must see first, and what can wait (progressive disclosure);
- which familiar pattern fits (users expect the product to work like the products they already use);
- what the primary action is, and how the user knows it worked;
- what goes wrong most often, and how the design prevents or recovers from it.

This is a yardstick, not a redesign. Writing it first keeps the review anchored to the user's goals instead of to whatever the change happens to show. If the change takes a different approach that serves the jobs as well, that is fine — note it and move on.

## 4. Walk through the change
For each key task, step through the rendered change (open the preview and click if you can). At each step ask the four walkthrough questions (details in [`references/methods.md`](references/methods.md)):
1. Will the user try to do the right thing here — do they know this step is needed?
2. Will they **notice** the control or information that lets them?
3. Will they **understand** it is the right one — does its label and look match what they want?
4. After acting, will they **see** that it worked and that they are closer to the goal?

Any "no" is a finding. Also compare against Phase 3: what does the change do that the yardstick says it should not, and what does it leave out? Check before/after: did any existing task get harder, slower, or noisier?

Look at the states the user will actually meet: empty, loading, error, long content, narrow width, dark mode if supported. For an AI feature, check the [AI features rules](../ui-craft/SKILL.md#ai-features) in `ui-craft`.

Then look at how the first screen spends its height. Generated UI often fails in three ways here, so flag each one that gets in the way of the task you named in Phase 2:
- **Bloated top summary.** A card at the top takes a large share of the viewport with a multi-line explanation, inline code, or helper copy beside the main action, where one line, the key metadata, and the action would do.
- **Wordy rows.** Explanatory sublabels, redundant type tags, or facets left expanded turn each row into two or more lines. Where the task is scanning, rows should stay single-line, with detail one drill-in away.
- **Core content below the fold.** Verbose headers, padded cards, or tall rows push the content the user came to decide on or act on (a stack trace, an activity feed, the list itself) off the first screen.

Then check two things beyond task success:
- **Delight:** does the rendered experience feel genuinely smooth, responsive, and rewarding, not just usable and bug-free?
- **Feeling:** what is the user left feeling after each key view, especially one they check often or that carries worry (money, health, deadlines)? The true state should reassure or point to one action, not read as failure or judgment: reassuring fact first when true, numbers given fair context, alarm only for real problems, bad news paired with a fix. Never by hiding or softening the truth (area 12).
- **Return pull:** does the change strengthen, undermine, or leave alone the return pull named in the discovery brief (`product/discovery/brief.md`), if one exists? Return mechanics must stay honest, not manipulative (area 12).

All three come from the rrstack repo, [product UX pillars](https://github.com/scraymondjr/rrstack/blob/main/brain/principles/product-ux-pillars.md).

## 5. Sanity-check with heuristics
Score each area **pass / concern / fail**, only for areas the change touches. Definitions, thresholds, and sources are in [`references/heuristics.md`](references/heuristics.md).

| # | Area | Pass looks like |
|---|---|---|
| 1 | **Purpose** | Each changed view's main job is obvious within seconds; the most important information or action is the most prominent. |
| 2 | **Noise** | Nothing on screen the user doesn't need for the current task; secondary detail is one step away. Not "less is more": everything the task needs is still there. |
| 3 | **Hierarchy** | One clear primary action per view; size, weight and color rank importance; related things grouped, unrelated things separated by space. |
| 4 | **Consistency** | Same thing looks and behaves the same everywhere in the product, and follows common conventions from other products. New patterns only when the old one can't work. |
| 5 | **Density & layout** | Density fits the user and task (see Phase 2); readable size; aligned to a spacing scale; no horizontal scroll; works at narrow widths. |
| 6 | **Language** | Words the user uses, not internal jargon; labels specific to the goal ("Accept & merge", not "Submit"); IDs always shown with a human label. |
| 7 | **States** | Empty, loading, error, and long-content states are designed. Errors say what happened and what to do. |
| 8 | **Feedback & status** | Every action gives visible feedback quickly; the system shows what it is doing; long waits show progress and can be cancelled. |
| 9 | **Control & error prevention** | Risky actions are prevented, confirmed, or undoable; the user can always get back (Esc, close, Back). |
| 10 | **Recognition & efficiency** | Options and needed information are visible, not remembered from elsewhere; frequent actions have shortcuts for experts without hiding the main path. |
| 11 | **Accessibility** | Text contrast ≥ 4.5:1 (3:1 for large text and UI parts), visible focus, keyboard reachable, meaning not by color alone, targets ≥ 24×24 CSS px (aim for 44 on touch and primary actions). |
| 12 | **Honest design** | No manipulative patterns: no preselected opt-ins, trick wording, hidden costs, confirmshaming, or obstruction. |
| 13 | **Cost of the change** | No new control, badge, or panel where an existing one could be reused or where removal would solve it better. Net UI surface shrinks or stays flat unless the jobs need more. |

A heuristic violation is a **candidate** problem, not a proven one. Keep it only if you can say how it hurts a user in the Phase 1–2 situation. Some violations are deliberate, sensible trade-offs; say so instead of flagging them.

## 6. Findings, severity, and verdict

### Findings
Each finding:
- **Severity** (see below).
- **Where**: view + element, citing the screenshot or preview step.
- **Who/task**: which user and job story or task it hurts.
- **Rule**: walkthrough question, heuristic area #, or project rule.
- **Fix**: concrete and small. Prefer removing or merging over adding.

Also note 1–3 **strengths** worth keeping, so a later change does not remove them.

Don't report taste. Every finding needs a user impact *and* a reason (job, walkthrough failure, heuristic, project rule, or evidence). "I'd do it differently" is not a finding. Don't redesign beyond the change's scope; note bigger issues once under "Beyond scope".

### Severity
Rate by **frequency** (how many users, how often) × **impact** (how hard to get past) × **persistence** (does it keep hurting after the user learns it):
- `blocker`: users will be blocked, misled into a wrong or harmful result, or lose work; or a project rule marked *must* is broken; or a key task fails a walkthrough step.
- `major`: a key task gets noticeably slower, harder, or more error-prone, or a frequent annoyance that persists.
- `minor`: polish — rare, easy to get past, or cosmetic.

A single reviewer's severity ratings are unreliable (Nielsen). When unsure between two levels, say so in the finding.

### What only users can settle
Expert review finds many problems but misses others, and some of what it flags will not bother real users. List under **Validate with users** any finding or assumption that depends on how real people behave (domain knowledge, mental models, new interaction patterns, whether the problem is real at all). Suggest the smallest check: watch 3–5 representative users try the key task.

### Verdict (output)
```
UX verdict: approve | approve with nits | changes requested   (confidence: high | low)
Seen: <screens/preview reviewed>   Project rubric: <path or none>
Summary: <one sentence>
Users & jobs: <who, and the 1–3 job stories this was judged against; mark assumptions>
Delight, feeling & return pull: <one line each; return pull: strengthens | undermines | no effect | n/a (no brief)>
Findings: <table: severity · where · who/task · rule · fix>
Strengths: <1–3 bullets>
Validate with users: <optional, ≤3 bullets>
Beyond scope: <optional, ≤3 bullets>
Rubric gaps: <rules or user facts you wished the project rubric had — candidates to add>
```
`changes requested` if any blocker, or ≥3 majors. Otherwise approve (with nits if minors).

Confidence is `low` if you never saw the change rendered, or if the users and jobs in Phase 1–2 are mostly assumptions.

## 7. Growing the rubric
The project rubric is meant to be tuned. It should hold two kinds of knowledge:
- **Users & problems**: who uses the product, their situations, their main jobs, and known pain points, each with its source. Fill this from research, tickets, and the human's corrections. It is the main input to Phase 1, and it saves every later review from guessing.
- **Rules**: one-line UX rules, each with the example that prompted it, under Must / Should / Could.

When the human overrules or corrects a UX judgment, or a "Rubric gaps" item keeps recurring, propose a one-line addition to the project's USER_EXPERIENCE.md — a user fact under "Users & problems" or a rule under the right section. Mark user facts that are still assumptions, and replace them when evidence arrives. General, cross-project lessons go back into this skill. See [`references/rubric-template.md`](references/rubric-template.md).
