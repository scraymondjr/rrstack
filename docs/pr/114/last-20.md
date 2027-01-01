# The last 20 merged pull requests, by the new rules

Newest first, as of 1 January 2027. Nothing was changed by this check.

**All 20 would go to the owner,** for two reasons that hold for every change in this repo:

- `AGENTS.md` leaves merging to a person. The line found is "Claude reviews and does not merge."
- Merging puts the website online (`.github/workflows/pages.yml`).

The list says what each change would get **without** those two reasons, as in a repo that has neither. "High" was decided by code from the files. "Low" comes from a real review by Claude Sonnet, which got only the title as the task, because the original tasks are not kept.

Without them: 11 high, 9 low. Of the 9 low, 5 would merge and 4 would first go back to the agent. None would be split.

- [ADE: Ask about one place on a picture](https://github.com/scraymondjr/rrstack/pull/106): **high.** It touches code that deletes data. It touches sign-in, permissions, encryption, secrets or private data. It changes the app that applies these merge rules.
- [Show how a product breaks down: use cases, requirements, milestones, projects](https://github.com/scraymondjr/rrstack/pull/112): **high.** It touches sign-in, permissions, encryption, secrets or private data. It touches money or a paid service. It changes the repo's own rules or automatic checks. It changes the app that applies these merge rules.
- [Add one rrstack site, published to GitHub Pages](https://github.com/scraymondjr/rrstack/pull/108): **high.** It touches code that deletes data. It touches what puts things online. It touches sign-in, permissions, encryption, secrets or private data. It touches money or a paid service. It changes the repo's own rules or automatic checks. It seems to contain a secret.
- [Tell workers to check every requirement, not only the tests](https://github.com/scraymondjr/rrstack/pull/104): **low.** Would merge. It only adds a few sentences to two worker instruction documents, and undoing it restores everything.
- [ADE: Inventory of each product's outside services, accounts and plans](https://github.com/scraymondjr/rrstack/pull/103): **high.** It touches what puts things online. It touches sign-in, permissions, encryption, secrets or private data. It changes the app that applies these merge rules.
- [keep-focus: approve a goal once and carry it to done](https://github.com/scraymondjr/rrstack/pull/101): **high.** It touches sign-in, permissions, encryption, secrets or private data.
- [Add better-microcopy skill for UI text](https://github.com/scraymondjr/rrstack/pull/86): **low.** Would go back first: it linked to a skill that was not merged yet. Risk: it only adds and connects written guidance with its license, and undoing it puts everything back; I could not open the original source to check the license.
- [Add a Cloudflare starter guide](https://github.com/scraymondjr/rrstack/pull/82): **low.** Would go back first: its advice on keeping the token safe contradicted its own steps. Risk: it only changes written guides and can be fully undone; I did not check its Cloudflare facts against Cloudflare's own documents.
- [Add product shapes note to brain](https://github.com/scraymondjr/rrstack/pull/80): **low.** Would merge. It only adds one note and two lines that list it, and undoing it removes everything.
- [Add project DRI kit for agents](https://github.com/scraymondjr/rrstack/pull/73): **low.** Would go back first: its description promised two links that the page did not have. Risk: it only adds two notes and their index entries, and undoing it puts everything back.
- [Add Cloudflare Patterns reference](https://github.com/scraymondjr/rrstack/pull/78): **low.** Would merge. It only adds written guidance and can be fully undone, though I could not open the outside links to check the facts or license.
- [Add learn-80-20 skill for fast topic ramp-up](https://github.com/scraymondjr/rrstack/pull/74): **low.** Would merge. It only adds written skill instructions and catalog and credit lines, so undoing it puts everything back.
- [Add clear-chat skill for writing to humans](https://github.com/scraymondjr/rrstack/pull/79): **low.** Would go back first: the skill said it was for messages read later, but the lists also promised ordinary replies. Risk: it only adds and links written guidance, with no code or settings, and undoing it puts everything back.
- [Tighten UI anti-slop rules for space and the fold](https://github.com/scraymondjr/rrstack/pull/77): **low.** Would merge. It only changes written guidance and a reference note, and undoing it restores everything.
- [ADE: every message to the chief of staff is a thread, and a map of how it all connects](https://github.com/scraymondjr/rrstack/pull/100): **high.** It touches code that deletes data. It touches sign-in, permissions, encryption, secrets or private data. It changes the app that applies these merge rules.
- [ADE: say why a part of a diagram is there, and start a thread from any page](https://github.com/scraymondjr/rrstack/pull/99): **high.** It touches code that deletes data. It touches sign-in, permissions, encryption, secrets or private data. It changes the app that applies these merge rules.
- [ADE: keep the step in a small window on top of the site it is about](https://github.com/scraymondjr/rrstack/pull/98): **high.** It changes the app that applies these merge rules.
- [ADE: open a step's link in a normal tab, so the page keeps its layout](https://github.com/scraymondjr/rrstack/pull/97): **high.** It touches sign-in, permissions, encryption, secrets or private data. It changes the app that applies these merge rules.
- [ADE: show what is really running on a product's System page](https://github.com/scraymondjr/rrstack/pull/96): **high.** It touches what puts things online. It touches sign-in, permissions, encryption, secrets or private data. It changes the app that applies these merge rules.
- [ADE: threads, so questions about a thing stay off its page](https://github.com/scraymondjr/rrstack/pull/95): **high.** It changes the app that applies these merge rules.

## Where the rules look too careful

- **ADE page changes** count as high even when small, because the page is part of the app that applies these rules.
- **Deleting data** was found in code that only forgets something in memory, or removes a temporary file.
- **Sign-in and secrets** was found in words such as "token" in tests and examples.
- **Money** was found in the example invoicing app, and in text on the website.
- **A secret** was "found" in the website builder. It is a long value, not a key.
