# Flows (handoffs)

Paths of responsibility between the user and the agent, and between agents if more than one exists. Name where work starts, where the agent must stop, and how a person takes it from there.

## F-01: Name of the handoff

Covers: UC-00
Milestone: M1
Demo: yes
Handoff: agent → user (approval) <!-- or user → agent, or agent → agent -->

1. A trigger occurs (inbound mail, a scheduled time, a user request).
2. The agent does the autonomous part (UC-00, tools and policy named).
3. If approval is required, the agent stops and asks on a channel.
4. The user approves, edits, or discards.
5. The observable end state (mailbox, calendar, chat) is what the outcome promised.
