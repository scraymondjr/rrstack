# ADE ontology

The words the ADE uses, what each one means, and how they relate. Use these names in files, commands, and screens. The reasons are in [`CHARTER.md`](CHARTER.md).

**Version 4, decided 2026-12-26**, with the [charter](CHARTER.md#decisions).

## Map

```mermaid
flowchart LR
  idea[Idea] -->|becomes| project[Project]
  project -->|builds| product[Product]
  product -->|runs on| service[Service]
  project -->|passes| milestone[Milestone]
  product -->|offers| usecase[Use case]
  milestone -->|bundles| usecase
  milestone -->|splits into| task[Task]
  actor[Actor] -->|does| task
  task -->|runs in| session[Session]
  session -->|makes| artifact[Artifact]
  session -->|writes| entry[Entry]
  gate[Gate] -->|raises| ask[Ask]
  ask -->|logged as| entry
  entry -->|shown in| view[View]
```

All work, by the person or by agents, ends up as entries in one log.

## Product and project

A product lasts. A project is an effort that ends.

| Situation | Product | Project |
| --- | --- | --- |
| Adding payments to Example Desk | Example Desk | Take payments |
| Example Desk, after work on it stops | Still exists | Archived |
| Reviewing someone else's open source code | None | The review |
| Something worth building one day | None yet | None yet. It is an idea |

A new product starts with one project, so the split only shows when a second effort begins. A product usually has one active project. The others are next, paused, finished, or stopped.

## What is planned

| Term | Means | Rule |
| --- | --- | --- |
| Idea | Something that might be done | Becomes a project when it starts |
| Bet | An idea given limited time or money, to find out if it is worth more | Has a pass mark before it is tested, and ends kept, changed, retired, or no longer needed |
| Question | Something to find out | Closes with an answer, or as no longer needed |
| Project | An effort with a goal, a charter, and an end | Builds one product, or none |
| Product | Something people use | Has services, use cases, and any number of projects |
| Milestone | A checkpoint with a test | Passes only when its test does |
| Use case | One thing a person or agent can get done | Belongs to the product and keeps its ID |
| Task | Work small enough for one session | Can belong to the person or an agent |
| Service | Something the product needs to run, such as a host, a database, or a payment API | Records test or live, where the key is kept (never the key), and what breaks without it |

## Who does it

| Term | Means | Rule |
| --- | --- | --- |
| Actor | The person, an agent, or a rule | Every entry names one |
| Agent | A definition: job, triggers, tools, limits, and what done means | Changing the definition changes the behavior |
| Role | The hat an agent wears on a project, such as reviewer | One agent can hold several |
| Chief of staff | The agent the person talks to first, which works across every project | Uses the same commands as the person |

## What happened

| Term | Means | Rule |
| --- | --- | --- |
| Entry | One line in the activity log: who, what, why, when | Never edited, only corrected by a new entry |
| Decision | An entry that records a choice and its reason | Made by the person or an agent |
| Session | One run of an agent | Opens into its messages and actions |
| Main chat | The long-running conversation the person keeps coming back to | Stays usable while threads work |
| Thread | A separate conversation about one topic | Isolated: shares nothing with the main chat unless the person connects them. Needs no project |
| Chat about one thing | A conversation attached to an artifact, a decision, a use case, or a whole project | Starts with that thing and what is linked to it, and lists what it was given |
| Topic | One subject within the main chat | Folds to a line with its name and how it ended. It is not a thread: it stays in the main chat |
| Artifact | A file or output that can be opened | Can be the proof for a test |
| Picture | An artifact seen as an image: a diagram, screenshot, or chart | Every version is kept and linked to the entry that explains it |
| Ask | Something waiting on the person: decide, do, or answer | Closing it drafts the person's log entry |
| Gate | A rule that turns an action into an ask | Lives in a charter or an agent definition |
| View | A page or chart drawn from the records | Never the only place a fact lives |

## Zooming in

1. **Milestone:** what got finished
2. **Entry:** what each actor did toward it
3. **Session:** how an agent did it
4. **Action:** each command it ran, and the result

## Names that clash today

Eight words mean different things across this repo. In `tooling/ade`, use the last column. The skills in `core/` keep their own wording.

| Word | Used today for | In the ADE |
| --- | --- | --- |
| Project | A folder path in [agent-history](../../core/skills/agent-history/agent_history/schema.py), one followed folder in the workbench, a whole product in an earlier mockup | An effort. Call the folder a repo |
| Assumption | A belief to test in [product-discovery](../../core/skills/product-discovery/SKILL.md), a choice an agent already made in an earlier mockup | A belief to test. The other is a decision |
| Done | Built but not verified for a use case, accepted after review for a task | Accepted. Call the use case state "built" |
| Milestone | Use cases plus an exit test in [product-model](../../core/skills/product-model/SKILL.md), a list of build steps in earlier ADE notes | Always has a test. The nine boxes become a ready-made set of milestones |
| Gate | A hard gate that pauses work, easily confused with an exit test or an approval | Only the rule that pauses work |
| Log | `BUILD-LOG.md`, `log.jsonl`, `DECISIONS.md`, and discovery's `log.md` | One activity log. The rest are filtered views of it |
| Coding agent | The same role as "worker" in [multi-agent-build](../../core/skills/multi-agent-build/SKILL.md) | Worker |
| Charter | Overlaps discovery's `brief.md` and `success.md` | One page on top that links to them |

The product model folder also has two names: the skill writes to `product/`, and the workbench reads `product-model/` unless `ADE_MODEL_DIR` is set.
