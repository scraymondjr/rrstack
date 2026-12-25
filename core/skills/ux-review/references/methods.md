# Methods

How-tos for the phases in `SKILL.md`. Source tags like [S3] point to `sources.md`.

## Why understanding comes first
- Usability is defined relative to *specified users, goals, and context of use* [S1]. Without those, "is this usable?" has no answer.
- A design that solves the wrong problem fails however good its UI is [S10]. Usability testing shows whether people *can* use a product, not whether it is the right thing [S6].
- Utility + usability = usefulness: an easy screen that does not do the job is worthless [S11].
- Professional process puts problem discovery before solutions: Double Diamond's first diamond (discover, define) [S7]; GOV.UK "start with user needs" [S8][S9].

## Job stories (Phase 2)
Format: *When \<situation\>, I want to \<motivation\>, so I can \<outcome\>* [S12].
- Start from the situation, not a persona; describe motivation, not implementation [S12].
- Write needs as the user would say them, based on evidence, and describe the problem, not a solution ("needs a reminder", not "needs an email") [S9].
- Personas and jobs are complementary: jobs give the need, user types give who weighs which need [S13].

## Assumptions vs evidence (Phase 1)
- Treat opinions that do not come from users as assumptions to be proven [S9].
- Assumption-based ("proto") personas are acceptable for alignment if treated as hypotheses to test; untested, they become an echo chamber [S14].
- In the review output, mark every user fact as evidence (with source) or assumption.

## Choosing the quality that matters (Phase 2)
The five usability components — learnability, efficiency, memorability, errors, satisfaction — trade off; which matters most depends on the product (once-a-year form: learnability; all-day tool: efficiency) [S11].

## Cognitive walkthrough (Phase 4)
Inputs: a user type, tasks defined in advance, and the correct action sequence [S15]. At each step:
1. Will the user try to achieve the right result?
2. Will they notice the correct action is available?
3. Will they associate the action with what they want?
4. After acting, will they see progress toward the goal?

Any "no" fails the step. Walkthroughs focus on learnability of specific tasks and are best for new or unusual flows; for standard, familiar patterns they add little [S15]. The questions map to Norman's gulfs: questions 1–3 are the gulf of execution, question 4 the gulf of evaluation [S16][S17].

## Heuristic evaluation (Phase 5)
- Heuristics are broad rules of thumb, not specific guidelines [S2].
- One evaluator finds only part of the problems (about 42% of major and 32% of minor ones on average); 3–5 independent evaluators are recommended [S3][S4].
- A violation is not always a real problem; some are reasonable trade-offs (e.g. a hidden menu on mobile) [S3].
- Heuristic evaluation and user testing find fairly distinct sets of problems; use both [S4].
- Inspection methods report some problems users never hit (false positives) [S18].

## Severity (Phase 6)
Nielsen rates severity from frequency, impact, persistence (and market impact) on a 0–4 scale: 0 not a problem, 1 cosmetic, 2 minor, 3 major, 4 catastrophe [S5]. The skill maps 4 → `blocker`, 3 → `major`, 1–2 → `minor`. Single-evaluator ratings are "too unreliable to be trusted"; averaging three evaluators is good enough for most purposes [S5].

## Critique without taste (Phase 6)
- Agree the goals (users, pain points, tasks) first; without them feedback is subjective [S19].
- Phrase critique as impact on a goal: not "this page is busy" but "if the goal is to register quickly, this draws attention from the main task" [S19].
- An expert review lists strengths, problems tied to where they occur and the principle they break, severity, and a recommendation; opinions are not grounds for a problem [S20].

## Limits of expert review (and when to escalate)
- Expert review misses problems that need domain knowledge or appear only with real users [S4][S20]; no designer or AI reliably predicts behavior without observing people [S21].
- Evaluators disagree a lot: two evaluators using the same method often share well under half their problems (the "evaluator effect") [S22].
- LLM reviewers: GPT-4 found heuristic violations with useful accuracy and was good at subtle errors and text, but its value dropped on already-improved designs; human and model reviews are complementary [S23]. Model critique quality varies a lot by model and product surface, and grounding in real interaction matters [S24].
- Escalate to user testing when the finding depends on domain knowledge, mental models, a new interaction pattern, or whether the problem exists at all. 5 users per distinct user group per round finds most problems; several small rounds beat one big one [S25].
