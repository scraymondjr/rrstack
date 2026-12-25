---
type: principle
title: Acyclic layered dependencies
status: active
tags:
  - architecture
  - dependencies
  - layers
sources:
  - "[[sources/tantaman-package-layer-graph]]"
related:
  - "[[patterns/verification-ladder-and-banned-patterns]]"
  - "[[patterns/three-zone-autonomous-codebase]]"
  - "[[principles/dependencies-as-first-class-risks]]"
---

# Acyclic layered dependencies

Good code and architecture adheres to an acyclic dependency graph. Dependencies form a DAG and point one way, toward more foundational (lower) layers.

## Why it matters

- A module can be understood, tested, replaced, and built with only what is beneath it, or permitted beside it.
- Blast radius is readable from the graph.
- A cycle makes its members effectively one module.
- Agents add whatever import makes the task pass, so structure decays quickly unless something checks it.

## Two rules, both checked

1. No layer inversion: no package imports from a higher layer.
2. No cycles anywhere.

The first does not imply the second. A graph that allows same-layer edges can have no upward edge and still hold a cycle inside one layer.

```mermaid
flowchart TB
  app["Layer 2: app"]
  domain["Layer 1: domain"]
  base["Layer 0: foundations"]
  app --> domain
  domain --> base
  base -. "forbidden: upward edge" .-> app
  linkStyle 2 stroke:red,color:red
```

Arrows point from the importer to what it imports.

## Practice

- Generate the graph from real imports instead of drawing it by hand.
- Assign each package a layer.
- Review the graph before the code. To keep LLM-written code from becoming spaghetti, have the model generate the layered package graph and iterate until the dependencies and layering make sense.
- Fail CI on an inversion or a cycle.
- Fix a cycle by extracting the shared part downward, or by inverting the dependency through an interface owned by the lower layer. Do not add an exception.

## Example checkers

- [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) (JS/TS): a `circular` condition supports a `no-circular` rule, and forbidden `from`/`to` path rules express layer direction.
- [Import Linter](https://import-linter.readthedocs.io/) (Python): a `layers` contract lets higher layers depend on lower ones but not the reverse, and may allow siblings in one layer to import each other. An `acyclic_siblings` contract forbids cycles between siblings.

The layering technique comes from Matt (@tantaman). Source: [[sources/tantaman-package-layer-graph]].

Related: [[patterns/verification-ladder-and-banned-patterns]], [[patterns/three-zone-autonomous-codebase]], and [[principles/dependencies-as-first-class-risks]] (that page is about project and team dependencies, not code imports).

---

## Timeline

- **2026-12-22:** Seeded the acyclic-graph principle, with the package layer graph technique from Matt (@tantaman).
