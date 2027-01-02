---
name: ui-craft
description: >
  Use when building, changing, or polishing a UI (a page, screen, component,
  form, dashboard, or flow) so the result is clean before anyone reviews it.
  A build-time routine: start from what the product already has, cut what the
  user does not need, arrange what is left, settle the states, then check the
  rendered screen. The post-build companion is ux-review.
---

# UI craft

Generated UI tends to fail the same way: it says too much, shows too much, and moves when it should hold still. Run this routine while you build so those mistakes never reach a reviewer. [`ux-review`](../ux-review/SKILL.md) is the companion. ui-craft shapes the screen as it is written, and ux-review judges the rendered result against the users and their jobs.

For the words inside the product, such as buttons, errors, empty states, and confirmations, use [`better-microcopy`](../better-microcopy/SKILL.md).

## 0. Start from what exists

Before writing markup, find the project's own rules: a `USER_EXPERIENCE.md` (also `docs/USER_EXPERIENCE.md` or `.ux/USER_EXPERIENCE.md`), a design system, a component library, a style guide. Those win over anything here.

- Build from existing components, tokens, and the shared page container. A new component needs a reason.
- If a sibling page has the same pattern, change it the same way in the same pass.
- For a large redesign, sketch about three options that differ in structure, not in styling, and get one chosen before coding.

## 1. Cut

Go through the screen and ask of each element: could the user finish the task without it? If yes, it goes.

| What to look at | Keep | Remove |
| --- | --- | --- |
| Words | One label per input, the customer's own vocabulary, one name per concept across the product, buttons that say what they do ("Create project") | Helper lines that restate the label, explanatory sublabels under a row or heading (unless they change what the user decides, such as when access ends), redundant type tags, internal or technical names, the same fact twice on a page, slogans and clever headings, small category labels above headings, decorative numbering, all caps |
| Data | Numbers and dates the user will act on | Counts, timestamps, and summary tiles that are only there because they were available |
| Marks | A badge on the exception the user must notice; color that encodes a state | Badges on the normal case, borders inside borders, accent stripes on cards, glows, gradients, animated dots, icons that do not match a meaning |
| Sections | Ones that apply to this user now | Ones that are empty and that the user cannot fill. An empty state with a call to action is for data the user can add |

Explanations that only some users need can sit behind a disclosure or a tooltip, as long as touch and keyboard users can reach it. Nothing the task depends on goes there.

Keep the page scannable and space-efficient. The most important information goes at the top, and detail appears as the user drills in. Text that does not help the user decide or act goes.

Separate adjacent items with space or alignment. Do not glue them together with punctuation characters.

When an element is removed, remove the state, props, queries, and handlers that only it used.

## 2. Arrange

- **Group by distance.** Things that belong together sit close. Groups sit further apart than the items inside them.
- **Group by tone.** When spacing alone doesn't separate a group, prefer a subtle difference in background tone over borders or shadows.
- **Use color for meaning.** Start from a neutral base and reserve color for status, focus, and brand. Third-party logos keep their own colors.
- **Put a control where its effect is.** A filter sits on the list it filters, an edit action on the thing it edits.
- **One focal point.** Each view has a single element that reads first, and at most one filled primary button. A simple page still needs that anchor, or it reads as blank.
- **Use the room.** Let content take the width it has before it wraps or truncates. Do not add a narrower maximum width to text inside the page container.
- **Fit the common screen.** The content the user came to decide on or act on should be visible without scrolling on a small laptop, and the layout should still work when narrow.
- **Keep the top short.** A summary at the top is one line plus the key metadata and the action, not a tall card with a multi-line explanation, inline code, or helper copy beside the button that does not change the decision. Verbose headers, padded cards, and rows that wrap onto a second line for a sublabel push the real work below the fold. Keep rows to one line and let the user drill in for the rest.
- **Line things up.** Shared edges are exactly shared. Controls in a row are the same height.
- **Type.** Monospace is for literal machine text such as code, commands, and IDs, plus wherever the existing theme already uses it. Menus and dropdowns use the body font.

## 3. Settle the states

A screen is not done until every state has been looked at.

- **Loading.** One skeleton shaped like the final layout. No sequence of skeletons, and no empty state shown for a moment before data arrives.
- **No movement.** Reserve the space that loading, hover, and selected states need, so nothing shifts. Selection must not change text weight, because that changes width.
- **Rows.** If a row opens something, the whole row is the target, and it looks clickable before the pointer is over it.
- **Long content.** Lead with the summary. Cap long lists and let the user ask for more.
- **Dialogs.** A dialog never opens another dialog. Use a step inside the same dialog, an inline panel, or a page, and say which you chose.
- **Shareable views.** The selected tab and active filters live in the URL, so a reload or a shared link shows the same thing.

## AI features

For a UI where an AI works on the user's behalf ([Hermes reference](../../../references/jwolasupo-hermes-clean-ux.md)):

- **Show progress.** List the named steps the AI is actually doing and check each one off as it finishes, instead of showing only a spinner.
- **Propose, then approve.** Before the AI sends, shares, or changes anything for the user, show a proposal the user can edit, approve, or dismiss. For several proposals, put the queue beside an editor for the selected item; on narrow screens, move from the queue to the editor and back.
- **Undo after sending.** Hold an approved outgoing message for a short, stated time with a visible Undo, and send it only when that time ends.
- **Permissions.** Give users controls for what the agent must ask about, plus a separate fixed list of actions it can never take. For the wording, see [agent permissions](../better-microcopy/SKILL.md#keep-the-facts-that-change-the-decision).

## 4. Check the rendered screen

Render it and look at the pixels, not the code. Answer each question, fix every "no" unless a project rule requires it, then cut once more.

1. Does the user need every word and number here, and is each shown once?
2. Would a customer understand every term, and does each button name its action?
3. Is there one focal point and no more than one filled primary button?
4. Does every border, badge, color, and icon mean something?
5. Is the content the user decides on or acts on visible without scrolling on a small laptop, with no tall summary card, padded wrapper, or sublabel rows pushing it down, and does it hold up when narrow?
6. Do loading, hover, selection, and empty states appear without a shift or a flash?
7. Does it match the project's components and rules, including on sibling pages?

Then run [`ux-review`](../ux-review/SKILL.md) on the built result.

## Attribution

The underlying observations come from a post by Grant (@gwevans6) on the UI corrections he repeats most often with coding agents. This skill restates them in its own words and order. See the [reference note](https://github.com/scraymondjr/rrstack/blob/main/references/gwevans6-ai-ui-corrections.md). The space-efficiency and progressive-disclosure rules, including skipping explanatory sublabels and keeping the main content in view, come from his later [prompt for removing AI slop from design prompts](https://github.com/scraymondjr/rrstack/blob/main/references/gwevans6-remove-ai-slop-prompt.md).
