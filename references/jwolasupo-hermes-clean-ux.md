---
title: "Hermes: clean UX for an AI client-work assistant"
url: https://x.com/jwolasupo/status/2138357400201822345
author: "JohnWisdom (@jwolasupo)"
saved: 2027-01-01
tags: ui-design, ux, ai-ux, agents, ui-reference
related_skills: [ui-craft, ux-review, better-microcopy]
---

# Hermes: clean UX for an AI client-work assistant

JohnWisdom (@jwolasupo) on X. A video demo of Hermes, designed in Figma and, according to the author, shipped with Claude.

## Summary

- Hermes is an AI assistant for managing client work. It connects to email, calendar, team chat, and notes, then prepares a daily brief, flags clients at risk, drafts replies, and tracks deals.
- Onboarding is a single centered card of integrations with their recognizable logos. Each connection shows progress and then a connected state, and the card tells the user that nothing leaves their accounts until they approve it.
- Preparing the brief or answering a chat question is shown as a short list of steps that check off as they finish. Chat results flag each client's problem with a specific label, such as how long the client has gone without a reply.
- The dashboard puts the morning report, items awaiting approval, and clients to watch in the main area, with today's tasks and a chat box in a side panel. One action drafts replies for all flagged clients, which the user reviews in a queue beside an editor before sending.
- The rest of the demo shows a drag-and-drop deal board, a quick switch to dark mode, and permission settings written as plain sentences, including a fixed list of things the assistant will never do.
- The look is almost entirely black, white, and gray. Soft color marks success, warnings, and focus. Groups are separated by slight changes in background tone and by type size and weight, with little chrome and no jumpy motion.

## Reusable techniques

| Technique | In the demo |
| --- | --- |
| Neutral base, meaningful color | Green for success, soft pink or red for warnings, soft blue for focus and tags |
| Tonal grouping and type hierarchy | Sections differ by background shade; one solid black primary button, quieter secondary actions |
| Visible AI progress | Loading checks off reading email and checking the calendar |
| Reassurance at the risky moment | Approval promise when connecting accounts; a reminder to check important details on drafts |
| Propose, review, then approve | "Draft replies for all 3" opens a queue and editor; sending can be undone for a few seconds |
| Readable permissions | Toggles for when to ask; a non-editable list that blocks actions such as deleting records or email |
| Status and context in place | Status tags sit on the client itself; secondary tasks stay in the side panel |

## How we use it

The neutral-color, tonal-grouping, and AI progress, approval, and undo rules are in [`ui-craft`](../core/skills/ui-craft/SKILL.md); agent permission wording is in [`better-microcopy`](../core/skills/better-microcopy/SKILL.md), and [`ux-review`](../core/skills/ux-review/SKILL.md) checks the rendered result.
