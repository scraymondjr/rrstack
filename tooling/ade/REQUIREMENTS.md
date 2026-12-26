# ADE requirements

Features the owner requires, whatever tool or code ends up providing them. The purpose and tradeoff rules are in [`CHARTER.md`](CHARTER.md).

## R-1: one long chat that splits into topic threads

**Required by the owner on 2026-12-26.**

**Outcome:** the person keeps one long-running chat, goes deep on several topics at once, and never has to stop or restart the main chat to do it.

**Threads are isolated by default.** A thread is its own conversation. It may have nothing to do with the main chat, and neither one sees the other unless the person connects them.

Example: the main chat is about building an app. The person asks a side question about a technology the app might use. That question needs no app context, so it gets its own thread, and the app chat carries on without it.

```mermaid
flowchart LR
  you[Person] <--> main["Main chat<br/>building an app"]
  you <--> a["Thread<br/>how does this technology work?"]
  you <--> b["Thread<br/>another topic"]
  a -.->|only if the person asks| main
```

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-1.1 | Create threads automatically from the different topics in one chat | Given a side question in the main chat, it gets its own named thread without the person setting one up |
| R-1.2 | Keep the main chat usable while threads work | Given two threads at work, a new message in the main chat is answered without waiting for them |
| R-1.3 | Let the person go deep in any thread | Given an open thread, the person can read it, reply in it, and return to the main chat |
| R-1.4 | Send later messages to the right thread | Given a follow-up on an earlier topic, it reaches that topic's thread and no duplicate is made |
| R-1.5 | Start a thread with only the person's messages on that topic | Given a new thread, its first model call holds nothing else from the main chat: no history, summary, or project files |
| R-1.6 | Mix models | Given two threads, each can run on a different model or provider |
| R-1.7 | Keep threads out of the main chat | Given a thread that has finished, the main chat's model has not seen its messages or a report, and was not woken. The person's own opening message, typed in the main chat, does not count |
| R-1.8 | Connect a thread only when the person asks | Given such a request, the person can bring main chat context into a thread, or a thread's result into the main chat, and can see what was shared |
| R-1.9 | Not require a project | Given a thread unrelated to any project, it works without one. If the person links it to a project, its decisions go in that project's activity log |
| R-1.10 | Let the person fix a wrong split | Given a thread that should not exist or has the wrong topic, the person can merge, rename, or dismiss it without losing messages |

### Not settled

- Whether a thread opens silently or is suggested first. Test both in the [Pi Roam trial](DISCOVERY.md#pi-roam-trial).
- What happens when a side question does depend on the main chat, such as "would this work with our database?". Isolation is still the default, so the thread may need to ask for the missing context.
- Where a decision goes when its thread has no project. The ontology puts all work in one log, but its entries name a project.
- Whether threads save money. See [assumption A-6](DISCOVERY.md#riskiest-assumptions). The owner wants the feature for parallel focus too, so a poor cost result changes how it is built, not whether it is required.

## R-2: pictures first, and kept

**Required by the owner on 2026-12-26:** see everything as pictures, and have the ADE present and store them very well. The checks below were drafted from that by an agent, and the owner has not confirmed each one.

**Outcome:** the person understands a project by looking at pictures (diagrams, screenshots, charts) instead of reading, and can find any of them again.

```mermaid
flowchart LR
  work["Agent finishes a step"] --> pic["Picture<br/>diagram, screenshot, chart"]
  pic --> store["Pictures<br/>every version kept"]
  entry["Activity log entry<br/>what and why"] -->|links to| store
  store --> look["Current picture<br/>of the project"]
  store --> find["Search and compare"]
```

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-2.1 | Show rendered pictures | Given a diagram, chart, or screenshot, it appears as an image in a chat, a log entry, and the artifact list, never as source code or a bare file path |
| R-2.2 | Open a project on its current pictures | Given a project with pictures, opening it shows them before any text other than titles and labels |
| R-2.3 | Show changes as pictures | Given a picture with an earlier version, the person can see both side by side |
| R-2.4 | Keep every version | Given a picture that was replaced, the older version still opens and shows its date |
| R-2.5 | Tie each picture to its reason | Given a picture, its activity log entry is one step away, and the entry shows the picture |
| R-2.6 | Find pictures | Given a project, date, or word in its title or description, search returns the picture as a thumbnail |
| R-2.7 | Take pictures from any agent | Given an agent outside the ADE, one command adds a picture with its title, description, project and source files if any, and the reason, which becomes its activity log entry |
| R-2.8 | Say when a picture is out of date | Given a picture that lists source files, when one of them changes after the picture was made, it is marked as possibly out of date |
| R-2.9 | Make pictures readable anywhere | Given a phone-width screen, a picture can be opened full screen and zoomed, and it has a text description |

The [project-diagrams](../../core/skills/project-diagrams/SKILL.md) skill decides which project diagrams to keep and when to redraw them. The ADE stores and shows them.

### Not settled

- Whether the person can flip through recent pictures as a short replay and send a step back from there. Proposed, not tried.
- What "everything" covers beyond project diagrams and screen changes, such as asks, activity, and threads, and who makes those pictures.
- Where pictures sit in the Direction B layout. [`DESIGN.md`](DESIGN.md) rules out a Map tab. If the owner confirms R-2.2, it overrides the Overview tab described there, which has not been updated.
- What makes an added picture a new version of an existing one.
- How to tell that a screenshot is out of date, since it has no source file.
- Where a picture goes when its thread has no project.
- Where picture files live, so that versions are kept without filling a project's git history.
- How private screenshots are kept out of public repos.
