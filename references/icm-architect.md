---
title: ICM Architect (Interpretable Context Methodology)
url: https://github.com/RinDig/icm-architect
commit: 8bc2f5610d3843b3ffa31a142effe6b6337fef3c
license: https://github.com/RinDig/icm-architect/blob/8bc2f5610d3843b3ffa31a142effe6b6337fef3c/LICENSE
author: Jake Van Clief
saved: 2026-12-20
tags: context-engineering, folder-architecture, agent-workflows
related_skills:
---

# ICM Architect (Interpretable Context Methodology)

Jake Van Clief. Agent skill at [RinDig/icm-architect](https://github.com/RinDig/icm-architect/tree/8bc2f5610d3843b3ffa31a142effe6b6337fef3c). Follows "Folder Structure as Agent Architecture" (Van Clief & McDermott, arXiv:2603.16021). The commit was added later: it is the latest one on the day this note was saved.

## Summary

- ICM treats folder layout as the agent's architecture. A root `AGENTS.md` stays under about 60 lines and only routes. Numbered `stages/NN_*/output/` folders carry sequence. Each working folder has a `CONTEXT.md` contract with Inputs, Process, Outputs, and Check. Generated `_index.md` files list what is there. The aim is sequential, human-checked knowledge work without orchestration code.
- The skill has two interactive modes. Build interviews the owner, then scaffolds a pipeline. Restructure audits a workspace, maps what points at each file, and moves files only after an approval gate.
- Best fit is a repeating knowledge pipeline a person still checks: content production, lecture material, or a messy vault. A code repo that already uses `product/` or `AGENTS.md` is a poor fit.
- Review notes: the skill is interactive by design, so it is not hands-off. Auto-triggers are weak or noisy. Contract and index files drift unless CI keeps them honest. The bundled scripts had open issues: a missing root could still pass the link check, and the checker followed symlinks.
- Two ideas worth keeping. The walk test: a cold agent with no memory should answer where it is and where to go from the entry file plus at most two reads. The pre-move reference audit: before restructuring, find every pointer to each path, including consumers outside the tree, and check for case-insensitive rename collisions on macOS.

## How we use it

We skip installing it as a skill in `core/skills/` (it overlaps `product-model`, `multi-agent-build`, and `brain/`) and keep the cold-agent walk test and pre-move reference audit as checks when organizing `rrstack` or restructuring workspaces.
