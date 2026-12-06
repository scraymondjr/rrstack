# Heuristics (sanity-check layer)

The 13 areas in `SKILL.md` §5, what each means, and where it comes from. Source tags like [S2] point to `sources.md`. N# = Nielsen heuristic number [S2]; Sh = Shneiderman golden rules [S26]; No = Norman principles [S16].

Heuristics are broad rules of thumb [S2]. Use them after the walkthrough, to catch what it missed — not as the review itself.

| # | Area | Meaning | Grounding |
|---|---|---|---|
| 1 | Purpose | The view's job and its most important item are obvious. Whatever is on the first screen signals importance to users [S27]. | No (discoverability, conceptual model); N8 |
| 2 | Noise | Leave out irrelevant or rarely needed information; each extra element competes with what matters. Minimalist ≠ less content: a minimal design contains *all necessary* elements, and removing needed ones hurts as much as clutter [S28]. | N8; progressive disclosure [S27] |
| 3 | Hierarchy | One primary action; visual weight ranks importance; grouping by proximity. Make critical items salient, often by removing decoration rather than adding emphasis [S29]. | N8; complex-app guideline 8 [S29] |
| 4 | Consistency | Internal consistency (same thing, same look and behavior across the product) and external consistency (follow conventions users know from other products — Jakob's law) [S30][S31]. "Consistent, not uniform": reuse patterns but stay free to improve them [S32]. | N4; Sh1 |
| 5 | Density & layout | Density should match the user and task (see `power-user-apps.md`). Readable text, aligned spacing, no horizontal scroll, works narrow. | N8; complex apps [S29][S33] |
| 6 | Language | Words and concepts users know, not internal jargon [S2]. Labels carry the most "information scent": short, specific, understandable on their own; avoid "More", "Submit" [S34]. | N2; information scent [S34] |
| 7 | States | Empty states say whether data is loading, absent, or filtered out, and give a direct way to start; never show "no records" before loading finishes [S35]. Errors in plain language, pinpoint the problem, suggest a fix [S2]. | N9; N1 |
| 8 | Feedback & status | Timely feedback about what is happening [S2]. Response limits: 0.1 s feels instant, 1 s keeps flow, >1 s show busy, >10 s show progress and allow cancel [S36]. | N1; Sh3; No (feedback) |
| 9 | Control & error prevention | Prevent error-prone conditions, confirm risky actions, offer undo and a clear way out [S2][S26]. | N3, N5; Sh5, Sh6 |
| 10 | Recognition & efficiency | Keep options and needed information visible rather than remembered [S2]. Accelerators (shortcuts) for experts that novices need not see [S2][S33]. | N6, N7; Sh8 |
| 11 | Accessibility | WCAG 2.2 AA: text contrast 4.5:1, large text 3:1 (1.4.3); UI component contrast 3:1 (1.4.11); not color alone (1.4.1); all functions by keyboard (2.1.1); visible focus (2.4.7); target size ≥ 24×24 CSS px (2.5.8, AA), 44×44 for AAA (2.5.5) [S37][S38]. Guidelines are necessary, not sufficient: conforming sites still have problems real users hit [S39]. | WCAG 2.2; GOV.UK "this is for everyone" [S32] |
| 12 | Honest design | No deceptive patterns: sneaking, preselection, trick wording, hidden costs, confirmshaming, obstruction, nagging, fake urgency/scarcity [S40]. | deceptive.design [S40] |
| 13 | Cost of change | Do the hard work to make it simple; do less [S32]. Prefer reuse or removal to adding UI surface. Complexity can't be removed, only moved (Tesler) — make sure it moves away from the user [S31]. | GOV.UK principles [S32]; Laws of UX [S31] |

## Changes from v1
- v1 "Feedback & control" split into **Feedback & status** (#8) and **Control & error prevention** (#9): Nielsen treats visibility of status, user control, and error prevention as separate heuristics [S2].
- Added **Recognition & efficiency** (#10): Nielsen 6 and 7 were missing; efficiency is the top quality for frequently used tools [S11][S33].
- Added **Honest design** (#12): dark patterns are a recognised class of UX harm not covered by usability heuristics [S40].
- **Accessibility** thresholds now match WCAG 2.2: v1's "hit targets ≥ 32px" was not a standard value; the AA floor is 24×24 CSS px, with 44 the enhanced level [S38]. Added 3:1 for large text and UI components [S37].
- **Noise** now warns against removing needed elements [S28]; **Density** now depends on the user and task instead of one comfort standard [S29][S33].
- v1 #1, #3, #4, #6, #7, #13 (cost of change) kept, with sources added.

## Laws worth knowing (use as reasons, not rules)
From Laws of UX [S31]: Hick's law (more and more complex choices take longer to decide), Fitts's law (target time depends on distance and size), Jakob's law (users expect your product to work like others), Miller's law (working memory is limited), Doherty threshold (responses under ~400 ms keep users productive), aesthetic-usability effect (attractive designs are *perceived* as easier — so do not mistake polish for usability).
