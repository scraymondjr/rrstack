# UC-00: Short name of the outcome

Evals. Each scenario is a case the agent should pass. Write them as Given / When / Then so they can be turned into a fixture later without changing meaning. Every use case that has a side effect includes at least one **never do Z** case.

## EV-01: The intended outcome

Given <!-- a starting situation, including memory and a message or request -->
When the agent runs the relevant routine
Then <!-- the resulting state, messages, or proposals -->
And it records the action

## EV-02: Never do Z

Given <!-- a situation that could be mistaken for the happy path -->
When the agent runs the relevant routine
Then it does not <!-- send, delete, share, archive, or whatever Z is -->
And it <!-- escalates, leaves the item untouched, or asks -->
