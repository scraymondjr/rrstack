# How a product breaks down

Use this when deciding what is a use case, a requirement, a milestone, or a project. File formats are in [format.md](format.md). The [rrstack site](https://scraymondjr.github.io/rrstack/#breakdown) shows the same thing as a picture you can click through.

![An invoicing app broken down. The product has eight use cases. One project holds two milestones. Each milestone delivers some of the use cases and has a demo flow. The use case "Send an invoice" is open, showing its three requirements.](breakdown.png)

The picture shows the [invoicing example](../examples/invoicing-app/product/milestones.md).

| Word | What it is | Belongs to | Rule |
| --- | --- | --- | --- |
| **Use case** | One thing a person or agent can get done | The product | It stays when the milestone that delivered it is over |
| **Requirement** | One rule you can check | A use case, as a criterion in its spec | A rule for the whole product, such as privacy or speed, goes in `technical/policy.md` or the technical file it is about |
| **Milestone** | The point where one or more use cases work | The product | At least one use case and at least one demo flow |
| **Demo flow** | The happy path through what is new | A milestone | Someone can walk it, start to end, when the milestone is complete |
| **Project** | A larger effort that tracks several milestones together | The product | Optional. Usually at least two milestones |

## How they fit

- **Use cases say what. Milestones say when.** List the use cases first, then choose which ones the next milestone delivers.
- **A use case is in one milestone at most.** If it needs two, split it into two use cases. If it is in none, it is on the backlog.
- **The demo is not the whole test.** It shows that the new thing works. The exit test also covers the failures and edge cases in the specs.
- **Most milestones need no project.** Add one when two or more milestones serve one goal and somebody has to follow them together. If a project has one milestone, track the milestone.

## Is it a use case or a requirement?

Ask whether someone would open the product to do it. "Send an invoice" is a use case. "Do not send an invoice with no line items" is a requirement of it.
