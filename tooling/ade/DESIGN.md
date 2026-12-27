# ADE design

The owner approved the direction on 2026-12-26 as a starting point, and has said they like the product views. They have not reviewed every screen below, so expect changes.

[`design/mockup.html`](design/mockup.html) is the mockup. Download it and open it in a browser. **Start on the Walkthroughs tab**, which plays eleven user stories on the screens. The projects and numbers are made up, changes are lost on reload, and most text boxes do nothing. It is not the running app.

[`CHARTER.md`](CHARTER.md), [`ONTOLOGY.md`](ONTOLOGY.md) and [`REQUIREMENTS.md`](REQUIREMENTS.md) win where they disagree with this page.

## Across every product

### Chat

![The chief of staff chat with a picture of what changed, a list of what is being worked on now, and what was decided without the person](design/chief-of-staff.png)

- **Where the person starts.** They ask, decide, and hand over work for any project here.
- **Opens with what changed**, with a picture.
- **Folds into topics.** Each one is a line with how it ended, so nobody scrolls back to find it. Only the latest stays open.
- **Beside it:** what is being worked on, open bets, side chats, what agents decided, and the few things only the person can do.
- **Catches repeated ideas.** It says what was tried, the result, and why it was retired. The person can reopen it or say theirs is different.

![The chat saying an idea was already tried and retired, with its pass mark, result, reason, and what would make it worth another look](design/repeated-idea.png)

![The main chat showing only its decisions, one line each, grouped by day](design/chat-decisions.png)

### Side chats and ⌘K

![A side chat open in a panel beside a product's architecture diagram, which stays in view](design/side-chat.png)

- A side chat is a thread. It opens beside the page, which stays where it was.
- ⌘K finds a chat, product, project, or bet from any page, or starts a new side chat.
- If a side chat touches something already tried, only the person is told.

### Working now

![A timeline of today's work, showing what is working, waiting, finished, and expected](design/working-now.png)

- Each line is an outcome, not an agent.
- Opening one shows its steps. The agents doing it stay closed until the person opens them.

### Products

![A panel listing four products with pictures, and the selected product's design, status, progress, and research filling the screen](design/project.png)

- The list is a side panel. The selected product fills the rest, including its projects.

### Bets, decisions and history

![A bet with its steps, a suggested call, its pass mark and result, and everything that happened to it](design/direction.png)

- Every idea, bet, decision, question, and milestone has its own steps, and can be closed from any of them with a reason. The list can show one kind at a time.
- A bet with a suggested call is called after two days if the person says nothing. They can reopen it.
- History lists every change to them, in every product.

### Inventory

![What every product costs, with the unused part marked](design/inventory.png)

- One list of what is owned, rented, or depended on, by product, company, or kind.

## Inside a product

![One project in a product, with its goal, its end, its bets and decisions, its work, and its history](design/product-project.png)

**Plan** comes first: the product's projects, its bets and decisions, and its work. Usually one project is active. Starting another pauses it, unless the person runs both.

| Product | System |
| --- | --- |
| **Map:** problem, rule, screen, and test, connected | **Architecture:** the parts and what talks to what |
| **Page:** the product explained in one read | **Workflows:** each step, and what happens if it fails |
| **Walkthrough:** the product used one screen at a time | **Deployment:** which version runs where |
| **Ask:** questions answered with pictures | **Inventory:** what this product owns and pays for |

![Architecture diagram with one part selected, its cost, its code, and the product rule it serves](design/architecture.png)

A rule on the map links to the part of the system that does it, and back.

## One thing in a project

This screen is only in the older mockup, [`design/workspace.html`](design/workspace.html).

![One feature with before and now pictures, what changed and why, checks, and a chat that lists what it knows](design/feature.png)

- Shows before and now, why it changed, and which checks pass.
- The chat is about this one thing. It lists what it has been given, and the person can add more.

## Look

- A plain working tool. No decoration, greetings, or illustration.
- Pictures show the product, a diagram, or a chart. They are never filler.
- Color marks state, what needs attention, and what can be pressed.

## Rules kept from the earlier layout

- No work board and no decision inbox. The earlier rule against a Map tab is dropped, because the owner likes the product map.
- Hard gates show where the work is, never as a default list added by the ADE.
- Decisions agents made are listed on the project.

## Not settled

- How topics in the main chat are split, named, and summed up. In the mockup, the older ones are written by hand, and anything typed is labeled an answer.
- How the diagrams and inventory are kept true. They need to be drawn from the real code and accounts, and say when they were last checked.
- How the screens work at phone width. This has not been checked.
- Where the charter and parked projects go.
- Whether answers can contain live parts, such as tables and flows, as the working app's do, and how to keep one.
- What to call a feature. The mockup says "feature" and the ontology says "use case".

## What the working app still is

The Node server in this folder is still the single-project nine-box workbench. [`AGENTS.md`](AGENTS.md#milestones) lists the steps from there to here.
