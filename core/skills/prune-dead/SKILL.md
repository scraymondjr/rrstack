---
name: prune-dead
description: >
  Use when deleting code, dependencies, flags, helpers, config, assets, and
  strings that have no live path from a real entry point. Also use when asked
  to prune dead code or run /prune-dead.
---

Find and delete everything in this codebase that has no live path from a real entry point. That covers dead code, unused dependencies, flags that never change, duplicate helpers, and unused config, assets and strings. Aim for a big cut, at least 15% of the code. Find what's dead with whole-program reachability analysis, the way a linker drops unused code. Prove that behavior didn't change by recording the test and output results before you start and checking they still match after each deletion. Finish with a before/after table of lines, files, dependencies and build size, and a list of anything that looks dead but has to stay, with the reason for each. If you can't reach 15%, say why and give the number you actually reached.

## Attribution

Adapted from [sorrycc/skills](https://github.com/sorrycc/skills/tree/46dcafce7ec7a8a0ba3524a4647b370661a09465) at commit `46dcafc` (`46dcafce7ec7a8a0ba3524a4647b370661a09465`). [MIT License at that commit](https://github.com/sorrycc/skills/blob/46dcafce7ec7a8a0ba3524a4647b370661a09465/LICENSE), Copyright (c) 2026 sorrycc. See [LICENSE](LICENSE). Frontmatter was updated for rrstack: the description now says when to load the skill, and `disable-model-invocation` was removed so the skill can auto-trigger.
