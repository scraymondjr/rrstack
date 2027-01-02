# Living diagrams

How the local app in [`../live`](../live/README.md) works today, and how rrstack fits together. They are Excalidraw files: open one at excalidraw.com or in an editor, or see them on rrstack's System page in the ADE. Everything drawn exists now, so nothing carries a status tag. Each was last checked against the code on the date in its footer.

| Diagram | Question it answers | Read from | Update when |
| --- | --- | --- | --- |
| [How the ADE fits together](ade-how-it-fits-together.excalidraw) | What are the parts, what does it read, and what may it write? | `server.mjs`, `sources.mjs`, `drive.mjs`, `outside.mjs`, `work.mjs` | A part, a source, or a place it writes is added or removed |
| [From a question to an answer](ade-question-to-answer.excalidraw) | What happens after an agent asks, and where can an answer get stuck? | `outside.mjs`, `blocks.mjs`, `guides.mjs`, `chief.mjs`, `inbox.mjs` | Asking, saving, sending or retrying changes |
| [From a goal to merged work](ade-work-to-merge.excalidraw) | How does work start, get checked and get merged? | `drive.mjs`, `chief.mjs`, `review.mjs`, `risk.mjs`, `work.mjs` | Starting, saving, reviewing or merging changes |
| [Putting a product online](ade-launch.excalidraw) | What runs, and what stops it? | `launch.mjs`, `live.mjs`, `outside.mjs`, `app.js` | A launch step or a reason to refuse changes |
| [Asking about one place on a picture](ade-picture-comment.excalidraw) | What does Claude get, and what is kept? | `app.js`, `pins.mjs`, `chief.mjs` | Marking, checking or keeping a place changes |
| [What needs your press](ade-what-needs-your-press.excalidraw) | What runs by itself, and what never does? | `server.mjs`, `drive.mjs`, `outside.mjs`, `edits.mjs` | A timer, a button, a limit or an agent's tool changes |
| [How rrstack fits together](rrstack-how-it-fits-together.excalidraw) | Where do skills live, and how do they reach each tool? | `bin/sync`, `bin/package`, `site/build.py`, `.github/workflows` | A layer, a way to install, a client, or the path to main changes |

Keep each one about 760 wide and as tall as it needs, with no text under size 14. The app shrinks a drawing to the width of its panel, never to the height of the window. Measured on the System page, the smallest text is 14 px in a window 1440 wide, 10 px at 1100, and 6 px on a phone 390 wide, where you need to zoom.

In a sequence, put the words on the left and the arrows on the right, so that no line runs through words.

## Skipped

- **Deployment:** the app runs on one computer, and the first diagram says so. Draw it when the app gets a host.
- **Product map:** the ADE has no `product/` folder with use cases to draw from. Draw it when it has one.

## Unknowns

None.
