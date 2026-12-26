# Pi Roam trial

**Recommendation: build the ADE on Pi Roam**, for its chats, its threads and its own screens. One thing could still change that: Pi Roam 1.12.0 has no code for sending alerts to a phone, so asks need a plugin that has not been tried. No other backbone was tried. Keep the activity log, picture files and project records as ADE files outside it, so leaving stays possible.

Four small plugins, tried on 2026-12-26 with made-up projects, covered the topic threads, records and pictures parts of [the trial](../DISCOVERY.md#pi-roam-trial), and one of the ADE's own screens. Every answer in these screenshots is scripted. No real model, key, project or phone was used.

![The project page: projects on the left, the current design, next steps, features and research in the middle, a chat about the project on the right](results/project-computer.png)

*The ADE's project page, drawn by a plugin inside Pi Roam. The chat on the right is Pi Roam's own.*

| Main chat, with a thread per side topic | The sourdough thread: only those words arrived |
| --- | --- |
| ![Main chat. The sidebar lists Tally app, Sourdough and WebSockets](results/threads-main-computer.png) | ![The Sourdough thread, holding one question and its answer](results/threads-side-topic-computer.png) |

| Before and after | A picture in the chat |
| --- | --- |
| ![The Tally home screen before and after, side by side](results/pictures-before-after-computer.png) | ![The new home screen shown as an image in the chat](results/pictures-chat-computer.png) |

| Phone width: threads | Diagram | Before and after | Full screen |
| --- | --- | --- | --- |
| ![Main chat on a phone](results/threads-main-phone.png) | ![System diagram on a phone](results/pictures-diagram-phone.png) | ![Before above after on a phone](results/pictures-before-after-phone.png) | ![Older diagram filling a phone screen](results/pictures-full-screen-phone.png) |

More: [older version open](results/pictures-older-version-computer.png), [diagram on a computer](results/pictures-diagram-computer.png), [newest picture](results/pictures-newest-computer.png), [chat pictures on a phone](results/pictures-chat-phone.png).

## Results

Each check ran on Pi Roam 1.11.0 and 1.12.0, starting fresh on each. Updating a Pi Roam that already holds data was not tested.

| Part | Result | Not shown |
| --- | --- | --- |
| Topic threads | 8 of 10 [R-1](../REQUIREMENTS.md#r-1-one-long-chat-that-splits-into-topic-threads) checks pass, 2 are partial | R-1.10 is partial: rename, archive and restore work, but merging two threads is not built. R-1.9 is partial: threads need no project, but linking a thread to a project's log is not built. For R-1.6, both providers were scripted |
| Records | A Pi Roam agent and an outside agent wrote to one log, and the Pi Roam agent found the outside entry | There is no screen for the log, only agent tools |
| Pictures | A diagram and a before and after pair show as images at 1280 and 390 pixels wide, in the chat and on a page of their own. An older version opens with its date, and after a restart | No search, side by side in the chat, out-of-date marks, adding from outside Pi Roam, or real phone. Pictures belong to one chat, not a project |
| Asks | Not tried. A search of 1.12.0 found no code for sending alerts to a phone, so this needs a plugin and a real phone | Everything |
| The ADE's own screens | The project page fills the window, with Pi Roam's bar and sidebar gone and its chat working beside the page. A new design or status appears without a reload. Each chat's model gets its own project's page and no other's. It fits [1280](results/project-computer.png) and 390 pixels wide ([page](results/project-phone.png), [chat](results/project-chat-phone.png)), and [a project with no design](results/project-empty-computer.png) works | The chief of staff and feature screens. Agents can add designs but not change the rest of the page, which the test fills in. Pi Roam's own screens still look like Pi Roam |

### How threads stay isolated

The `topics` tool passes on only text copied word for word from the person's newest message, and refuses anything else. The one exception is `share`, which adds main chat text. The model is told to use it only when asked, but code does not enforce that. With the word-for-word check removed, its test fails, as it should.

The test reads the thread's first model request and looks for main chat words. It also checks that a finished thread neither wakes the main chat nor appears in its next request.

### Does a model spot the topics?

*A simulation, not a run in Pi Roam:* Claude Sonnet and Claude Haiku each got the tool's description and [24 messages](results/topic-sorting.md) in one prompt, once. Both sorted every clear-cut message as intended. They differed on three judgment calls.

### continuo

[pi-continuo](https://github.com/giuseppeg/pi-continuo/tree/03c8a38b9010d0876681d56b8d273ee114dbac12) ([MIT](https://github.com/giuseppeg/pi-continuo/blob/03c8a38b9010d0876681d56b8d273ee114dbac12/LICENSE)), unchanged, does not isolate threads. Its main chat's model sees each finished thread's answer (R-1.7). Nothing stops that model from writing main chat context into a thread's opening message (R-1.5). The test scripts it to do so; how often a real model would is unknown.

### Cost

**An estimate, not a measurement.** It compares a side topic in its own thread with the same topic kept in the main chat.

| Main chat length | 1 message | 3 messages | 8 messages | 8, all typed in the main chat |
| --- | --- | --- | --- | --- |
| 5,000 tokens | +87% | +9% | -15% | +18% |
| 20,000 tokens | +90% | -1% | -28% | +37% |
| 50,000 tokens | +93% | -11% | -43% | +56% |
| 100,000 tokens | +96% | -19% | -54% | +71% |

So threads should save money on deep dives if follow-ups are typed in the thread, and cost more for one-off questions. The absolute cost of a one-off question is small either way.

It assumes 40-token messages, 600-token answers, 20 more main chat turns afterwards, cached input at 0.1 times the price of normal input, cache writes at 1.25 and output at 5. A new thread starts with about 3,300 tokens of Pi Roam's own instructions, which is what the test model's counter reported. [Assumption A-6](../DISCOVERY.md#riskiest-assumptions) stays untested until real models run it.

## Why build on it

- **It fits the requirements that were tried.** Isolated threads, pictures and the project page each took one small plugin.
- **It already has** sessions, a phone layout, archive and per-session models, which the ADE would otherwise have to build.
- **The plugins ran unchanged on two releases.**

Risks to handle before real work:

| Risk | What to do |
| --- | --- |
| Public alpha, first released 2026-12-21 | Pin the version, and run these checks before each update |
| Agents can reach the whole machine by default | Keep it in a sandbox. This one had no network, which real models need |
| Its docs call backups "coming soon" | Keep the log and picture files outside it, and back them up. Picture titles and version order are only in Pi Roam's database today, though the log has each title, reason and file |
| Real cost and phone asks are unknown | Test both before depending on them. They need the owner's approval |

Stop and reconsider if asks can't reach a phone, or real costs are much worse than the estimate.

## Run it

Needs Docker. The container gets no network, mounted folders or keys.

```bash
docker build --build-arg ROAM=1.12.0 -t ade-roam-trial:1.12.0 .
./run.sh 1.12.0 threads      # also: log, pictures, screens, project, continuo, types
./run.sh 1.12.0 pictures results   # also saves the screenshots
```

| File | What it is |
| --- | --- |
| `plugins/` | The four trial plugins. Prototypes, not for real use |
| `instrument.mjs` | Makes Pi Roam's scripted test model record each request, inside the container only |
| `fixtures/` | The made-up pages the pictures are taken from |

The plugin code was written for this trial. It follows the recipes in [Pi Roam's docs](https://github.com/earendil-works/pi/tree/f4d54657ec30cf62eb06c276c3fe34b0fc44802a/apps/roam/docs) ([MIT](https://github.com/earendil-works/pi/blob/f4d54657ec30cf62eb06c276c3fe34b0fc44802a/LICENSE)) and, for the thread store, ideas from pi-continuo at the commit above.
