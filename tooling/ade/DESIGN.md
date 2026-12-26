# ADE design

Three screens, one layout. The owner approved the direction on 2026-12-26 as a starting point, so expect changes.

[`design/workspace.html`](design/workspace.html) is the mockup. Open it in a browser. The projects are made up, and only the navigation and the two options to choose from work. It is not the running app.

[`CHARTER.md`](CHARTER.md), [`ONTOLOGY.md`](ONTOLOGY.md) and [`REQUIREMENTS.md`](REQUIREMENTS.md) win where they disagree with this page.

## 1. Chief of staff

![A list of projects, the chief of staff chat with one decision shown as two product screens, and what is being worked on now](design/chief-of-staff.png)

- **Where the person starts.** They ask, decide, and hand over work for any project here.
- **Opens with what changed** since they last looked, one line per project.
- **Decisions come up in the chat**, one at a time, showing the options as pictures where there is something to see. An open decision stays marked on its project in the list, so it can't scroll out of sight.
- **Working now** lists what agents are doing, with the latest picture.

## 2. Project

![One project with its current design, next steps, features, research, and a chat](design/project.png)

- Opens on the current design, with what's next beside it.
- Features and research are one click away. So are decisions and activity, in the list on the left.

## 3. One thing in a project

![One feature with before and now pictures, what changed and why, checks, and a chat that lists what it knows](design/feature.png)

- Shows before and now, why it changed, and which checks pass.
- The chat is about this one thing. It lists what it has been given, and the person can add more.

## Look

- A plain working tool. No decoration, greetings, or illustration.
- Pictures show the product, a diagram, or a chart. They are never filler.
- Color marks what needs the person and what can be pressed.

## Rules kept from the earlier layout

- No Map tab, no work board, and no decision inbox.
- Hard gates show where the work is, never as a default list added by the ADE.
- Decisions agents made are listed on the project.

## Not settled

- Where topic threads that belong to no project appear in the list on the left.
- How the screens work at phone width. The mockup stacks them, which has not been reviewed.
- Where the charter, the pause control, ideas, and parked projects go.
- Whether answers can contain live parts, such as tables and flows, as the working app's do, and how to keep one.
- How a decision with nothing to picture should look.
- What to call a feature. The mockup says "feature" and the ontology says "use case".

## What the working app still is

The Node server in this folder is still the single-project nine-box workbench. [`AGENTS.md`](AGENTS.md#milestones) lists the steps from there to here.
