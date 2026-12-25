---
type: source
title: How We Built Command Center's Analytics Agent
url: https://www.harvey.ai/blog/how-we-built-command-center-analytics-agent
author: Kael Greco and Xiangzhou Xia
tags:
  - analytics
  - agents
  - measurement
---

# How We Built Command Center's Analytics Agent

Harvey engineering note on the Command Center Analytics Agent. This page is a short restatement in our own words, not a copy of the post.

The agent answers open-ended usage questions for workspace admins. It runs analysis in a sandbox over prepared files, keeps each workspace isolated, and returns reports admins can share. After a latency change, the authors checked whether answer quality held by watching behavior rather than by waiting on a survey.

They describe the quality check as watching "how often admins export the result, how often they follow up with a negative sentiment, and whether they come back." Those three signals are the source for [[principles/empirical-behavioral-proxies]]: an immediate positive action, an immediate negative friction signal, and a longer-term return signal.

Other design points in the post (sandbox isolation, prepared files, semantic search over prompts) are useful engineering notes. The measurement triad is the idea this brain keeps.

## How we use it

Citation for the three-timescale behavioral proxy used when surveys are sparse and a single usage metric is noisy.

---

## Timeline

- **2026-12-20:** Seeded this source note from the public Harvey blog post.
