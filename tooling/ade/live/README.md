# Live ADE

One place to direct many software products while agents do the work. It runs on your computer, over the records already there.

```bash
node server.mjs               # http://127.0.0.1:4750, or set PORT
node --test live.test.mjs
```

It needs Node 24 or later and Herdr Core (`hc`), which runs the agents' terminals.

## How work moves

| Part | What it is |
| --- | --- |
| Chief of staff | Claude, seeing every product through read-only tools. It prepares replies, tasks and goals. You press Send. |
| Session | One for a product's strategy, and one for each project. Each has its own lead, goal and guardrails. |
| Lead | The one agent you talk to in a session. It hands out work with `ade.mjs`, using a key that opens only its session. |
| Agent | Does one task in its own copy of the repo. It can be Claude Code, Codex, Antigravity, OpenCode, Pi, or Claude in the cloud. |
| Keep going | Off: work a lead asks for waits for your OK. On: it starts by itself, up to a daily limit. |

An agent on this computer is told not to commit or push. It writes `ADE-DONE.md` when it is finished, and then the ADE saves the work. It opens a pull request by itself only in a private repo whose owner is in `cloudOwners`. Files that look like secrets stop the save, and so does strategy work that touches the app. Nothing merges or goes online without your click. What the ADE would merge by itself is [shown, not done](#what-the-merge-rules-would-do).

To add another agent, add a line to `HARNESS` in `harness.mjs`.

## What the merge rules would do

The ADE is meant to merge low-risk agent work by itself and ask you about the rest. For now it only shows what it would do: nothing is merged, split or sent back. See it on the Work page, and on each pull request.

When an agent's pull request has passed every check, a Claude that did not write it, and has no tools, compares it with the task (`review.mjs`). This happens only where Keep going is on, and only for pull requests the ADE's own agents opened. A review stops counting when the commits, title, description or target branch change, or when the main branch gets other rules or workflows. One that fails is tried once more.

| Risk | What it would do |
| --- | --- |
| Low | Merge it |
| Can be split | Have it broken into smaller changes, each useful and safe alone |
| High | Ask you |

- **Problems** would go back to the agent, at most 3 rounds, then to you. An open question goes to you.
- **Facts are always high,** and no model can lower them (`risk.mjs`). They are file names (the old one too, after a rename), file kinds and code that can mean only one thing, never words in prose, comments, docs or tests:
  - database migrations and schemas, and SQL that changes structure or deletes
  - delete calls to outside services, and commands that wipe files
  - deploy and hosting setup
  - workflows, every file they run, install hooks, and test and lint setup
  - sign-in, permission, encryption and secret modules, and security rules
  - rules for agents, and the ADE's own code that decides, merges, launches or removes
  - links to other files or repos, hidden characters, keys, and anything that cannot be read in full or is longer than the reviewer can take
- **Signs are questions.** Words such as "token", "delete" or "payment", a role check, saving a file, or text aimed at a reviewer do not decide alone. The reviewer says for each file and line whether the danger is real, and why. One it finds real, is not sure of, or leaves out makes the change high.
- **The page shows both:** the facts, and each sign with its answer. When a fact decides, the reviewer is not asked, so there are no answers.
- **The reviewer can raise a risk** without any sign. Unsure counts as high, and so does a review that fails.
- **The repo's own rules win.** They are read from the main branch, never from the pull request. If `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `CONTRIBUTING.md` or `GOVERNANCE.md` leaves merging to a person, or GitHub wants an approval, it would ask you.
- **Going online on merge is high too:** `launch: on merge`, or an `online` address or `builds` without a launch command, in `product/product.yaml`; a workflow that deploys after a merge, itself or through a script; a workflow that calls one in another repo, which is not read; or hosting that nothing explains, found by its file or by the name of a check such as Vercel.
- **Not known** is shown instead of a risk while the repo's rules cannot be read.

### Not covered yet

Settle each of these before merging is turned on. While the ADE only shows what it would do, they can make a risk wrong, and nothing more.

- **Files the rules lean on are not facts themselves:** the key patterns in `inventory.mjs`, the settings passed to Claude (`KEEP_ENV`) in `chief.mjs`, the check results in `sources.mjs`, a new route or tool that calls `drive.reviewed`, and the tests of these rules.
- **Facts can be hidden** by comment tricks, or by putting live code under `tests/` or `examples/`. Words in it still raise signs.
- **Other languages:** the code patterns are mostly for JavaScript, SQL and shell commands. Other languages are covered thinly.
- **Text aimed at the reviewer** is a sign, so it is cleared by the same model it tries to steer.
- **The moment of merging:** the commit, checks, approval and rules are not read again right then.
- **Skipped checks** count as passed.
- **Pictures** are never looked at.
- **Repeated feedback:** an agent that gets its problems back again and again can learn what gets past the reviewer.
- **Anything else** with no fact and no sign is left to the reviewer, which reads the whole change but cannot run it.

## Where things come from

| On the page | Comes from |
| --- | --- |
| Products | Git repos in `~/Code` with commits in the last 45 days. A repo listed in `companies` is not a product: each folder in its `products/` is one. |
| Open chats, and what they ask you | `claude agents --json`, and the end of each chat's file |
| Topics and decisions | An optional SQLite file of past chats (`topicsDb`) |
| What came of a topic, and what was really said | The chat's own file in `~/.claude/projects`, and the commits and pull requests it made |
| Name, one line, direction and written decisions | `product/product.yaml` and `product/direction.md` in each repo. See [the product-model format](../../../core/skills/product-model/reference/format.md) |
| Milestones and use cases (features) | `product/` in each repo, as the product-model skill writes it. Every use case is read, with or without a milestone or a milestones file |
| Knowledge subjects and map areas | Worked out by a small Claude model from the records above. A map made without a feature list says it is a draft. |
| Pull requests | `gh` |
| Work on this Mac | Git in the repo's folder and each of its worktrees, and `gh` for pull requests |
| Diagrams | `.excalidraw` files, drawn in the page, with "how it fits together" first. Nothing under `docs/pr/` counts, because it shows one pull request. The ADE's own are in [`../docs`](../docs/README.md) |
| Inventory: services | Hosting set up in the repo (`wrangler`, `vercel.json`, `fly.toml` and others), and services you or an agent wrote down |
| Inventory: Cloudflare account | `account_id` in the product's wrangler file, else who `wrangler whoami` says is signed in on this computer. Only account names and IDs are kept |
| Inventory: plan, and other accounts | Only what you or an agent wrote down. Otherwise "Not known" |

## Settings

Optional, and outside the repo, in `~/.config/ade/live.json`. The names and defaults are in `loadConfig` in `sources.mjs`. Messages, sessions and keys are kept in `~/.local/share/ade-live`, readable only by you.

Not connected yet: product bets, live hosting status, and in the inventory: costs, renewals, things nobody uses, looking up a plan, and looking up any account other than Cloudflare's. The page says so where it matters.

## Conversations, steps and terminals

- **Full width:** any open item can fill the page. A chat then shows its recent back and forth, and a question with numbered options becomes buttons that fill in the answer for you to send.
- **Steps for you:** when an agent asks you to do something by hand, Claude turns that message into a checklist that stays put (`guides.mjs`). Links are kept only if the agent wrote them, and commands only if they stand whole in its message: a line in a code block for a shell (or with no language), a line after a `!` or `$` prompt, or a full piece of inline code. If any line of a code block is unfinished or opens or closes a shell block, no line of it counts. Once a command changes the shell for later ones (such as `cd`, `export` or `A=1`), no command after it in that message gets a Run button, because each Run starts in the project's folder. Those can still be copied. A question asked inside a step goes to a helper that can only search the web, so the agent's chat is left alone.
- **Terminal:** the panel at the bottom runs real terminals through Herdr (`terminals.mjs`, `term_view.py`, `terminal.js`), so they outlive the page. It can also show an agent's own terminal. It needs `python3` and Herdr Core's `hc`. The display is xterm.js, copied into `vendor/`.
- **Safety:** a terminal can do anything you can, so opening, reading and typing all need the page's token, and the app answers only this computer. This keeps out other websites, and pages left from before a restart. It does not keep out other programs running as you: they can ask the app for the token.

## Changing things by telling an assistant

The app is an MCP server for its own assistants (`/mcp`), with a new key for each run. The chief of staff and the helper inside a step use the same tools as the buttons (`edits.mjs`): change, add or remove a step, save something for later, bring it back, and correct or record a decision.

- **At once, with Undo:** these change only what the ADE keeps, so they happen right away and are written down.
- **Needs your Send:** anything that reaches an agent.
- **Kept apart:** a step's helper can change only its own checklist. A command that is not whole in the agent's message, or that depends on an earlier one, can be copied but has no Run button, also in a step saved earlier. A corrected decision stays corrected here, and the chat it came from is left as it was.

## Steps an agent builds

An agent that needs you to do something can build the step itself, from pieces the app draws (`blocks.mjs`): text, picture, before and after, QR code, link, command to copy, checklist, choice with a recommended option, answer box and status. Any agent can use `ask_owner`, `change_asked`, `remove_asked` and `read_answers`. A project's lead runs `ade.mjs blocks` to see the pieces, then `ade.mjs ask <file.json>`.

- **Answers go back as data:** pressing **Send my answers** sends them to the chat that asked, as soon as it stops working. They never go to another chat. An agent that is not an open Claude Code chat reads the answers itself.
- **Pieces, not pages:** an agent never sends HTML or script. Links must be `https`, files must be pictures, and commands can only be copied.
- **One-time codes:** a step marked private loses its pictures, links and codes when it is done. A link that seems to hold a code is refused without that mark.
- **Limits:** an agent or lead can have five lists open. These tools reach only the lists it built.

## Pictures in steps

A step shows the pictures and documents it depends on, such as a QR code the agent sent, even when an earlier message named them. The app keeps its own copy until the checklist is removed, because agents often save them in folders that get cleared. A link meant for a phone is shown as a QR code, drawn on this Mac. A link that seems to carry a secret stays a plain link.

## Opening something

**Needs you**, on the chief of staff, holds everything that waits for you, one decision at a time, in one order (`inbox.mjs`). Claude sorts it, puts each question in words that make sense without the chat, and says what waits on it. It sorts again when something new waits, at most every 3 minutes, and only while the app is open.

- **Answering:** press an answer, a number key, or Enter for the recommended one. The words on the button are the words sent to the chat, and the card shows the question in the agent's own words above them. A new sort never rewrites a card you have seen. You have 6 seconds to undo.
- **Order:** move an item with its arrows, and say why if you want it remembered. What it learned is under Knowledge, where you can remove it.
- **Not for you now:** items it thinks are settled, repeated, or waiting for an agent stay in sight with the reason. You can put them back. It never answers, merges or removes anything itself.

**Agents**, on the chief of staff, shows what every agent is doing now (`agents.mjs`), read from the records Claude Code keeps of each chat.

- **Timeline:** the last 3 hours of each open chat, with the helpers it started under it.
- **Graph:** you in the middle, chats around you, helpers and cloud agents further out. A purple line joins two chats that wrote to each other through Herdr.
- **Cloud agents** show when they started. The ADE cannot see their steps.

**Product map**, on a product's Product page, shows every use case, including those with no milestone. Search and agents (`read_product`) find them all too.

- **Its milestone:** a link that says "Planned for", or "Delivered in" once the use case is checked. The milestone's page lists its use cases.
- **When the records disagree:** if a use case's own file and the milestones file name different milestones, or two milestones list it, it says "Milestone unclear" and names both. Neither is chosen.
- **Automatic work** starts only use cases that a milestone lists. When it works toward a goal instead, the agent is told not to build the others, and a lead is told not to start them unless you ask. An unclear one that a milestone lists can start, and its agent is told it is unclear. **Wait for me** works on all of them.

**Running now**, on a product's System page, shows its latest build and whether its addresses answer (`live.mjs`). It checks when you open the page and needs no hosting key. A name that leads to a private address is not asked. A product lists what to check as `live`, `stays_off` and `builds` in `product/product.yaml`. A check that fails says "Unknown", never "off". Agents get the same from `read_product`.

**Launch** puts a product online, by your press only (`launch.mjs`). The Overview and **Running now** say whether the newest version is online: "Up to date", "3 changes are not online yet", or "Unknown" with the reason. In a repo with several products, only changes in the product's own folder are listed. A product says how with `launch`, `launch_in` and `online` in `product/product.yaml` ([format](../../../core/skills/product-model/reference/format.md)). With `launch: on merge` the page says "Goes online when you merge", and has no button.

- **Two presses:** the first shows the GitHub repo, the exact commit, the changes, the checks and the command. It says so when the repo or the command is not the one of the last launch. The second starts it. It is refused when checks failed or still run, when the commit is not on the main branch or is no longer the newest, when the repo or the command changed since you looked, or when a launch is already running.
- **What runs:** only the command committed on GitHub's main branch, in a clean copy of that commit. The app fetches it from GitHub into a clone of its own, in `~/.local/share/ade-live`, so nothing in your working folder can change what runs: no hooks, none of its git settings, no `node_modules`. It signs in to GitHub as `gh auth login` did. The first look at a product with a launch command clones its repo, which can take a while. The command gets your shell's own setup, and none of the app's keys. The copy is removed at the next launch, unless its command may still be running.
- **Online means the address says so.** When the command ends well but the address still shows the old version, it keeps checking for 15 minutes, then says it is not confirmed.
- **Waiting:** a command that stops on what looks like a question, or prints nothing for 2 minutes, says "Waiting for you" and opens its terminal, unless you have another one open. The app never types into it.
- **Agents can only ask:** the chief of staff, a project's lead (`ade.mjs launch`) and any other agent (`propose_launch`) prepare a card that waits for you. No tool or key they are given can start one. This is a rule, not a lock: a program that runs as you could imitate this page, as it could for every button here, or run the command itself.
- **Record:** who asked, which version, when, and how it ended, in `~/.local/share/ade-live/launches.json`. Lines that look like secrets are left out.

**Work on this Mac**, on a product's System page, says what is in its folder and its other copies, and whether any of it could be lost (`workHere` in `sources.mjs`). Unsaved work comes first, then commits that are only here, then what waits to merge. Finished copies are one line. What could not be read says so. It only reads, never cleans up, and goes by what git last fetched. It does not look at stashes, ignored files, or branches that no copy has open.

**Inventory**, across all products and on each product's System page, lists every outside service a product uses: its account, its plan, what it is for, where each fact came from and when it was checked (`inventory.mjs`). It looks up only when the page is open, waits at most 10 seconds, and keeps the answer for 2 minutes.

- **Cloudflare:** the product's own installed wrangler, run by this Node from an empty folder and without your key variables (it still runs as you, so it can read a sign-in saved in your home folder), or else the `wrangler` on this computer. When a `CLOUDFLARE_API_` key in the environment is how you sign in, only the one on this computer is asked. One committed to the repo is never run, and nothing is downloaded, installed or signed in to. Signed in to one account says so, without claiming the product is deployed there. Signed in to several, it lists them and says it does not know which.
- **Writing one down:** tell an assistant, or press **Write down a service**. It uses `record_service` and `remove_service`, at once with Undo, kept in `~/.local/share/ade-live`. A value that looks like a key, token or password is refused. Agents get the same from `read_product`.

**Decisions**, a page on every product and on the chief of staff, is one list of what was decided (`decisions.mjs`), from the repo's own decision documents and from past chats. What still holds comes first.

- **Three views:** All (newest first), By use case (then by requirement), and By session. The view and the words you typed are in the address. Typing also searches the full text of decisions in the repo.
- **Each line** says who decided, when, where it is from, and which use cases it is for. "You, an agent on details" means you decided and left the rest to an agent, and counts as yours. Approving what an agent proposed is deciding. Anyone else is shown by name, and "Not said who" means the entry does not say. The date is the one written in the entry, or else when it was first committed.
- **Links come from records:** lines such as `**Use cases:**`, `**Replaces:**` and `**Changes:**` ([format](../../../core/skills/product-model/reference/format.md)), or else IDs in the text that exist in that product. "UC-40 to UC-42" counts every one between. Inline code, file paths and quotes do not count, except a quote that says this entry was replaced. Replaced decisions stay, and link both ways.
- **What counts as replaced:** best are the exact lines `**Use cases:**`, `**Replaces:**` and `**Changes:**`.
  - Only a statement with nothing left over replaces a decision, such as "Supersedes D-7." or "Status: Superseded by D-39".
  - Anything that limits it, such as "for phones", means it still holds and is partly changed. Words that doubt, plan or deny it only say "Mentioned with".
  - An entry that is proposed, a draft, rejected or withdrawn replaces nothing. When unsure, a decision still holds.
- **In both the repo and a chat:** shown once, as the repo's entry with its chat linked, when the chat decision plainly records that one entry (its ID and its words), or when the message it was made in committed that one entry and made no other decision. When unsure, both are shown. This is checked behind the page, so after a start both can show for a moment.
- **Long logs:** up to 1,000 decisions for each product. Past that the newest are kept, and the page says how many are not shown. A log that is not there or cannot be read is named. Full texts are read only when opened.
- **From elsewhere:** a use case lists its decisions, and so does a session. Agents and the chief of staff get the same list with `decisions`, 120 at a time with the full counts, and can ask for those that name no use case.

**Why**, on a part of a diagram, says why it is there or was done that way, with the words it comes from and a link to that decision or chat. Parts with a known reason carry a small mark. Claude reads each diagram against the records once, when you first open it. It reads again when you open it after a change: at once if the diagram or a decision changed and a reason shown no longer holds, 6 hours after the last reading if the diagram or a decision changed, and 24 hours after it if only chats did. A reason whose quote is not really in the record is thrown away, and a part with nothing on record says so (`why.mjs`).

**A past topic or decision** says what it was and how it ended, what came of it, and what was said (`past.mjs`). Press an exchange to read it in full, with the messages around it. This works for closed chats too.

- **Links come from records:** a commit or pull request command the chat ran, a file it wrote that is in a commit, or a written decision that names one of these. A commit that printed nothing is found by its first line, its repo and the seconds it ran in. If two fit, neither is shown.
- **Written decisions:** besides the product's own, a decision in any tracked Markdown file counts, such as `## D-7: ...`. It came of the topic when its entry was added or changed in one of the topic's commits. One that only names a file or commit is under **Related decisions**.
- **Not sure:** anything known only to come from the same chat is under **Later in the same chat**.
- **Finding the exact message:** the saved topic is matched to the chat by time and words together. When more than one message fits, or none, the page shows only the summary.
- **Private:** a chat's file is read on the server when you open a page, and only for chats the app lists. Tool output, messages from other agents, messages a program wrote, messages with no record of who wrote them, and anything that looks like a secret are left out.

**Ask about this**, at the top of every page and opened item, starts a thread about what you are looking at. So does typing in the box at the bottom, or pressing **A** when you are not typing and no terminal has the keyboard. A asks about the place you marked, otherwise the open item, otherwise the page. With a thread already open beside it, A puts the cursor in that thread.

**The thread opens beside the thing**, which stays where it was and can still be used, also when a picture is maximized. The cursor is ready in its message box, and is back there after Send or Stop. The box at the bottom is hidden meanwhile, and its words are there again when the panel closes.

- **Switching:** choose another thread or pin and the panel changes to it. Words you have not sent are kept with each thread until the page is reloaded. After the app restarts or is updated, press Send again. If a step is removed, its thread says so and shows what you had written.
- **Closing:** Esc and the browser's Back close the panel first, then the thing. Links and reloads keep both.
- **More room:** **Fill the page** gives the thread the whole page, and **Back to the side** returns it.
- **On a phone or in a narrow window:** the panel covers the lower part, and the marked place, picture or diagram is moved into sight above it. On a phone the keyboard opens by itself only for a new thread, and not when you tap a picture, so you can adjust the mark first.
- **Opened from a list or ⌘K:** the thing opens with its thread beside it. A thread about nothing, or about something that is gone, opens on its own page.

**Ask about one place on a picture** by clicking it, or dragging around a group, on the picture's page or maximized. Write in the box that opens and press Enter. On a phone, tap, then drag the mark's corners to make it a box. With the keyboard, press Enter on the picture, move with the arrows (Shift makes a box), and press Enter again.

- **What Claude sees:** the whole picture with your mark, a close-up, and the position in words (`pins.mjs`). The page draws both images and the server checks them. Only pictures listed on a product can be marked.
- **Afterwards:** each place keeps a numbered pin that opens its thread. Pins of threads marked done are faded. If the picture changes, the pin turns dashed and its thread keeps the close-up as it was.
- **Half-written questions:** Esc puts the box away but keeps your words and the mark. Click the picture or press A to go on. **Cancel** throws them away.
- **Images are never removed:** each pin keeps two images in `~/.local/share/ade-live/pins`, also when its thread is marked done or the picture is gone. The app never deletes a thread, so nothing clears them. If you delete one by hand, its thread goes on with words only and says so.
- **Not yet:** marking an arrow, box or group on an editable diagram.

**Your threads** are the chief of staff's page. There is no main conversation: every message starts a thread, unless you write inside one. Each thread has its own memory, up to three can answer at once, and the chief of staff can search the others. **Mark done** puts a thread away without deleting it.

**How it all connects** is a map for understanding and debugging, opened from your threads or from any one of them (`map.mjs`). It shows products, sessions and threads, and the topics they covered. Choosing one shows only what it touches, what it remembers, and what each answer looked up or changed. Every line comes from a record, not a guess.

**Threads** keep questions off the page of the thing they are about. A step, a pull request, a decision or anything else you open shows its threads as small buttons, and each opens beside it.

- **Each has its own memory,** so two threads about one step do not mix. Step helpers can answer several at once. The chief of staff can answer three.
- **Finding one:** the Threads panel on the Overview and Chat pages, or ⌘K.

**What happened**, under an answer from the chief of staff or a step's helper, shows what it was given, what it looked up or changed, its model, and how long it took. The newest 300 are kept, on this computer only.

A link in a step opens in a new tab of your own browser, with your own sign-in. The ADE cannot see into it. In Chrome and Edge the step stays in a small window on top, where you can copy its values and mark it done. Other browsers open only the tab.

**⌘K** opens on what is waiting for you, across every product. Start typing to find anything else. With nothing waiting, it opens on everything.

What you click becomes the page: its row grows into a sheet, and the page it came from folds into a labelled edge above it. Going deeper adds another edge. Press an edge, **Back**, Esc, or the browser's Back to return to the same row, at the same place. The arrows, on screen or on the keyboard, step through the list you opened it from. For a picture, they go through all of the product's pictures. **Maximize** shows a picture or diagram over the whole window. **Open source** opens the editable file it was made from in its Mac app, or the picture itself if there is none.

When the app is updated, an open page reloads itself, but never while you are typing. The list of your threads is the one thing that opens beside the page. Browsers without view transitions, and people who ask for less motion, get the same without the animation.

## Use it from your other agents

Any agent on this Mac can use the ADE's tools at `http://127.0.0.1:4750/mcp`. There is no key and nothing to approve (`outside.mjs`). Add it once for each program, then start a new session:

```sh
claude mcp add --scope user --transport http ade http://127.0.0.1:4750/mcp
codex mcp add ade --url http://127.0.0.1:4750/mcp
```

- **They can:** ask you for a launch; look across every product, open chats and past decisions; add projects and set goals; start the next step; list work started elsewhere; build steps for you; and change steps and decisions, with Undo.
- **Still buttons in the app:** merging, launching, approving, publishing, Keep going, terminals, and letting a waiting feature start.
- **Who did what:** the app sees which open chat a call comes from, also when the chat calls through a script, so changes carry its name and your answers go back to it. This is shown under System, with a link to the chat while it is open. Without a chat it shows the app's name, or "An agent, chat not known" when the caller is only a tool such as Python.
- **Limits:** the daily limit and the at-once limit apply to work they start. A goal an agent writes reaches other agents marked as not written by you.
- **Waiting for the owner:** a feature marked this way, and what comes after it in its milestone, is not started by a session or by Keep going until you press **I checked it, allow**. A project's lead is told about it, but runs its own work, so for a lead this is an instruction and not a lock.
- **Web pages cannot use it:** a request that comes from a website is refused. Any program running on this Mac can use it, so do not make the port public.
