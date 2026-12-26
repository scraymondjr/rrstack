# ADE discovery

The evidence behind [`CHARTER.md`](CHARTER.md): what to build in which order, what could prove the plan wrong, and what already exists. It follows the [product-discovery](../../core/skills/product-discovery/SKILL.md) skill. Checked on 2026-12-25.

## What the ADE needs, in order

Build the records before the screens. [`AGENTS.md`](AGENTS.md#milestones) turns this into milestones.

| Order | Need | Exists | Missing |
| --- | --- | --- | --- |
| 1 | One activity log | An add-only log of approvals and applied drafts, and agent sessions in SQLite from agent-history | The person as an actor, and links between the two |
| 2 | Records for many projects | One project folder and nine boxes | Products, projects, and milestones as files |
| 3 | Asks | Approve or change on a box, tied to the exact words shown | Tasks for the person, and a drafted entry when one is finished |
| 4 | Commands | A web page and its server | A command line and an agent tool for every action |
| 5 | Services | Nothing | A record per service, checked against the code |
| 6 | Agent definitions and events | Written roles in multi-agent-build, and one read-only Claude helper | A definition file, triggers, and something to run them |
| 7 | Views | Checked choices, tables, flows, and previews | Views that read the new records |

Needs 1 to 3 are enough to stop losing track of work done by hand.

## Riskiest assumptions

A-1 matters most, because it could mean most of this does not need building. The owner chose to start with the activity log, so A-1 does not block milestone 1. Test it before starting milestone 2.

| ID | Assumption | Type | Evidence so far | Risk | Test | Passes if | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A-1 | An existing tool plus a little glue is not enough | viability | Mixed, see below | high | Run one real project in Linear for a week | It misses 2 or more of the 5 target outcomes | untested |
| A-2 | People confirm drafted entries instead of ignoring them | usability | Requested by the owner, not tried | high | Have agents draft entries in a plain file for 5 days | 8 of 10 finished tasks get logged | untested |
| A-3 | One log can answer "what did I do?" | desirability | None | high | Ask 10 questions about last month using git and agent-history | 8 of 10 answered. The misses show what to capture | untested |
| A-4 | Plain files hold up with several agents writing | feasibility | 800 of 800 entries kept, see below | med | 4 agents add 200 entries each at once | None lost or garbled | passed 2026-12-26 |
| A-5 | Agents can keep the services list right | feasibility | None | med | Scan two real repos and compare with a list made by hand | Nothing missing | untested |
| A-6 | Splitting topics into isolated threads costs no more than one long, well-cached chat, and threads rarely miss context they needed | feasibility | Mixed, see below | high | Run the same long, multi-topic conversation both ways in the Pi Roam trial | Total cost, including sorting messages by topic, is no higher, and at most 1 in 10 threads needs context from the main chat | untested |

## Pi Roam trial

[Pi Roam](https://github.com/earendil-works/pi/tree/f4d54657ec30cf62eb06c276c3fe34b0fc44802a/apps/roam) ([MIT](https://github.com/earendil-works/pi/blob/f4d54657ec30cf62eb06c276c3fe34b0fc44802a/LICENSE)) is a candidate for sessions, asks, and screens. The owner chose on 2026-12-26 to try it after milestone 1.

**Result on 2026-12-26: build the ADE on Pi Roam.** Threads, records, pictures and one of the ADE's own screens, the project page, worked in a sandbox with made-up projects and scripted answers. Pi Roam 1.12.0 has no code for sending alerts to a phone, and no other backbone was tried. Asks on a phone and real costs were not tried. See [the results and screenshots](roam-trial/README.md).

**Setup:** one low-risk project, in a sandbox, with no live credentials. ADE files stay the source of truth. Pi Roam is a public alpha, gives agents full access to the machine by default, and says backups are "coming soon".

| Part | Try | Passes if |
| --- | --- | --- |
| Records | A small plugin that shows the activity log, searches it by text, actor, project, and date, and adds an entry | A Pi Roam session and an outside agent both write to the same log, and the plugin still works after a Pi Roam update |
| Asks | An agent stops for an answer | The ask reaches the person's phone and the answer returns to the agent |
| Pictures | An agent adds a diagram and a before and after screenshot | Both show as images on a computer and a phone, and an older version still opens |
| Topic threads | [continuo](https://github.com/giuseppeg/pi-continuo/tree/03c8a38b9010d0876681d56b8d273ee114dbac12) ([MIT](https://github.com/giuseppeg/pi-continuo/blob/03c8a38b9010d0876681d56b8d273ee114dbac12/LICENSE)) unchanged, compared with a small plugin that opens a plain, separate Pi Roam session for each new topic | Each check in [R-1](REQUIREMENTS.md#r-1-one-long-chat-that-splits-into-topic-threads) is marked passed, or has a known way to build it |

What each candidate appears to cover, from its documentation only:

| Requirement | continuo | [model-mixer](https://github.com/scraymondjr/model-mixer/tree/9eeef8037dbc37cc8b2eca1c9441164c871f1b19) (the owner's, no license file) |
| --- | --- | --- |
| Main chat stays free and threads can be opened (R-1.2, R-1.3) | Yes | No |
| Threads from topics (R-1.1) | Only from work the person asks for | A topic list is specified, with no threads |
| Mixed models (R-1.6) | Yes, with fallbacks | Yes |
| Thread starts without main chat context (R-1.5) | No, the main chat writes the opening message from what it knows | Separate scopes, not loaded into each other |
| Thread stays out of the main chat (R-1.7) | No, its answer always goes back, though it need not wake the main chat | Yes, by default |
| Connect on request (R-1.8) | Messages and search between chats | Lookups that name their source |

continuo did not isolate threads in the trial. A small plugin that opens a plain, separate session did.

**Evidence on A-6:** in model-mixer's three live runs of one scenario, a rolling summary changed cost by -5.5%, -22.7%, and +24.6% against the full chat. Always briefing a second model changed it by +102.5%, +126.9%, and -9.7%. None of these runs used topic threads, and all of them carried context between models, which isolated threads do not.

### A-4 result

Tested on 2026-12-26 with Node 24 on Linux, on a local ext4 disk. No lock was needed.

| Test | Result |
| --- | --- |
| 4 processes start together and add 200 entries each, up to about 12 KB a line | 800 of 800 present, readable, and in each writer's order, in 25 of 25 repeat runs |
| The same through `node log.mjs add`, one process per entry | 800 of 800 present and readable |

The writers really overlapped: in the runs checked, the writer changed more than 700 times in 800 lines. The first test runs in `npm test`. macOS and network drives were not tested.

## What already exists

- **Agent runners are crowded.** A [GitKraken comparison](https://www.gitkraken.com/blog/6-agentic-development-environments-compared-2026) covers six, and GitKraken sells one of them. It describes them in terms of tasks, sessions, and worktrees. It does not say whether any track work done by hand, services, or product decisions.
- **Linear is the closest match.** [Its agent](https://linear.app/docs/linear-agent) works with projects, milestones, documents, and activity history, and automations can start from events. That page does not mention recording work done outside Linear or tracking services.

The gap to aim at is one record of the person's work, the agents' work, and what each product runs on. Running agents in parallel is already well served.
