---
name: better-microcopy
description: >
  Use when writing, implementing, or reviewing UI text in a product: buttons,
  labels, forms, settings, errors, empty states, confirmations, dialogs,
  permissions, onboarding, and notifications. Not for marketing copy, agent
  chat messages, or general prose.
---

# Better microcopy

Write in-product text so people can predict what happens next. A shorter version fails if it changes what they decide.

This skill covers the words inside a product. For the surrounding layout and for cutting text the user does not need, use [`ui-craft`](../ui-craft/SKILL.md); for a review of the whole experience, use [`ux-review`](../ux-review/SKILL.md). For an agent's chat messages to a human, use [`clear-chat`](../clear-chat/SKILL.md).

## Check what actually happens

Start with the user's task, the surrounding controls, and the actual behavior. When code is available, check the handler, the state changes, and the existing strings. A screenshot alone does not show behavior. If an unknown fact would change the wording, ask one focused question or flag the gap outside the UI. Never guess a policy, deadline, or guarantee.

Follow the project's own terms, capitalization, shortcuts, and platform conventions.

## Write the controls first

Name the immediate action and its target. Replace a vague confirmation with the verb that distinguishes the choices. Make it clear whether a control requests something or joins, opens a picker or runs the command, or closes a view or declines the offer.

Then hide the body text and read only the title, the current values, and the controls. What could someone still misunderstand? Add back only those facts. Drop the whole text slot when nothing needs to go in it. Leave copy that already works unchanged.

## Keep the facts that change the decision

Use only the checks that apply to this screen.

- **Scope.** Name the affected object, account, or count. In a table, distinguish selected rows, the current page, all matches, and the whole workspace. If the action covers more than the selection, say what it actually covers. For exports, keep the file format, any unexpected fields, the recipient, the delivery method, and the expiry.
- **Access.** Keep role, seat cost, and sign-in status separate. Say who gets which rights, what stays restricted, and when sharing starts. Split the wording when permissions change at some point, and combine periods when they stay the same. Keep any noun whose removal would make access sound broader.
- **Agent permissions.** Write each setting as a plain sentence the user would say ("Always ask me before sending an email"). List any fixed limits separately as "Never…" statements, not as settings the user could switch off.
- **Commitment.** For a cancellation, check when access ends, whether renewal stops, what is refunded, and what is still owed. State each known outcome with its dates and amounts. Distinguish removing something, moving it to trash, and losing it permanently, and say who can recover it and until when. Show anything surprising before the user commits.
- **State.** Distinguish first use, no matches, loading, and failure. For errors, name what failed, what data or progress survived when you know it, and how to recover. Offer only next steps that exist. Match notifications and feedback to the real state: pending, sent, or delivered. If there is an undo window, say how long it lasts. Never invent a retry, a timer, or a control.

## Return the work

- **Building or editing a product:** edit the text in place. Preserve behavior, accessible names, required wording, confirmations, localization keys, placeholders, and plural forms. Check long values, empty fields, and singular and plural counts.
- **Writing copy only:** return one version in screen order, in the requested format, without commentary or empty slots.
- **Reviewing:** say which text can go and what misunderstanding each retained detail prevents. Keep an optional redesign separate.

Before finishing, compare the result with the source facts. Check every actor, restriction, amount, time, and recovery path. Put any missing consequence back where the user makes the choice, and state each fact once.

## Attribution

Adapted from [rileycx/better-microcopy](https://github.com/rileycx/better-microcopy/tree/f9b2acd00367720aee73ebc77cc2619f1fd75f0e) at commit f9b2acd00367720aee73ebc77cc2619f1fd75f0e, by Riley Hennigh. [Zero-Clause BSD (0BSD) license at that commit](https://github.com/rileycx/better-microcopy/blob/f9b2acd00367720aee73ebc77cc2619f1fd75f0e/LICENSE), also in [LICENSE](LICENSE). Changed to fit rrstack conventions and to defer shared rules to the related skills. See the [reference note](../../../references/rileycx-better-microcopy.md).
