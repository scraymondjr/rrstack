---
name: project-diagrams
description: >
  Use without being asked for a diagram when modeling or explaining a
  product, planning a feature or use case before building it, or closing a
  milestone. Picks which product pictures the work needs (product map,
  coverage grid, lifecycle, who-can-do-what, screen flow, example map, agent
  limits), often none, and ties every box to evidence. Also use when creating,
  updating, or checking a project's living diagrams: architecture,
  infrastructure, and product map, or deciding which diagrams are worth
  keeping. If the user names a diagram, draw that one. For a drawing that is
  not about a product's behavior or status, use diagram-design.
---

# Project diagrams

This skill decides what to draw, what counts as true, and when to redraw. [diagram-design](../diagram-design/SKILL.md) has the diagram types. There are two jobs:

| Job | When | Do |
| --- | --- | --- |
| **A. Keep the living set** | The user asks for it, or the repo already keeps one and a trigger fires or a milestone closes | Follow the rest of this file |
| **B. Picture a product or feature now** | You model or explain a product, or are about to build a feature | Open [references/more-diagrams.md](references/more-diagrams.md) and follow its pick rule. Often the answer is none |

Job B:

- **Read the reference before you reply.** It holds the pick rule and the table. Picking from memory gets it wrong. When it picks a picture, draw it. A table of facts or tags is not a substitute.
- **It goes in the reply**, as a table or whatever form [visual-first](../visual-first/SKILL.md) picks for where you are. Use diagram-design for a finished file.
- **It never starts job A.** Do not create the core set or a `product/diagrams/` folder.
- **The [legend](#one-status-legend) and its evidence rules apply.** Name the source files under the picture. List unknowns there too, since there is no index.
- **Save one to the repo only when** the user asks and it passes the four keep checks in the reference. Put it in the repo's existing diagram folder with an index row. If there is no such folder, ask where.

## The core set

Job A keeps a small set of diagrams that lets anyone see, at a glance, what a product is today and where it is going. They are part of the project, like tests: each has a source of truth and a reason to change.

Every project that keeps the set has all three.

| Diagram | Answers | Shows | diagram-design type |
| --- | --- | --- | --- |
| `architecture` | What are the main parts, and who uses them? | People, main parts, external services. Plain names a non-specialist can read | Architecture |
| `infrastructure` | Where does it run, and how does a change get there? | Environments, networks and trust boundaries, data stores, where secrets live, external services, deploy path | Deployment |
| `product-map` | What can users do now, next, and later? | User-visible capabilities, one map per main kind of user | Story map, with bands `Now`, `Next`, `Later` and the cut line under `Now`. The band says when users get it and the tag says how built it is, so a partly built item sits in the band of the milestone that finishes it, usually `Next`, tagged `PART` |

**When one barely applies**, keep it tiny or skip it on the record. A library or CLI still has infrastructure: source repo, CI, package registry, the user's machine. Three or four boxes is enough. If even that adds nothing, list it in the index under Skipped with the reason and what would bring it back. Never leave it out silently.

Two type rules to relax. On the story map, leave out the walking-skeleton row and the risk card, and keep the tag on each card. On the deployment diagram, give a version only where one is recorded.

## One status legend

Put a word tag on every box and card, with the same meanings on every diagram. The legend lists the tags that diagram uses. The tag carries the meaning. Border and color only repeat it, because diagram types already use dashes for zones and async paths.

| Tag | Border | Meaning | Needs |
| --- | --- | --- | --- |
| `NOW` | solid | Exists | Code, config, a running system, or product-model `done` or `verified` |
| `PART` | solid, tinted tag | Cannot do its main job yet. Say what is missing | The same evidence for the built part, or product-model `building` |
| `NEXT` | dashed | Planned in the current milestone | The milestone or recorded decision |
| `LATER` | dotted | Planned after the current milestone | A later milestone or recorded decision |
| `GOING` | solid, name struck through | Exists, and a decision removes it | Evidence that it exists, and the decision |
| `?` | dashed, "unknown" in the box | Nobody has recorded this | An entry under Unknowns in the index |

- A part that works today is `NOW` even if more is coming to it. Note the additions inside the box ("payments: later").
- When something exists but its host, vendor, or location is unrecorded, keep `NOW` and write "unknown" for that detail. Put it in a zone named "Hosting: unknown" rather than guessing one.
- A line takes the later status of its two ends, in the order `NOW`, `PART`, `NEXT`, `LATER`. A line to a `GOING` or `?` box takes that box's tag; if it has both, `GOING` wins. Tag a line only when it differs from that.
- An idea on a backlog is not a decision. Leave it off the picture and list it as "not decided".
- A mock, a plan, or a README claim is not evidence that something exists. Neither is `product/technical/`: those files can describe planned parts in the present tense, so take the status from the use case and claim no more than its notes do.

## Establish the destination first

Do this before drawing the core set or a whole product. **The current setup is not the destination unless a decision says so.** An app that runs on one laptop today may be headed for hosting, or may not.

1. Ask which branch or repo holds the newest state, unless the user has said. If you cannot get an answer, use this checkout and name its branch.
2. List every planning document: plan, roadmap, status, launch checklist, to-do. Read each one, or name it as not checked and say why. Verified use cases do not mean the product is finished.
3. Read the other recorded decisions: milestones, decision records, `product/discovery/` ([product-discovery](../product-discovery/SKILL.md)), specs, and the README's stated goals.
4. Decided work that is not built goes on the map as `NEXT` or `LATER`, even when no use case covers it. Undecided ideas stay off the map, listed as "not decided".
5. Write one or two sentences, in the index for job A: where this is going, and which file says so.
6. If the destination is missing, or sources disagree, ask the user. Name the gap or the two conflicting sources.
7. If you cannot get an answer, draw what is known, mark the rest `?`, and list the question under Unknowns. Do not fill it with a likely choice.

A decision the user gives you in chat must be written into the repo's decision or roadmap file before a diagram cites it.

## Where it lives

Use `product/diagrams/`, or the repo's existing diagram folder if it has one.

```text
product/diagrams/
  README.md            index, from templates/index.md
  architecture.html
  infrastructure.html
  product-map.html
```

- **Stable paths.** Edit files in place. No dates or versions in filenames; git has the history.
- **On each diagram:** title, as-of date, legend, and source files in the footer. "As of" means the last date it was checked against reality.
- **Format:** diagram-design HTML by default. If the user or repo prefers another format (Mermaid, Excalidraw, draw.io), use it and keep the same names, tags, and rules.
- **Over the size budget:** merge `LATER` items into fewer boxes first. If it still does not fit, split by environment or by kind of user and list each file in the index.
- **Public repos:** no real hostnames, account IDs, or secret values. Name where a secret is kept, never the secret.

## Procedures

### Create the set

1. Establish the destination.
2. List what exists from code, config, deploy files, and product-model status. Note the file that proves each item.
3. List what is planned from milestones and decisions. Give each item a tag.
4. Draw the three core diagrams.
5. Use [references/more-diagrams.md](references/more-diagrams.md) to decide whether any other diagram earns a place: match its table, then apply the four keep checks. Often none does.
6. Copy [templates/index.md](templates/index.md) to `README.md` in the diagram folder and fill it in.
7. Add diagram changes to every milestone (below). Finished ones get `no change`.
8. Run the check, then show the user the diagrams and the Unknowns.

### Update

Run this when an index trigger fires, or when the code, config, or a decision contradicts a diagram.

1. Read the index and find the diagrams whose trigger fired.
2. Re-read their sources. Edit only the boxes, lines, and tags that changed. Keep the layout so a reader can spot the difference.
3. Update the as-of date and sources on the diagram and in the index. If nothing changed, update only the date.
4. If a planned change moved, update the milestone's diagram changes too.
5. Run the check on what you touched.

### Close a milestone

1. Read the milestone's diagram changes.
2. Check each one against code, config, or the running system, not against the plan. If it did not happen, the milestone is not complete: finish it, or have the user move it to another milestone.
3. Make the updates. Also look for changes nobody listed, including where the milestone says `no change`.
4. Retag for the new current milestone: finished items become `NOW`, removed items disappear, and that milestone's `LATER` items become `NEXT`. This is routine and does not need listing in the milestone.
5. Confirm the next milestone states its diagram changes.
6. Run the check on all diagrams.

**The milestone is not complete until these steps are done.**

### The check

- [ ] Every `NOW` and `PART` has evidence you opened. Every `NEXT`, `LATER`, and `GOING` has a decision you can point to.
- [ ] The diagrams agree with each other. A part on `architecture` runs somewhere on `infrastructure`.
- [ ] A reader can tell today from planned in grayscale.
- [ ] Each unknown on a diagram is in the index, and each core diagram is either present or under Skipped.
- [ ] Every milestone states its change for each core diagram.

## Milestones state their diagram changes

Each milestone says up front what will be different in each core diagram when it is complete, or `no change`. Write the change, not the task: "add hosted database, remove local file store", not "update diagram".

**With [product-model](../product-model/SKILL.md)**, use `diagram_updates` in `product/milestones.md`. The key is `product_map`, with an underscore:

```yaml
    diagram_updates:
      architecture: no change
      infrastructure: add hosted database, remove local file store
      product_map: share a list moves from next to now
```

`scripts/status.py --check` warns when `product/diagrams/` exists and a milestone does not cover all three. For a milestone that finished before the diagrams existed, write `no change`. If the repo has an older copy of the script, or keeps its diagrams elsewhere, check by hand.

**Without product-model**, put the same three lines under each milestone in whatever file holds them: a roadmap, a project plan, or the milestone description in the issue tracker. If there is none, add a short Milestones section to the index. Do not set up product-model just for this.

Name an extra diagram in the milestone only when the milestone changes it.

## Not this skill

- One-off drawings that are not about a product's behavior or status: [visual-first](../visual-first/SKILL.md) and diagram-design. One-offs that are belong to job B.
- Package and import rules inside the code: [layered-architecture](../layered-architecture/SKILL.md). `architecture` here stops at parts a non-specialist would name.
- Whether the direction is right: product-discovery. Use case detail and status: product-model. The product map summarizes that status and never overrides it.
