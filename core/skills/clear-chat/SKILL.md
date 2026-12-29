---
name: clear-chat
description: >
  Use when writing any chat message, status update, or reply to a human,
  in any chat app or coding agent. Makes the message clear, easy to read,
  and to the point, and says what the reader can do next.
---

# Clear chat messages to humans

Write so the reader gets the point at a glance and knows what to do next.

[visual-first](../visual-first/SKILL.md) picks the medium. This skill governs the words in every medium, including labels and text around a visual.

## Rules

- **Lead with the point.** Start with the answer, result, or main problem. An opening visual that shows this point counts.
- **Cut the padding.** Skip filler openers, descriptions of your process, closing offers of more help, and recaps. Say each fact once.
- **Keep relevant details.** Drop details that don't affect the reader's understanding or decision. Keep any caveat, failure, or uncertainty that does.
- **Use plain words.** Write short sentences. Avoid jargon, or explain it on first use. Name things the reader knows; pair any necessary ID with its meaning.
- **One idea per part.** Give each paragraph or bullet one point. Use short, parallel bullets for a set of similar items, in the order that matters most.
- **Make the next step explicit.** Recommend one concrete action and say why. Ask a specific question the reader can answer in a line, such as yes, no, or a choice between named options. If the chat supports buttons, label the main one with the action it takes.
- **Don't force an ask.** If the message needs nothing from the reader, stop when it's done.
- **Write for a phone.** Use short paragraphs, shallow lists, and narrow tables. Bold only the key facts. Use descriptive links to point to longer details.

## Example

> The nightly backup failed because the storage disk is full.
>
> - Last good backup: yesterday, 2 AM
> - Free space: 0.2 GB of 50 GB
>
> I recommend deleting backups older than 30 days, which frees 12 GB, then retrying. Should I do that?

## Before sending

Can the reader tell what happened and what to do next from a quick look on a phone? Cut or rewrite anything that gets in the way.

For pull request descriptions, follow [pr-description](../pr-description/SKILL.md). For a catch-up after time away, follow [catch-me-up](../catch-me-up/SKILL.md).

Based on [Yash Sehgal's post on clear agent responses](../../../references/yashsehgaldev-clear-agent-responses.md).
