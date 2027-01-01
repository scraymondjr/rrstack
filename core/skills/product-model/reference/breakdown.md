# How a product breaks down

Use this when deciding what is a use case, a requirement, a milestone, or a project. File formats are in [format.md](format.md). The [rrstack site](https://scraymondjr.github.io/rrstack/#breakdown) shows the same thing as a picture you can click through.

![An invoicing app broken down. The product has eight use cases. One project holds two milestones. Each milestone delivers some of the use cases and has a demo flow. The use case "Send an invoice" is open, showing its three requirements.](breakdown.png)

The picture shows the [invoicing example](../examples/invoicing-app/product/milestones.md).

| Word | What it is | Belongs to | Rule |
| --- | --- | --- | --- |
| **Use case** | One thing a person, an agent, or a program can get done | The product | It says which problem it solves, or what delights, and for whom. It stays when the milestone that delivered it is over |
| **Requirement** | One rule you can check | A use case, as a criterion in its spec | A rule for the whole product, such as privacy or speed, goes in `technical/policy.md` or the technical file it is about |
| **Milestone** | The point where one or more use cases work | The product | At least one use case and at least one demo flow |
| **Demo flow** | The happy path through what is new | A milestone | Someone can walk it, start to end, when the milestone is complete |
| **Project** | A larger effort that tracks several milestones together | The product | Optional. Usually at least two milestones |

## How they fit

- **Use cases say what. Milestones say when.** List the use cases first, then choose which ones the next milestone delivers.
- **List a use case under one milestone.** The files hold one milestone per use case. If it needs two, split it. If it is in none, it is on the backlog.
- **The demo is not the whole test.** It shows that the new thing works. The exit test also covers the failures and edge cases in the specs.
- **A milestone does not need a project.** Add one when several milestones serve a larger effort and somebody has to follow them together. With only one milestone, tracking the milestone is usually enough.

## Problem or delight

Every use case says why it is worth having: the problem it solves, or what delights. This holds for an agent or a program as much as for a person. A tool that tells an agent which input was wrong solves a problem. An API whose errors say how to fix the call delights the developer. Examples are in [format.md](format.md).

## Is it a use case or a requirement?

Ask whether someone would open the product to do it. "Send an invoice" is a use case. "Do not send an invoice with no line items" is a requirement of it.
