# Dense, power-user, and developer tools

Extra guidance when the product is a tool people use often and expertly: dashboards, boards, logs, consoles, admin and developer tools. Source tags point to `sources.md`.

## Who the users are
- Not just "novice vs power user". Complex-app users include **learners** (know the domain, new to the tool), **legacy** users (long-time but stuck at a "good enough" plateau), and **legends** (true experts with shortcuts and custom flows). Designing for one group creates long-term risk [S41].
- Even long-time users plateau at mediocre efficiency; shortcuts and accelerators help them past it, layered on top of clear main paths, never replacing them [S33][S29].
- "They'll learn it" or "training will cover it" shifts the burden from design to users and is not an excuse [S41][S33].

## Density vs clarity
- Complex tools legitimately show a lot. The aim is to reduce clutter *without reducing capability*: move rarely used options to a second level (staged disclosure), don't delete them [S29][S33].
- Minimalist does not mean sparse; a dense screen passes if everything on it serves the task [S28].
- Progressive disclosure: everything frequently needed on the first level, rare things one obvious step away, and no more than two levels [S27].
- Ease movement between primary and secondary information without leaving the screen (hover, inline expand) [S29].
- Make important information salient, often by removing decoration [S29].

## Status visibility
- For long operations, show specifics: steps done, step in progress, time elapsed or remaining. A generic spinner is not enough past ~10 s; users need enough to decide whether to wait or switch tasks [S33][S36].
- Let users track their own actions and thinking (notes, history) so they can resume after interruptions [S29].

## Dashboards
- A dashboard's job is at-a-glance information users can act on quickly; it informs, it is not for exploration [S42].
- Show quantities with length and 2D position (sorted bars, lines); avoid pies, donuts, gauges, and 3D. Color is a secondary cue, never the only one, and not for quantity [S42].

## Efficiency
- Efficiency is the most valuable quality for complex-app users [S33]. Accelerators: keyboard shortcuts, command palettes, bulk actions, customization [S2][S33].
- Let users move freely between steps and between tools (skip ahead, go back, export/copy out) rather than a locked sequence [S29].
- Support learning by doing: safe exploration, live preview, undo [S29].
- Keyboard-first must stay mouse-friendly and discoverable (show shortcuts in tooltips/menus); this is common practitioner advice from tools like Linear, not research [S43].

## Review prompts for these tools
- Does the change help users see **what needs them, what is happening, what is next** at a glance?
- Did it add a step or a click to a frequent task?
- Is any newly hidden information something experts need often?
- Does a long-running action show meaningful progress and allow cancel?
