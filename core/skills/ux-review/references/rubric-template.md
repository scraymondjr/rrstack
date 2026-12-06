# USER_EXPERIENCE.md template

Copy into a project as `USER_EXPERIENCE.md` and fill in. Keep it short; grow it one line at a time when the human corrects a UX call.

```markdown
# <Product> user experience rules

Project rubric for the `ux-review` skill. These rules override the general rubric where they conflict.

## Users & problems
Mark each line (evidence: <source>) or (assumption). Replace assumptions when evidence arrives.

**Who:** <user types; how often and how expertly they use the product>
**Situation:** <where and when they use it; what else competes for their attention>

**Main jobs** (When <situation>, I want to <motivation>, so I can <outcome>):
1. When ..., I want to ..., so I can ... (evidence: ...)
2. ...

**Known pain points:**
- <what is hard, slow, confusing, or risky today> (evidence: ...)

**Quality that matters most:** <learnability | efficiency | error prevention | glanceability>, because ...

## Must (blocker if broken)
1. **<Rule>.** <One line.> *(Prompted by: <example>.)*

## Should (major if broken)
2. ...

## Could (minor)
3. ...

## Open questions (decide and move into a section)
- ...
```

## Growing it
- When the human overrules or corrects a review, add the lesson as one line: a user fact under **Users & problems**, or a rule under Must/Should/Could with the example that prompted it.
- When a review's "Rubric gaps" item repeats, promote it.
- When a user fact marked (assumption) is confirmed or refuted by research, tickets, or testing, update it and its source.
- Rules that start applying to every project belong in the `ux-review` skill, not here.
