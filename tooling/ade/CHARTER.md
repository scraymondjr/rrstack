# ADE charter

What the ADE is for, and how to settle a tradeoff while building it. Terms are defined in [`ONTOLOGY.md`](ONTOLOGY.md). The assumptions behind this page, and the build order, are in [`DISCOVERY.md`](DISCOVERY.md).

**Version 3, decided 2026-12-26.** Version 2 was decided the same day, and version 1 on 2026-12-25. To change it, edit this page, raise the version, and add the reason under [Decisions](#decisions).

The ADE is where one person runs several products with agents. It keeps what exists, what happened, and what is waiting on the person.

```mermaid
flowchart TB
  views["Views<br/>pages and chat, different for each project"]
  subgraph kernel["ADE kernel"]
    direction LR
    records["Records<br/>products, projects, milestones, services"]
    log["Activity log<br/>what the person and agents did, and why"]
    asks["Asks<br/>what is waiting on the person"]
    commands["Commands<br/>every action, for people and agents"]
    events["Events<br/>a new log entry can start an agent"]
    definitions["Agent definitions<br/>job, triggers, tools, limits, done"]
  end
  outside["Coding agents, git hosting, hosting and services"]
  kernel -->|feeds| views
  kernel <-->|connects to, does not replace| outside
```

The kernel holds no opinion about what an agent may do. That lives in the agent's definition or a project's charter.

## 1. Problem & Customer

- **Customer:** one person running several products at once with agents.
- **Problem:** the work moves faster than that person can keep track of it.
  - Work done by hand is not recorded, so it is forgotten.
  - Project state is spread across files, agent sessions, git hosting, and service dashboards.
  - The current workbench follows one project at a time.

## 2. Target Outcomes

| Outcome | Target | Today |
| --- | --- | --- |
| Pick any project back up | State and next step clear in 1 minute | One project only |
| Find what was done, and why | 9 of 10 questions answered in 30 seconds | Approvals and applied drafts are logged. Other work by hand is not |
| Work continues without the person | 3 or fewer asks per project per day | Not measured |
| Nothing runs unseen | Every service listed for every product | Not recorded |
| Agents can run all of it | Every action has a command | Actions go through the web page |
| Go deep on several topics without leaving one long chat | Every check in [requirement R-1](REQUIREMENTS.md#r-1-one-long-chat-that-splits-into-topic-threads) passes | One conversation at a time, with no topic threads |
| Understand a project by looking, not reading | Every check in [requirement R-2](REQUIREMENTS.md#r-2-pictures-first-and-kept) passes | Mostly text. Pictures are scattered across files and sessions |

## 3. Non-Goals (Anti-Scope)

- Replacing coding agents, git hosting, or a code editor
- Deciding what agents are allowed to do
- Forcing one way of working on every project
- Tying itself to one model, cloud, or database vendor
- Team accounts and permissions, for now

## 4. Tradeoff Rules

- A correct record > a better screen.
- Files as the source of truth > a second copy of the facts.
- Logging a reversible choice > asking about it.
- Behavior in a definition > behavior built into the kernel.
- An existing skill or term > a new one.

## 5. Hard Gates

These apply to building the ADE itself:

- Spending money
- Emailing or texting real people
- Using live credentials
- Going public or deploying for real users
- Deleting data

## Decisions

The owner settled the first four for version 1 on 2026-12-25, the fifth for version 2 on 2026-12-26, and the last for version 3 the same day.

| Question | Decision | Why |
| --- | --- | --- |
| Are product and project separate? | Yes. Hide the split until a product has a second project | Services outlive any one effort, and some projects have no product |
| Who owns a project's hard gates? | That project's charter. The kernel only pauses, asks, and records | A default list in the kernel would decide what agents may do, which is a non-goal |
| Who is it for? | One person first | Sharing it adds accounts and permissions to every record |
| What gets built first? | The activity log, with the person in it as an actor | It answers the stated problem, and every other part writes to it |
| Must one long chat split into topic threads? | Yes, however it is built. Threads are isolated by default | The person wants to go deep on several topics in parallel and keep the main chat going. A side question often needs nothing from the main chat |
| How is information presented? | As pictures first, and the ADE stores them well | Reading long text is a strain, and images give the person the most for the least effort |
