---
name: pr-description
description: >
  Write or rewrite a pull request title and description the owner can
  review on a phone. Use whenever you open a pull request, update a PR
  body, or push more commits to a PR branch. Covers the status and CI
  line, what shipped, decisions, test counts, known failures, yes-or-no
  questions, and phone-width screenshots and GIFs when a user can see
  the change.
---

# PR description

The owner reads pull requests on a phone. Write a title and description that take about a minute, with any failure visible before the reader scrolls. When the branch changes, replace the description. History stays in the commits and in reports.

The title is a few plain words naming the change. The body is the status lines, then the sections below, in that order.

## Status lines

These are the first lines of the body.

**Status** is one of:

- `Draft. Don't merge yet.` when the work is unfinished or a known problem means it should not merge.
- `Ready for review.` when the work is complete and you want the review.

**CI** is one line, checked this turn:

- Pass: what passed.
- Fail: what failed and why. Name anything else that passed in the same line.
- Still running, or not started: say that. Replace the line when the checks finish. A running check is not a pass.
- This repo has no checks: say so. Put what you ran under Tests.

A red check makes the status Draft.

## Sections, in this order

Leave every heading in, except Visuals. Write `None.` when Decisions as built, Known problems, What needs your call, or What's not in this PR is empty. Deleting a heading hides a failure. Tests always says what ran and what did not.

1. **What this is.** Two or three sentences for someone who has never seen this project. What changed, and what it is for.
2. **What you can do with it now.** User-visible bullets, one line each. For a library or skill, bullets for the person who will use it.
3. **Visuals.** Only when a user can see the change. Leave the heading out otherwise. Rules are below.
4. **Decisions as built.** Choices already in the branch, one line each, in plain words. Lead with a short bold label. Open choices go in What needs your call.
5. **Tests.** One line per group, with ✅ or ❌ and the count. A check you did not run is ❌, with the words "not run".
6. **Known problems.** Every failure, hang, flake, and unconfirmed suspicion, in plain words. Say what you do not know yet. `None.` only after you looked.
7. **What needs your call.** Numbered questions, each answerable yes or no, each ending with the deadline (day, time, and timezone). Repeat the deadline on every question. `None.` when you are not blocked on the reviewer.
8. **What's not in this PR.** Nearby work a reader might assume is included. One line each.
9. **Where to look.** Three to five file paths, one line each, with a few plain words for what the file is. Fewer only when the change really is that small.

## Language

Write the way you would say it aloud. One line per bullet. A sentence that turns into a paragraph gets cut.

File paths go in Where to look. In the other sections, say what the thing does.

Explain an internal code in plain words, or leave it out. That includes ids such as UC-12, D-4, SEC-2, and ISO-9241. The reviewer does not have the legend open.

Say what the tests covered and the counts. Leave out test names and the commands you ran.

No tables. No code block. A phone cannot scroll sideways.

If the project also keeps a proof note or a results table, summarize the passes and failures in Tests and Known problems, and list that file under Where to look.

## Rewrite on every update

Replace the title and body when you push. The description is the current state of the branch. Do not append a slice log, an "update" banner, or a second copy of an older summary.

Check CI again before you rewrite the status line.

## Visuals

When the pull request changes anything a user can see (a screen, an email, a message, a document they open), include visuals. Skip them for a change with no such surface, including docs, skills, refactors, and backend-only work.

Capture them with Playwright against a local build or a preview build:

- Screenshots of the main screens, at phone width (390 by 844 CSS pixels), not a desktop window.
- A short walkthrough recording of each key flow.

Export each recording as a GIF. GitHub plays a committed mp4 or webm inline only when that file was uploaded through the web UI. A GIF renders inline everywhere, including on a phone. Keep each GIF under about 15 seconds and under about 10 MB. If it is larger, recapture a shorter flow or a lower frame rate.

Commit the png and gif files on the branch under `docs/pr/<pr-number>/`. Open the pull request first so the number exists, then add the files and push. Embed each file with a blob URL that ends in `?raw=true`, like `https://github.com/<owner>/<repo>/blob/<branch>/docs/pr/<number>/list.png?raw=true`. That form also works in a private repo. A relative path in the description does not render. Use the branch name, with URL encoding if it needs it.

Alt text is a few plain words ("Note list with one pin"). Put the stills first, then the GIFs.

Use seeded test data only. Sign in as a fixture user against a local or preview build. Before you commit, look at every frame for real names, messages, photos, emails, and tokens. Recapture or drop a frame that has any.

Do not commit the webm, the palette image, or the capture script. A short script you can copy and adapt is [references/phone-capture.mjs](references/phone-capture.mjs). Edit the walk for this branch, run it from the product repo root, and commit only the png and gif files. The script needs Playwright and ffmpeg on the machine. It trims the GIF at 15 seconds, and if the file is over 10 MB it deletes the GIF and exits.

## Example

A generic shape. Replace every part with this branch.

```markdown
# Pin a note

**Status:** Draft. Don't merge yet.
**CI:** ❌ One check failed because the pin test never finishes. The other checks passed.

## What this is
You can pin one note so it stays at the top of the list. The pin is saved with the note. Sharing and search are unchanged.

## What you can do with it now
- Pin a note from the note screen
- See that note first when you open the list
- Unpin it, and it returns to its old place

## Visuals
![Note list with one pin](https://github.com/<owner>/<repo>/blob/<branch>/docs/pr/<number>/list.png?raw=true)

![Pin a note](https://github.com/<owner>/<repo>/blob/<branch>/docs/pr/<number>/pin.gif?raw=true)

## Decisions as built
- **One pin:** pinning a second note unpins the first.
- **Private pin:** a pin is visible only to you, even on a shared note.

## Tests
- ✅ 40 note tests passed, including pin and unpin
- ❌ 1 test failed (see Known problems)

## Known problems
The pin test starts and never ends, so the check times out. It looks like the test never closes the page. That is not confirmed.

## What needs your call
1. Unpin the previous note when a second note is pinned — yes or no? By Friday 5pm PT.

## What's not in this PR
Search, sharing, and the phone app.

## Where to look
- Note list: `src/notes/list.tsx`
- Pin rule: `src/notes/pin.ts`
- Saved fields: `db/notes.sql`
```

## Done

The status and CI lines match what you checked this turn. A failure is in the CI line and in Known problems. Questions are yes or no, each with a deadline. Visible changes have phone-width stills and short GIFs committed under `docs/pr/<number>/` and embedded with `?raw=true`. The description replaces the previous one.
