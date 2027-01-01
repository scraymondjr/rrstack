# Flows (handoffs)

Paths of responsibility between the user and the agent.

## F-01: Overnight mail is already handled

Covers: UC-01, UC-02, UC-07, UC-08
Milestone: M1
Demo: yes
Handoff: inbound email → agent (autonomous, reversible) → user (only for urgents and escalations)

1. New mail arrives overnight (channel: email).
2. The agent triages each message (UC-01, UC-02, UC-07) and records an ActionLog entry. It never sends, deletes, or shares (UC-08).
3. Newsletters and promotions are gone from the inbox. Urgent mail is flagged and the user has been notified. Unclear mail is still in the inbox and waiting as a chat question.
4. The user opens the inbox or chat in the morning and only deals with urgents and escalations.

This handoff, plus green UC-08 evals, is the M1 exit test.

## F-02: A draft waits for a human send

Covers: UC-03, UC-08
Milestone: M2
Demo: yes
Handoff: agent → user (approval to send)

1. A routine message arrives that needs a short reply.
2. The agent creates a Draft and mentions it in chat (UC-03). Nothing is sent (UC-08).
3. The user opens the draft, edits if needed, and approves or discards.
4. Only after an explicit approval of that draft may it be sent.

## F-03: A meeting proposal and a correction

Covers: UC-04, UC-05, UC-06
Milestone: M2
Demo: yes
Handoff: agent → user (accept or decline a proposal; correct a filing)

1. A meeting request arrives. The agent creates a Proposal and asks in chat (UC-04). No calendar write happens.
2. The user accepts or declines the proposal.
3. Separately, the user undoes a wrong filing. The agent restores the message, records a Preference, and confirms (UC-05).
4. The daily digest lists the proposal, the correction, and the rest of the period's actions (UC-06).
