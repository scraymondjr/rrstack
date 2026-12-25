---
description: Open the most recently mentioned resource (PR, issue, file, URL, local app) with macOS `open`
argument-hint: '[what to open, e.g. "pr", "issue 42", "the report", "the preview"]'
allowed-tools: Bash(open:*), Bash(gh pr view:*), Bash(gh issue view:*)
---

Open this, using the conversation to work out what it refers to:

> $ARGUMENTS

If that is empty, it means the most recent resource of any kind.

## Find the target

1. If the text above is itself a URL, a file path, or a numbered PR or issue, that is the target.
2. Otherwise take the last message before this command, yours or the user's, and list the distinct resources in it that fit the description.
3. No match in that message: step back one message at a time, and stop at the first message that has a match. Tool results count as part of the turn they belong to, but use them only when no message text matches.

A PR's number, link, and title are one resource. So are a file's relative and absolute paths.

## Then

- **One match:** open it, and reply with one line naming what you opened.
- **Several matches in that message:** open nothing. Start the reply with `Ambiguous:`, give a numbered list with a short description and the URL or path of each, and ask which one. Do not pick the likeliest. When the user answers, open that one.
- **No match anywhere:** open nothing. Say what you looked for. Never invent a URL or path.

## Opening

- Run `open '<url or absolute path>'`, single-quoted. Add `-a '<App>'` only if the user named an app.
- For a PR or issue with no URL in the conversation, get it with `gh pr view <number> --json url -q .url` or `gh issue view <number> --json url -q .url`. Add `-R <owner>/<repo>` when the conversation was about a repo other than the current directory's.
- For a local app, use only a URL or port the conversation established.
- If the target is an app, script, or other executable, ask first, because opening it runs it.
- If `open` fails, report its error.
