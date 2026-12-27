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
| R-1.11 | Open a thread beside the page | Given any page, opening or starting a thread keeps that page in view, with its scroll position and any half-typed message |
| R-1.12 | Make threads easy to find | Given any page, a keyboard shortcut such as ⌘K finds a thread or starts one, and the main chat page lists recent threads. They are not in the side menu |
| R-1.13 | Warn only the person about a repeated idea | Given a thread that touches something already tried, the person sees a note. The thread's model is not told unless the person chooses to tell it |

The owner asked for R-1.11 and R-1.12 on 2026-12-27, after trying a mockup, and approved R-1.13 the same day.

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
- What makes an added picture a new version of an existing one.
- How to tell that a screenshot is out of date, since it has no source file.
- Where a picture goes when its thread has no project.
- Where picture files live, so that versions are kept without filling a project's git history.
- How private screenshots are kept out of public repos.

## R-3: a chief of staff in front

**Required by the owner on 2026-12-26:** a chat with an agent like a chief of staff, which can go into each project to make progress. An agent drafted the checks in R-3, R-4 and R-5, and the owner has not confirmed each one.

**Outcome:** the person moves every project forward from one place.

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-3.1 | Open on the chief of staff | Given any number of projects, the first screen is that chat, with every project and its state beside it |
| R-3.2 | Say what changed | Given time away, it opens with at most one line per project, and only for projects that changed |
| R-3.3 | Hand work to the right project | Given one message about three projects, work starts, changes, or stops in each, and the reply says what will happen |
| R-3.4 | Bring decisions to the person | Given an open decision, it appears in the chat with its options and a recommendation, and stays marked on its project until it is answered |
| R-3.5 | Show work as it happens | Given agents at work, the first screen lists what is being worked on, without asking. The detail is in [R-7](#r-7-see-what-is-being-worked-on) |
| R-3.6 | Stay within each project's limits | Given an action behind a project's hard gate, the chief of staff asks first |
| R-3.7 | Fold the main chat into topics | Given weeks of messages, each topic is one line with its name and how it ended, and opens in place to show what was said. Only the latest topic starts open |
| R-3.8 | Find past topics without scrolling | Given a decision from any day, the person reaches it by showing only decisions, or by searching for any word that was said |

**R-3.7 and R-3.8 come from the owner on 2026-12-27:** "i never want to have to scroll far into the chief of staff chat to find previous topics and outcomes or decisions from the chat". An agent drafted the checks.

## R-4: go into any project

**Required by the owner on 2026-12-26:** easily go into each project for more detail, such as the current design, past research, and current progress.

**Outcome:** the person understands where a project stands within a minute.

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-4.1 | Show the project on one page | Given a project, one page has its current design, next steps, features and where they stand, and research |
| R-4.2 | Keep past research | Given finished research, it is listed with its main finding, and opens in full |
| R-4.3 | Show why things changed | Given a feature, its page lists each change with its reason and date |
| R-4.4 | Link to everything | Given any project, feature, design, or piece of research, it has an address that opens it directly |
| R-4.5 | Keep the project list to a side panel | Given several projects, the list is a panel, and the selected project's details take most of the screen |
| R-4.6 | Show the product | Given a project, the person can see it as a map from problem to rule to screen to test, as a page, as a walkthrough, and by asking |
| R-4.7 | Show the system | Given a project, the person can see its architecture, how each workflow runs and what happens when a step fails, what is deployed where, and what it owns or rents |
| R-4.8 | Connect the product to the system | Given a product rule, the part of the system and the code behind it are one step away, and the way back is too |
| R-4.9 | Show what every project owns together | Given several projects, one inventory shows cost, what renews soon, and what nobody uses. Keys show a name and age, never a value |
| R-4.10 | Keep products and projects apart | Given a product with several projects, it shows the active one first, and keeps finished and stopped ones with what was learned |
| R-4.11 | Expect one active project per product | Given an active project, starting another in the same product pauses the first, unless the person chooses to run both |
| R-4.12 | Show direction and work inside a product | Given a product, its own projects, bets, decisions, and current work are one step away, and a rule on its map links to the bet or decision behind it |

The owner asked for R-4.5 to R-4.7 on 2026-12-26, after seeing mockups. R-4.8 and R-4.9 were proposed in those mockups.

**R-4.10 and R-4.11 come from the owner on 2026-12-27:** "a product may have many projects, usually only 1 active". R-4.12 was added the same day, after the owner could not find a product's bets from inside it. In R-4.1 to R-4.9, "project" was written before this split. Most of what those checks show belongs to the product.

## R-5: chats about one thing

**Required by the owner on 2026-12-26:** start a chat about anything in a project, often attached to one artifact, such as a feature of the product.

**Outcome:** the person asks a question about something without explaining it first.

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-5.1 | Start a chat from anything | Given a feature, design, piece of research, or decision, one click opens a chat about it |
| R-5.2 | Give the chat what it needs | Given such a chat, its first answer uses that thing's current version, history, and linked research |
| R-5.3 | Show what the chat knows | Given any such chat, everything it was given is listed, and the person can add or remove items |
| R-5.4 | Keep the chat with the thing | Given a chat from last week, it is listed on the thing it was about |
| R-5.5 | Let the chat change the thing | Given a change agreed in the chat, work starts, and the new version appears beside the current one with its reason |

These chats differ from the [topic threads in R-1](#r-1-one-long-chat-that-splits-into-topic-threads). A topic thread starts with nothing but the person's words. A chat about one thing starts with that thing and what is linked to it.

## R-6: direction that is tracked, called, and remembered

**Required by the owner on 2026-12-26:** every planning or direction item follows a well-defined workflow, and there is always room for judgment about when it is complete or no longer needed. All activity is logged and kept so the past can be analyzed. If the person brings up an idea that was already tried, the model says so and gives the outcome. An agent drafted the checks in R-6 and R-7, and the owner has not confirmed each one.

**Outcome:** nothing is tried twice by accident, and the person can see why anything was kept or dropped.

```mermaid
flowchart LR
  idea[Idea] --> framed[Framed] --> testing[Testing] --> building[Building] --> live[Live] --> called[Called]
  called -->|change| framed
  testing -.->|judgment, at any step| closed["Closed<br/>with a reason"]
  closed -.->|something changed| framed
```

These are the steps for a bet. The other kinds have their own:

| Kind | Steps |
| --- | --- |
| Idea | Noted, looked at, decided |
| Decision | Suggested, in force, closed |
| Question | Asked, looking, answered |
| Milestone | Planned, working, checking, passed |

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-6.1 | Give each kind of item its own steps | Given any idea, bet, decision, question, or milestone, its current step is shown |
| R-6.2 | Set a bet's pass mark first | Given a bet, its pass mark and the most to spend are recorded before its test starts |
| R-6.3 | Leave room for judgment | Given an item at any step, with any result, it can be moved, completed, or closed as no longer needed |
| R-6.4 | Ask for the reason | Given an item that is moved, closed, or reopened, the reason, the date, and who did it are saved with it |
| R-6.5 | Log everything and keep it | Given a year of activity, every entry can still be found, filtered, and asked about across all projects |
| R-6.6 | Recognize an idea that came up before | Given a retired bet, when the person suggests it again in different words, the reply says it was tried, what the result was, and why it was retired |
| R-6.7 | Let the person disagree | Given that reply, the person can reopen the old item by saying what changed, or say the new idea is different and have both kept |
| R-6.8 | Not raise false alarms | Given a new idea that only resembles an old one, the reply says how they differ or does not mention the old one |
| R-6.9 | Remember that it came up again | Given a repeated idea, its record shows each time it was raised |
| R-6.10 | Make the suggested call after two days | Given a bet with a result and a suggested call, when the person says nothing for two days, the chief of staff makes that call. It is logged as the chief of staff's, and the person can reopen the bet |
| R-6.11 | Keep bets in view | Given open bets, the main chat page lists them, with those ready to call first |

The owner approved R-6.10 on 2026-12-27. It never overrides a [hard gate](#r-3-a-chief-of-staff-in-front). R-6.11 was added the same day, after the owner could not find the bets.

### Not settled

- How a repeated idea is recognized. The mockup only matches words, so it proves the screen and not the method.
- How long full records are kept, and what happens to private details in them.

## R-7: see what is being worked on

**Required by the owner on 2026-12-26:** know what is being worked on at any given time. The person does not normally want to see how the work is split between agents, but can look.

**Outcome:** one look answers "what is happening right now?"

| Level | Shows | Seen |
| --- | --- | --- |
| 1. Outcome | What will be different when the work is done, and its state | Always |
| 2. Steps | Progress, expected finish, and the item in R-6 it serves | On opening the work |
| 3. Agents | Who is doing what, and what each one did | Only when asked for |

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-7.1 | List current work by outcome | Given agents at work in several projects, each piece of work is one line in plain words, with no agent names |
| R-7.2 | Show the day | Given any time today, the person can see what was running, waiting, or finished |
| R-7.3 | Say why work is waiting | Given work that is stuck, it says what it is waiting for and whether the person is needed |
| R-7.4 | Tie work to its reason | Given a piece of work, the bet, decision, or milestone it serves is one step away |
| R-7.5 | Show the agents on request | Given a piece of work, the person can open its agents and what each has done. This is closed by default |
| R-7.6 | Let the person pause it | Given a piece of work, the person can pause and restart it without losing progress |

### Not settled

- Whether three levels is the right amount of detail. The owner is not sure yet.

## R-8: walkthroughs of user stories

**From the owner on 2026-12-26:** "i love user story walkthroughs". An agent drafted these checks.

**Outcome:** the person understands a feature by stepping through it on its own screens.

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-8.1 | Play a story on the real screens | Given a user story, the person steps through it one screen at a time, with the part that matters marked |
| R-8.2 | Use walkthroughs to show new work | Given a finished feature a person can see, it comes with a walkthrough |

## R-9: a shared knowledge base

**Required by the owner on 2026-12-26:** "a knowledge base is so necessary". It is how a decision made in one thread reaches the others. Only that is confirmed. An agent drafted the checks below, and the owner has not confirmed any of them.

**Outcome:** what is learned or decided in one place can be used everywhere it matters, without the person repeating it.

Example: one project has two threads, one settling requirements and one comparing tools. A requirement settled in the first changes what the second should look for.

| ID | The ADE must | Accepted when (draft) |
| --- | --- | --- |
| R-9.1 | Keep what was learned | Given a link, note, decision, or finished research, it is stored with its project, or with no project, and search finds it |
| R-9.2 | Reach every agent | Given an agent on any model, inside or outside the ADE, one command searches the knowledge base and one adds to it |
| R-9.3 | Say where each thing came from | Given any item, it shows its source, its date, and whether the person said it or an agent suggested it |
| R-9.4 | Separate settled from unsettled | Given an agent's suggestion, it is never shown as the person's decision |
| R-9.5 | Leave unrelated threads alone | Given a thread with no link to a project, nothing from the knowledge base is added to it unless it is looked up |

### Not settled

- Whether a settled decision reaches related threads by itself, or only when they look it up. If by itself, [R-1.5 and R-1.8](#r-1-one-long-chat-that-splits-into-topic-threads) need an exception for threads in the same project.
- Who confirms that something is settled.
- What happens to work and threads that relied on a decision when a newer one replaces it.
- What it is built on, and how private knowledge is kept out of public repos.

## R-10: agents use the same concepts without the screens

**Required by the owner on 2026-12-26:** the concepts are shared, agents must be able to understand and use all of them, and an agent should not need the UI.

**The general rule, confirmed by the owner the same day:** anything the person can do in the app, an agent can do too, through a command line or another API made for machines. R-10.1 is that rule. An agent drafted the other checks, and the owner has not confirmed them.

**Outcome:** the person gets great screens, agents get files and commands, and both work on the same facts.

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-10.1 | Let agents do everything the person can do in the app | Given any action or view in the app, a command or API does the same thing or returns the same facts, and an action leaves the same record |
| R-10.2 | Give everything an ID | Given anything the person points at, the agent receives its ID and can look up the rest |
| R-10.3 | Answer from the records | Given only the project's files and commands, an agent that has never seen the project can say what to do next, why it matters, and what rests on an untested assumption |
| R-10.4 | Keep permission separate from ability | Given an action behind a project's hard gate, the command exists, and it asks the person before it runs |

### Not settled

- Whether an agent can ever give the person's own approval. In the working app, only the person's click on Approve passes a box. The rule above would give that a command too, so it needs a way to tell the person from an agent.

## R-11: help the person follow rrstack's product thinking

**Required by the owner on 2026-12-26:** an ADE that helps the person follow the product development thinking in rrstack, from the problem to what was learned after launch. The skills that hold it are [product-discovery](../../core/skills/product-discovery/SKILL.md), [product-model](../../core/skills/product-model/SKILL.md) and [decision-tree](../../core/skills/decision-tree/SKILL.md). The owner confirmed every check below by 2026-12-27, after seeing mockups.

**Outcome:** the person and every agent can see what the project is betting on, and work moves in an order that respects it.

[R-6](#r-6-direction-that-is-tracked-called-and-remembered) covers the steps a bet goes through and what is remembered about it. This covers what the person sees and what gets worked on. A bet is an assumption in the project's files.

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-11.1 | Order work around untested bets | Given a high-risk bet nobody has tested, the person is asked to approve its test, features already under way get finished, and new work goes first to features that don't rest on it. If the test fails, everything that rests on it stops |
| R-11.2 | Show each bet | Given a bet, the person sees its evidence, its cheapest test, the pass mark set before that test, and everything that rests on it |
| R-11.3 | Show the whole plan | Given 50 features, the person can still read them all by area and milestone, and each milestone shows its "done when" test |
| R-11.4 | Compare results with targets | Given a launched feature, on a date set beforehand, its results are shown next to the targets set before launch, with a suggestion to keep, change, or drop it |
| R-11.5 | Give one answer to "what next" | Given the same project, one command gives the person and every agent the same next piece of work, following R-11.1 |

A small test on 2026-12-26 supports R-11.5. It used one free model and a made-up project with 8 features. Given no rule, 8 agents chose 3 different features. With the rule written in the files, 5 of 6 chose the right one. With a trial command that applies it, 6 of 6 did.

## Also asked for

The owner has asked for these before, for the ADE or for earlier tools like it. Each needs its own checks before it is built.

| Area | What the owner wants |
| --- | --- |
| Little supervision | Agents keep going and list what they decided. They stop only at a hard gate |
| Above the code | Most of the screen explains the product and system. Quick code edits in place are useful but minor |
| Keep work moving | Agents work around the clock without the person's computer, make reversible decisions themselves, and can be paused at any time |
| The person's own tasks | Things only the person can do are tracked next to the agents' work |
| Catching up | A short account of what was done and what is next, with detail only on request |
| Checking work | Try the running product, with sample data and steps to follow, instead of reading code |
| Agents | Definitions, skills, and tools are managed in one place. Cheaper models do most of the work, and stronger ones make judgment calls |
| Where it runs | A server with a web app, local first and hosted later, and perhaps a desktop app |
