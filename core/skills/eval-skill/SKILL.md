---
name: eval-skill
description: >
  Use when evaluating a skill or a change to a skill with blind runs, an A/A noise
  floor, swapped-order A/B comparisons, and a held-out test set to decide whether to
  promote, trim, or reject the change.
---

# Eval Skill

Evaluate a skill (or a proposed change to it) before promoting it.

## Workflow

1. **Preregister.** Decide what the skill is for and how to tell it worked. Define arms: `control` (baseline), the candidate change, leave-one-out ablations where useful, a no-skill placebo, and an `aa` arm (control against itself for the noise floor). Pick realistic tasks (including at least one where the skill could overreach) and split them into `dev` and `heldout`. Use code-based graders where possible and a short pass/fail + weighted rubric for the rest. Freeze the plan before running.
2. **Isolate.** Run each trial in a clean sandbox: no project instructions, no sibling arms, nothing that says eval, test, or judge. Stub real side effects.
3. **Run** every arm on every task, `k >= 2` trials.
4. **Grade** the outcome with code first, then blind model graders — ideally from at least two model families — plus swapped-order pairwise A/B checks (`(A, B)` and `(B, A)`) to catch position bias. When only one model family CLI is installed, still run blind grading and swapped-order A/B and note the single-family limitation. Calibrate graders on a few human labels; when graders disagree, fix the rubric before changing the skill.
5. **Read** the transcripts. Confirm each trial followed its arm; failed trials count against it (intention-to-treat).
6. **Improve** on `dev` only. Turn failure patterns into a new variant as general principles rather than task-specific patches. Stop when the paired gain over control is inside the A/A gap.
7. **Report** `heldout` results once: the paired difference from control with a 95% CI, `pass^k`, swapped A/B consistency, and word/token cost. Recommend promote, trim, or reject, with blind before/after pairs for review. Save the suite as a regression eval to rerun on new models. If no-skill ties control, propose deleting the skill.

## Bundled Harness

For text-output skills, `scripts/run.sh` and `scripts/score.py` provide a ready harness (see file headers for usage):

- `scripts/run.sh <eval-dir> [set]` — runs isolated generations and blind single-response rubric grading, auto-detecting installed judge CLIs (`claude`, `codex`, `grok`).
- `scripts/run.sh <eval-dir> ab <armA> <armB> [set]` — runs blind pairwise A/B grading in both `AB` and `BA` orders to detect position bias.
- `scripts/score.py <eval-dir> [--set heldout] [--ab <armA> <armB>] [--pairs <control> <arm>] [--notes <arm>]` — prints paired 95% CIs, A/A noise floor verdicts, `pass^k`, length bias, and swapped A/B consistency.

## Attribution

Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) at commit `46dcafc` (`46dcafce7ec7a8a0ba3524a4647b370661a09465`). [MIT License at that commit](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc. See [LICENSE](LICENSE). Improved for safety and portability: `run.sh` now execs with bash, dropped `--dangerously-skip-permissions`, auto-detects installed judge CLIs, validates judge JSON strictly, and adds swapped-order `--ab` mode; `score.py` edge cases were fixed.
