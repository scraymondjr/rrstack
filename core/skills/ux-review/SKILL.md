---
name: ux-review
description: Review a UI change for user-experience quality — clarity, noise, hierarchy, consistency, and fit with the project's own UX rules. Use when reviewing a PR, branch, or work item that changes UI; when asked for a "UX review", "design review", or "is this UI sloppy"; or as a review gate for front-end changes. Judges the rendered result (screenshots, a running preview), not just the code. Reads the project's USER_EXPERIENCE.md if present.
---

# UX review

Judge what the user will **see and do**, not the code. A change can be correct and still make the product worse; this review catches that.

## 1. Inputs
Gather before judging; say which were missing.
- **Rendered evidence**: screenshots of every changed view (before and after if possible), or a running preview you can open. Code-only review is a fallback; mark the verdict "low confidence" if you never saw it rendered.
- **The change**: diff or summary — what views, components, and styles changed.
- **The intent**: the item/PR goal — what problem the UI change is meant to solve.
- **Project rubric**: the first that exists of `USER_EXPERIENCE.md`, `docs/USER_EXPERIENCE.md`, `.ux/USER_EXPERIENCE.md`. Its rules **override** the general rubric where they conflict. If none exists, say so and suggest creating one from this review's findings.

## 2. General rubric
Score each area **pass / concern / fail**. Only areas the change touches.

| # | Area | Pass looks like |
|---|---|---|
| 1 | **Purpose** | Each changed view's main job is obvious within 5 seconds; the most important information or action is the most prominent. |
| 2 | **Noise** | Nothing on screen that the user doesn't need for the current task. Secondary detail is collapsed, on hover, or one click away. No raw dumps (logs, JSON, IDs) as default content. |
| 3 | **Hierarchy** | One clear primary action per view; size, weight and color rank importance; related things grouped, unrelated things separated by space, not borders everywhere. |
| 4 | **Consistency** | Same thing looks and behaves the same everywhere (buttons, badges, status colors, spacing, wording, close/escape behavior). New patterns only when the old one can't work. |
| 5 | **Density & layout** | Comfortable reading size; aligned to a spacing scale; no cramped rows or wasted half-screens; no horizontal scroll; works at narrow widths. |
| 6 | **Language** | Labels are short, plain, and specific to the user's goal ("Accept & merge", not "Submit"). No internal jargon or unexplained abbreviations; IDs always shown with a human label. |
| 7 | **States** | Empty, loading, error, and long-content states are designed, not accidental. Errors say what happened and what to do. |
| 8 | **Feedback & control** | Every action gives visible feedback; destructive actions confirm or are undoable; the user can always get back (Esc, close, Back). |
| 9 | **Accessibility** | Text contrast ≥ 4.5:1, focus visible, keyboard reachable, not color-only meaning, hit targets ≥ 32px. Dark mode (if supported) is legible. |
| 10 | **Cost of the change** | The change doesn't add a control, badge, or panel where an existing one could be reused or where removal would solve it better. Net UI surface should shrink or stay flat unless the feature needs it. |

## 3. Findings
Each finding:
- **Severity**: `blocker` (users will be confused, misled, or blocked; or breaks a project rule marked must) · `major` (noticeably noisier, inconsistent, or harder) · `minor` (polish).
- **Where**: view + element, citing the screenshot.
- **Rubric**: general area # or project rule.
- **Fix**: concrete and small. Prefer removing or merging over adding.

Don't report taste without a rubric reason. Don't redesign beyond the change's scope; note bigger issues once under "Beyond scope".

## 4. Verdict (output)
```
UX verdict: approve | approve with nits | changes requested   (confidence: high | low)
Seen: <screens/preview reviewed>   Project rubric: <path or none>
Summary: <one sentence>
Findings: <table: severity · where · rule · fix>
Beyond scope: <optional, ≤3 bullets>
Rubric gaps: <rules you wished the project rubric had — candidates to add>
```
`changes requested` if any blocker, or ≥3 majors. Otherwise approve (with nits if minors).

## 5. Growing the rubric
The rubric is meant to be tuned. When the human overrules or corrects a UX judgment, or a "Rubric gaps" item keeps recurring, propose a one-line rule for the project's USER_EXPERIENCE.md (with the example that prompted it). General, cross-project lessons go back into this skill.
