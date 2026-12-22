---
name: ui-craft
description: >
  Use when building, changing, or polishing a UI (a page, screen, component,
  form, dashboard, or flow) so the result is clean before anyone reviews it.
  Build-time craft rules for text, less UI, layout, behavior, consistency,
  and self-critique. The post-build companion is ux-review.
---

# UI craft

Apply these rules while you write the UI, so the common mistakes never reach a reviewer. [`ux-review`](../ux-review/SKILL.md) is the companion: ui-craft is applied while building, and ux-review judges the rendered result afterward against the users and their jobs.

## Precedence

Look for a `USER_EXPERIENCE.md` (also `docs/USER_EXPERIENCE.md` or `.ux/USER_EXPERIENCE.md`), a design system, a component library, or a style guide. Where one conflicts with these rules, it wins. Match existing components and tokens first.

## 1. Text

- Delete any text the user can act without. Be most suspicious of sublabels and helper lines that over-explain.
- Use words customers understand. Keep one term per concept on every surface.
- Keep codebase details and tech jargon out of the UI.
- Put secondary explanations in tooltips, not on the page.
- Show each fact once per page.
- Give an input one label. Add a sublabel only for an error message.
- Write plain, literal copy: no slogans, cute headings, or "X, not Y" phrasing.
- Name the exact action on a button: "Create project", not "Submit".
- Drop eyebrow labels, zero-padded numbering (01, 02), and all caps.
- Never join words with separator characters such as a middle dot or a pipe. Separate them with layout.

## 2. Less UI

- Make the screen as minimal as reasonably possible without removing what the task needs.
- Delete low-value data, such as unnecessary counts, timestamps, KPI tiles, and share bars, unless the user can act on it.
- Use the fewest borders possible, and never nest them.
- Do not put a colored accent on the left border of a box.
- Badge only exceptions the user must notice, never the default case or plain metadata.
- Use color only to carry meaning.
- Leave out glows, gradients, pulsing dots, and decorative icons.
- Never use a sparkle icon as decoration. Pick an icon that matches the meaning.
- Hide sections that don't apply.
- Show an empty state with a call to action only when the user can add the missing data.

## 3. Layout

- Keep related items close and put larger gaps between groups.
- Place each control next to the thing it changes.
- Fit the main content above the fold on a 14-inch laptop, and check narrow widths.
- Give each view one dominant element.
- Use the shared page container.
- Use the available width before wrapping or truncating. Add no extra max-width to text.
- Align edges exactly and give sibling controls the same size.
- Prevent layout shift: reserve space for loading, hover, and selected states.
- Never change font weight on selection.

## 4. Behavior

- Make the whole row clickable, with a cue that is visible before hover.
- Show the summary first. Cap long lists and offer "Show more".
- Use one skeleton that matches the final layout.
- Never chain skeletons or flash an empty state while loading.
- Use one filled primary button per view.
- Never nest modals. Use another mechanism, or propose one.
- Keep tabs and filters in the URL, so a view can be shared and survives a refresh.

## 5. Consistency

- Reuse existing components before making new ones.
- Apply a change to sibling pages too.
- Keep pages simple but not bland, with one strong visual anchor.
- Use monospace only for literal machine text (code, commands, IDs) and where the existing button or badge theme already does.
- Set dropdown and menu options in the body font.

## 6. Self-critique and process

- For a large redesign, sketch about 3 structurally different options and wait for a choice before coding.
- Render your screen and critique it before showing it. Then delete more.
- When you remove UI, also remove the plumbing and dead code it leaves behind.

## Before you hand off

Look at the rendered UI, not only the code, and answer each question.

1. Is every piece of text and data something the user needs, and shown only once?
2. Would a customer understand every word, and does each button name its action?
3. Is there one dominant element and no more than one filled primary button?
4. Is every border, badge, color, and icon carrying meaning?
5. Does the main content fit a 14-inch laptop and still work at narrow widths?
6. Do loading, hover, selection, and empty states appear without shifting or flashing?
7. Does it match the project's components and rules, including on sibling pages?

Fix every "no", unless a project rule calls for it. Then run [`ux-review`](../ux-review/SKILL.md) on the built result.

Distilled from a post by Grant (@gwevans6). See the [reference note](https://github.com/scraymondjr/rrstack/blob/main/references/gwevans6-ai-ui-corrections.md).
