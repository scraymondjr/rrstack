# ADE requirements

Features the owner requires, whatever tool or code ends up providing them. The purpose and tradeoff rules are in [`CHARTER.md`](CHARTER.md).

## R-1: one long chat that splits into topic threads

**Required by the owner on 2026-12-26.**

**Outcome:** the person keeps one long-running chat, goes deep on several topics at once, and never has to stop or restart the main chat to do it.

```mermaid
flowchart LR
  you[Person] <--> main[Main chat]
  main -->|brief| a["Topic A thread<br/>strong model"]
  main -->|brief| b["Topic B thread<br/>cheaper model"]
  a -->|short report| main
  b -->|short report| main
  a -->|decisions| log[Activity log]
  b -->|decisions| log
```

| ID | The ADE must | Accepted when |
| --- | --- | --- |
| R-1.1 | Create threads automatically from the different topics in one chat | Given a chat that covers three topics, each gets its own named thread without the person setting one up |
| R-1.2 | Keep the main chat usable while threads work | Given two threads at work, a new message in the main chat is answered without waiting for them |
| R-1.3 | Let the person go deep in any thread | Given an open thread, the person can read it, reply in it, and return to the main chat |
| R-1.4 | Send later messages to the right thread | Given a follow-up on an earlier topic, it reaches that topic's thread and no duplicate is made |
| R-1.5 | Give each thread only the context it needs | Given a new thread, it starts from a brief and not the whole chat, and keeps the constraints the person stated |
| R-1.6 | Mix models | Given two threads, each can run on a different model or provider |
| R-1.7 | Bring results back | Given a finished thread, the main chat gets a short report that links to the thread |
| R-1.8 | Look things up across threads | Given a question about another thread, the answer names the thread it came from and puts settled decisions ahead of brainstorming |
| R-1.9 | Record decisions | Given a decision made in a thread, it is in the activity log with a link to that thread |
| R-1.10 | Let the person fix a wrong split | Given a thread that should not exist or has the wrong topic, the person can merge, rename, or dismiss it without losing messages |

### Not settled

- Whether a thread opens silently or is suggested first when a topic is only being discussed, with no work asked for. Test both in the [Pi Roam trial](DISCOVERY.md#pi-roam-trial).
- Whether threads save money. See [assumption A-6](DISCOVERY.md#riskiest-assumptions). The owner wants the feature for parallel focus too, so a poor cost result changes how it is built, not whether it is required.
