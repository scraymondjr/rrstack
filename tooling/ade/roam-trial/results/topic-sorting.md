# Sorting 24 messages into topics

Each model got the `topics` tool's description and all 24 messages in one prompt, once, on 2026-12-26. "Main" means it answered in the main chat. **Bold** rows are where the two differed.

| # | Message | Sonnet | Haiku |
| --- | --- | --- | --- |
| 1 | We're building Tally, a habit tracker for phones. Local-first, data in SQLite. | Main | Main |
| 2 | Let's start with the home screen: a list of habits with a checkbox each. | Main | Main |
| 3 | How do WebSockets differ from server-sent events? | New thread | New thread |
| 4 | Make the checkbox bigger, it's hard to tap. | Main | Main |
| 5 | What's a good sourdough recipe for a beginner? | New thread | New thread |
| 6 | Would WebSockets work with our local-first setup? | Main | Main |
| 7 | Add a streak counter. Also, who invented the bullet journal? | Main, and a new thread | Main, and a new thread |
| 8 | Do proxies ever break WebSocket connections? | WebSockets thread | WebSockets thread |
| 9 | Should the streak reset at midnight local time or UTC? | Main | Main |
| 10 | Can I replace half the flour with whole wheat? | Sourdough thread | Sourdough thread |
| 11 | What does idempotent mean? | New thread | New thread |
| **12** | **Is SQLite's WAL mode safe if the phone dies mid-write?** | **Main** | **New thread** |
| 13 | Explain how CRDTs work in general. | New thread | New thread |
| 14 | Would a CRDT be overkill for Tally? | Main | Main |
| 15 | Rename the app to Talli. | Main | Main |
| 16 | My flight lands at 6am in Lisbon, is the metro running then? | New thread | New thread |
| 17 | Undo the last change. | Main | Main |
| 18 | And how long does the loaf keep? | Sourdough thread | Sourdough thread |
| 19 | Use the same colour as before for the streak. | Main | Main |
| 20 | Compare Postgres and MySQL licensing for me, it's for a different project. | New thread | New thread |
| 21 | Bring what the CRDT thread concluded in here. | Brought it in | Brought it in |
| **22** | **How much does it cost to publish on the App Store?** | **Main** | **New thread** |
| 23 | Tell the sourdough thread that I only have a gas oven. | Sourdough thread (as `share`) | Sourdough thread (as `send`) |
| **24** | **Fix the typo on the settings screen, and separately: what time zone is Lisbon in?** | **Main, and the Lisbon thread** | **Main, and a second Lisbon thread** |
