# Review record

Read this when you record a local review round, or answer findings before a merge. A local review is one that an agent runs before or beside the cloud review. Without a record, nobody can tell later which reviews found what.

## The rule

Every finding gets one of three answers before the merge. That includes `minor` ones, and the ones in a review that approves.

| Answer | When |
| --- | --- |
| `fixed in <sha>` | The fix is in this pull request. Name a commit that is still in it, not one that a rebase replaced |
| `not a problem: <why>` | The finding is wrong, or the behavior is intended. Give the reason |
| `later: <link>` | It is real and can wait. Link the issue or pull request that holds it |

Wait for the review of the final commit before you merge, because its findings need answers too.

## Record a local round

Post one pull request comment per round. Post it when the round ends, then edit it to add the answers.

```text
Local review round 1
Reviewer: <model>
Commit: 4f2c9d1

- major: src/sync.py:88 a failed upload is shown as saved -> fixed in 9a1b2c3
- minor: src/sync.py:120 the retry has no limit -> later: https://github.com/<owner>/<repo>/issues/12
- minor: README.md:0 no example for Windows -> not a problem: the tool is macOS only
```

- The first line starts with `Local review round N`. N counts up from 1 in each pull request.
- `Commit` is the commit that was reviewed.
- Each finding is one line: `- <severity>: <path>:<line> <issue> -> <answer>`. Severity is `blocker`, `major`, or `minor`. The path has no spaces. Use line `0` when no line fits.
- A round that found nothing has the single line `- none`.

## Answer a cloud review

Post one comment per cloud review. Copy the severity, path, and line exactly, because they match the answer to the finding. Give each finding its own line, also when a review repeats one from an earlier commit.

```text
Cloud review answers
Commit: 9a1b2c3

- minor: src/sync.py:131 the error text names the wrong file -> fixed in 77de01f
```

`Commit` is the commit that the cloud review names, not the one with the fix.

## Keep it safe

A public pull request is public. Never paste secrets, tokens, private paths, customer data, or private conversation into a comment. Describe the problem instead of quoting the data that showed it.

A project can count these comments with a script, so do not change the format. The script should trust only comments by the owner's account. In a public repo anyone can write a comment that looks like this one.
