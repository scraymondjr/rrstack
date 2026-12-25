---
type: pattern
title: System One model selection
status: active
tags:
  - system-one
  - model-selection
  - decision-models
  - extractors
  - routing
---

# System One model selection

A rubric for routing one pipeline step to deterministic code, a System One extraction model, a System One decision model, or a System Two LLM. Model facts are as of 2026-12-24. Keys like [S2] resolve under [Sources](#sources).

## Bottom line

- **Pick by the shape of the answer, not by vendor.** An exact rule goes to code, a typed value read from messy input goes to an extraction model, a pick among options you can list goes to a decision model, and open-ended writing or reasoning goes to a System Two LLM [S2].
- **Models make judgments and code makes decisions.** Code owns thresholds, validation, math, dedupe, caches and every side effect. TypeSafe says the same: "Jev makes judgments, code makes decisions" [S1].
- **The full chain is Extractor -> Decision model -> Code -> System Two LLM, and most steps need only one or two stages.** Skip any stage whose job a cheaper stage already does.
- **A better question or more code can beat a new model type.** In one coding-agent pipeline (an anecdote, see the worked example), the gains were in sharper decision-model questions and code: the stop rule, companion Nouls (yes/no questions), a pre-review claim check, and dedupe in code. An extraction model had a narrow, optional role.
- **Matching a frontier LLM with a cheaper chain is a hypothesis to measure, not a verified result.** The sources hold only vendor-run cascade results [S2] and no comparison against a frontier model.

## Taxonomy

Only two System One classes were verified: decision models and extraction models. No third class (reranker, guardrail, embedding) was found in primary sources; those appear as uses of decision models [S3][S4][S5].

```mermaid
flowchart TD
  ROOT["One step in an agent pipeline"]
  ROOT --> CODE["Deterministic code<br/>exact rules, math, thresholds, side effects"]
  ROOT --> S1["System One models<br/>typed output, no generated prose"]
  ROOT --> S2["System Two LLMs<br/>open-ended text and tool calls"]
  S1 --> EXT["Extraction models<br/>typed values or null, spans, ranges"]
  S1 --> DEC["Decision models<br/>your options, a probability for each"]
  EXT --> CL["Clairic, 27B"]
  EXT --> CLF["Clairic-flash, 9B"]
  DEC --> JEV["Jev 1.14 and 1.16"]
  DEC --> CLEF["Clef 2, Clef, Clef-omni, Clef-flash"]
  DEC --> GEM["Gemini Decision 1 and 2"]
  DEC --> OAI["OpenAI Decisions, gpt-6-luna"]
  DEC -.-> USES["Uses, not separate types:<br/>rerank, guardrail, routing, box locator"]
  S2 --> DS["DeepSeek workers"]
  S2 --> CLAUDE["Claude: Sonnet review, Opus"]
```

| Category | Members (verified) | Key facts |
| --- | --- | --- |
| Extraction | Clairic (27B), Clairic-flash (9B), Cloudflare | Takes `state` + named `fields`; returns typed values or null with `p_null`, `confidence`, spans and p10/p90 ranges. Text, images, PDFs; 32 images/pages; 65,536 tokens. $0.24 and $0.10 per M input, output free. Apache-2.0 open weights. Docs still say "preview" / "early research preview" [S2][S6][S7][S8][S9] |
| Decision | Jev 1.14 / 1.16 (TypeSafe) | `noul`, `choice`, `score`, `box`. $0.042 per M input; 1.16 is $0.021 through Dec 31, 2026 UTC. `jev-latest` still points to 1.14; `jev-preview` to 1.16 [S10][S11] |
| Decision | Clef 2, Clef, Clef-omni, Clef-flash (Cloudflare) | `noul`, `choice`, `score`; 1-64 questions. $0.24 / $0.24 / $0.15 / $0.038 per M input [S12][S13][S8] |
| Decision | Gemini Decision 1 / 2 (Google) | Same three types; up to 1,000 questions; 262,144 tokens; $0.10 per M with a free tier; still on `v1beta` [S14][S15] |
| Decision | OpenAI Decisions, gpt-6-luna | `predicate`, `choice`, `score`; can return `refusal`; up to 400 questions; $0.10 per M ($0.01 cached); GA [S16][S17] |
| Blurred edge | Liquid d1.2, ScaleDown Extract | Context only, not deeply verified. Liquid d1.2 puts read-a-value and span tasks inside a decision-model API [S18] |

Treat decision models as interchangeable behind one interface unless one of these differences matters:

| Need | Use | Source |
| --- | --- | --- |
| Audio or video input | Gemini Decisions or Clef-omni | [S14][S13] |
| PDF input | Gemini Decisions (decide) or Clairic (extract) | [S14][S7] |
| Locate an object in an image | Jev `box` | [S10] |
| Model may decline to answer | OpenAI returns `refusal`; Gemini returns HTTP 400 on blocked input. Code needs a branch for both | [S17][S15] |
| Self-hosting | Clef 2 and Clairic have Apache-2.0 open weights | [S19][S9] |
| Cached input | OpenAI only ($0.01 per M) | [S16] |

## Quick decision

```mermaid
flowchart TD
  Q["What must this step answer?"]
  Q --> R{"Exact rule, math,<br/>or already-structured field?"}
  R -->|"Yes"| CODE["Deterministic code"]
  R -->|"No"| V{"A value read from<br/>unstructured input?"}
  V -->|"Yes"| P{"Can a parser or regex<br/>get it reliably?"}
  P -->|"Yes"| CODE
  P -->|"No"| EXT["Extraction model"]
  EXT --> EC{"Code check: p_null, confidence,<br/>range, span present"}
  EC -->|"Pass"| NEXT["Typed value goes to code<br/>or the next stage"]
  EC -->|"Fail or null"| ESC
  V -->|"No"| C{"A pick among options<br/>you can list?"}
  C -->|"Yes"| DEC["Decision model<br/>plus a companion 'none fits' Noul"]
  DEC --> T{"Code threshold on<br/>the option probability"}
  T -->|"Clear"| ACT["Code acts"]
  T -->|"Unsure, none fits, or refusal"| ESC["Escalate: System Two LLM,<br/>then a human for risky actions"]
  C -->|"No: write, plan, explain"| LLM["System Two LLM"]
  LLM --> CHK["Check its output with code<br/>and a decision model"]
```

## Comparison

| | Deterministic code | Extraction model | Decision model | System Two LLM |
| --- | --- | --- | --- | --- |
| **Input -> output** | Structured data -> exact result | Text, images, PDFs + field specs -> typed values or null, spans, p10/p90 ranges [S2][S7] | State + typed questions -> yes/no probability, choice with per-option probabilities, rubric score, box [S20] | Anything -> free text and tool calls |
| **Determinism and calibration** | Fully deterministic; no probabilities | Always well formed, "not necessarily correct"; calibration "measured, not guaranteed"; intervals can run narrow [S2] | Vendors call probabilities calibrated (OpenAI does not). Calibration is a group property, not a per-answer guarantee. `confidence` formulas differ by vendor; threshold on raw probabilities [S21][S22][S15][S16] | No calibrated probability; output varies run to run |
| **Latency** | Negligible | Clairic p50/p95 358/736 ms on fresh text; flash roughly half (Cloudflare self-hosted tests, Nov 18; medians cut further Dec 9) [S9][S23] | Jev 70-500 ms (TypeSafe claim); Clef 2 about 100 ms (Cloudflare claim); Gemini Decision 2 120-170 ms [S1][S12][S14] | Typically seconds per turn |
| **Cost** | Free | $0.10-$0.24 per M input, output free; each `text` field is its own billed pass [S8][S7] | $0.038-$0.24 per M input at standard uncached rates, output free [S8][S10][S14][S16] | Far higher per step. Opus pricing is not in the sources |
| **Failure modes** | Brittle on unanticipated input; cannot judge meaning | Multi-step arithmetic, aggregating many table rows, estimates without evidence, basic forecasting; null can mean missing or not found [S2][S24] | Literal reading, math and counting, dates read as text, multi-hop, large irrelevant state, adversarial content, option-order sensitivity, no explanations [S25] | Slow, costly, re-decides, makes unsupported claims (a common review finding in the pipeline example below) |
| **Best-fit jobs** | Thresholds, validation, math, dedupe, caches, budgets, routing, side effects | Amounts, dates, names, counts, quoted spans from prose, scans and PDFs | Classify, route, gate, rerank, verify a claim, screen for injection, decide when to stop | Research, drafting, planning, explaining, fixing |

## Use when, don't use when, compose with

**Deterministic code**

- Use when: the rule is exact, the input is structured, or the step has a side effect.
- Don't use when: the step needs to judge meaning.
- Compose with: wraps every model call; screens cheaply before any model is asked.

**Extraction model**

- Use when: a later step needs a typed value from unstructured text, a scan or a PDF, and a parser cannot get it reliably.
- Use `source_only` when the value must be printed in the input, and keep the returned span as an audit trail [S6].
- Don't use when: the data is already structured, the answer is a category (use a decision model), or it needs more than one or two calculation steps. Cloudflare's advice: "Have Clairic predict the value and let code do the math" [S2].
- Don't treat a null as proof of absence [S24].
- Compose with: code validates range, pattern and `p_null`, then compares or computes; a decision model judges what the values mean.

**Decision model**

- Use when: you can list the options, the step runs often or sits in a latency-sensitive loop, and a probability lets code route.
- Don't use when: the step needs counting, date comparison, arithmetic, a written reason, or an option set you cannot enumerate.
- Don't use it as the only guard on adversarial input; that is a published Jev weakness [S25]. Jev 1.16 claims better injection resistance, which is a vendor claim [S11].
- Compose with: a companion "none fits" Noul on every Choice; a shuffled re-ask for near-misses; many questions bundled in one request.

**System Two LLM**

- Use when: the output is open-ended text, a plan, a multi-step investigation, or an explanation.
- Don't use when: the answer is one of a known set, or the step repeats thousands of times.
- Compose with: code and decision-model checks on its output before any paid review or action.

## The chain

| Stage | Owns | Skip it when |
| --- | --- | --- |
| 1. Extractor | Turning raw input into typed values | Input is already structured, a parser works, or the judgment needs no numbers or dates |
| 2. Decision model | Judging meaning over listed options | The extracted values feed an exact rule (for example amount over limit) |
| 3. Code | Thresholds, validation, math, side effects, logging | Never |
| 4. System Two LLM | Words, reasoning, fixes | The outcome is an enum and nobody needs prose; or the earlier stages were confident |

- Order stages cheapest first: code screen, then System One, then System Two only on what fails.
- Advisory checks fail open. Gates on risky actions fail closed.
- Starting thresholds, all to tune on labeled data: 0.7 yes / 0.3 no (TypeSafe guidance [S21]), and 0.9 for near-miss-prone checks (our own starting point, not from a source).
- Pin versioned model IDs and re-tune thresholds on every version change. Both TypeSafe and Google say probabilities shift between versions [S11][S15].

## Worked examples

### A coding-agent pipeline (DeepSeek + Jev + code)

This example is an anecdote from one pipeline's unpublished logs. The "Why" column is qualitative and not citable evidence.

| Stage | Category | What it does | Why |
| --- | --- | --- | --- |
| Tool-call gate | Code | Cache exact duplicate calls, repair arguments, enforce budgets | Traces showed many duplicate directory listings and re-reads, and some failed calls |
| Prior-answer dedupe | Code first, then Jev | Code gathers and collapses candidates; Jev Choice plus companion Noul; shuffle and re-ask | A single-model check can both miss matches and over-match |
| Stop rule | Jev + code | A "settled" Noul every few turns; code nudges at p 0.85+ and movement under 0.03 (starting points) | A stop question that rarely fires lets first writes come late |
| Research and drafting | DeepSeek | Reads, reasons, writes | Open-ended work |
| Draft lint | Code | Counts, quote matching, scope rules | A draft linter settles these exactly |
| Pre-review check | Jev + code | A claim-support Choice per claim plus risk Nouls; code routes risk 0.2+ to a DeepSeek fix pass (starting point) | A large share of review findings were unsupported claims or misquotes |
| Review | Sonnet | Only drafts that pass | Review is a major share of spend |

Where Clairic could fit (untested, and it needs a Cloudflare client if the pipeline only has a decision-model client):

- **Locators from prose.** Pull cited file names and line ranges out of a draft as `text` fields with `pattern`, so code can fetch those lines for the claim-support question.
- **Quoted spans.** Extract with `source_only`; code then does the exact string match against the source using the returned character offsets.
- **Counts and dates.** Extract the number, its unit, and what it claims to count; code recounts or compares. This may help a precision check that was weak because Jev was asked to do something close to its counting weakness.

Where it would not fit:

- Anything a draft linter or a regex already parses. Try code first, and confirm that parsing is a real bottleneck.
- Judging support, the stop rule, dedupe, triage: those are decisions.
- A per-turn hook. Per input token, Clairic costs about 5.7x Jev's standard rate (arithmetic from [S8][S10]), each `text` field adds a billed pass, and a hook has a short timeout.
- Recounting or summing across many rows; code does that.

On matching a stronger model with this chain: the plausible mechanism is fewer wasted turns plus fewer unsupported claims reaching review. Measure it on a replay set as review findings and rounds per task, the cheaper-model chain against the stronger model alone.

### A multi-product org's agent factory

| Job | Code | Extractor | Decision model | System Two |
| --- | --- | --- | --- | --- |
| Route tasks | Hard rules by repo, label, path | Skip unless tasks arrive as free-form documents | Choice build / review / escalate, plus companion Noul | Only tasks where "none fits" |
| Gate risky actions | Denylist, protected branches, then thresholds; fail closed | Skip (tool calls are structured) | Choice allow / ask human / block, plus Noul "reversible?" [S26] | Writes the reason shown to the human |
| Triage PRs | Diff size, paths, CI status | Skip | Noul "description matches diff", Score for risk | Review write-up on PRs that pass |
| Triage feedback | Dedupe, apply labels | Version, dates, affected product from free text | Choice bug / feature / question, Score severity | Drafts the reply |

### Persistent-agent MCP Event intake filters [S27]

```mermaid
flowchart LR
  EV["MCP Events feed"] --> C1["Code: dedupe, cursors,<br/>schema and rate filters"]
  C1 --> X["Extractor, optional:<br/>new ETA, gate, amount"]
  X --> D["Decision model:<br/>drop, digest, wake, notify"]
  C1 --> D
  D --> C2["Code: thresholds and routing"]
  C2 -->|"Admit"| AG["Persistent agent, System Two"]
  C2 -->|"Needs a human"| UI["Review interface:<br/>approve, keep, or edit"]
  AG -.->|"Retunes filter questions"| D
```

- **High volume:** bundle questions per request (Clef 2 takes 64, OpenAI 400, Gemini 1,000 [S12][S16][S15]).
- **Agent-tuned filters:** the agent rewrites the question instructions and criteria; code replays the new filter against the recent event log before it goes live.
- **Dates and times:** extract them as `datetime` and compare in code, since decision models read dates as text [S25].
- **Audio, video or PDF events:** this is where vendor choice matters (see [Taxonomy](#taxonomy)).
- **Review interface:** System Two composes the view; code runs the approved action.

### Agent-to-agent negotiation

| Step | Category | Detail |
| --- | --- | --- |
| Screen the incoming message | Decision model | Noul "instructs the reader"; code strips and flags at 0.5+ (starting point) |
| Read the offer | Extractor | Price, term, dates with `source_only`; code rejects on null, high `p_null` or out-of-range values |
| Numeric policy check | Code | Floor price, budget, limits. Never ask a model whether a number is within a limit |
| Non-numeric policy check | Decision model | Noul "is this clause within policy?" |
| Accept / counter / walk away | Decision model + code | Choice plus a concession Score; code holds the concession schedule and computes the counter |
| Write the counter-offer | System Two | Words only; the numbers come from code |
| Commit | Code, or a human | Signing is a side effect; handle `refusal` and HTTP 400 as "escalate" |

## Evaluation checklist

A System One step earns its place when all of these hold:

- [ ] **Code baseline first.** A rule or regex cannot reach the same accuracy.
- [ ] **Labeled set.** About 100 examples to start, drawn from real traces.
- [ ] **Accuracy at the threshold.** Precision and recall at the operating point, not overall accuracy. Set a kill rule up front, for example replay precision of 0.7 or better before a judgment speaks to a worker.
- [ ] **Calibration.** Brier score and reliability buckets; count confident-and-wrong cases separately.
- [ ] **Stability.** Shuffle the options and re-ask; record the flip rate.
- [ ] **Null and "none fits" behavior.** Test inputs where the right answer is absent.
- [ ] **Latency.** p50 and p95 measured from your own machine, against the step's timeout.
- [ ] **Cost per 1,000 steps,** set against what the step saves, such as avoided review rounds.
- [ ] **Shadow mode.** Log only, no effect on workers, until the numbers above hold.
- [ ] **Version pinning.** Re-run the set before changing model version or vendor.
- [ ] **Escalation path.** Every unsure, null, refusal and timeout has a defined next stage.

## Unknowns and caveats

- **Clairic accuracy** is Cloudflare internal and self-reported, and "there are no public extraction benchmarks yet" [S9]. No independent accuracy or calibration numbers were found.
- **Clairic limitations** (multi-step arithmetic, narrow intervals, basic forecasting) were stated for the Oct 19 preview and have not been publicly re-tested on the Nov 18 models.
- **Clairic status** is unclear: the blog presents an updated release, while the docs still say preview.
- **Clairic's "one parallel pass" launch claim** no longer holds for text and number fields [S9].
- **Decision-model benchmarks and latencies** are vendor-reported, including Cloudflare's tables that rank Clef 2 above the others [S12].
- **Jev 1.16** improvements are TypeSafe's claims. The pipeline anecdote predates or straddles its Dec 16 release, so re-run a replay set before moving.
- **Gemini Decisions** has no GA date and stays on `v1beta`. Decision 2 changed Noul range and `score` confidence, so thresholds need recalibrating [S15].
- **OpenAI Decisions:** confidence formula, any calibration claim, and the context window were not found.
- **Clef 2 video input:** the Hugging Face card and the Workers AI docs disagree [S19][S13].
- **The coding-agent pipeline example** comes from unpublished, partial logs. Treat it as qualitative, not as citable evidence.
- **Every threshold on this page** is a starting point to tune on labeled data.

## Sources

- [S1] https://typesafe.ai/blog/introducing-system-one-models-and-jev ; https://typesafe.ai/blog
- [S2] https://blog.cloudflare.com/clairic-extraction-model/
- [S3] https://docs.typesafe.ai/cookbooks/rerank_typesafe
- [S4] https://docs.typesafe.ai/cookbooks/llm_guardrails
- [S5] https://systemonemodels.org/ (secondary)
- [S6] https://developers.cloudflare.com/workers-ai/models/clairic/schema-input.json
- [S7] https://developers.cloudflare.com/workers-ai/models/clairic/ ; https://developers.cloudflare.com/workers-ai/models/clairic-flash/
- [S8] https://developers.cloudflare.com/workers-ai/platform/pricing/
- [S9] https://blog.cloudflare.com/open-clairic/ ; https://huggingface.co/Cloudflare/clairic ; https://huggingface.co/Cloudflare/clairic-flash
- [S10] https://docs.typesafe.ai/models
- [S11] https://docs.typesafe.ai/changelog
- [S12] https://developers.cloudflare.com/changelog/post/2026-12-11-clef-2-workers-ai/
- [S13] https://developers.cloudflare.com/workers-ai/models/clef-2/ ; https://developers.cloudflare.com/workers-ai/llms.txt
- [S14] https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-decision-2/ ; https://ai.google.dev/gemini-api/docs/pricing
- [S15] https://aistudio.google.com/docs/decisions-api ; https://ai.google.dev/gemini-api/docs/models/gemini-decision-2
- [S16] https://developers.openai.com/api/docs/guides/decisions ; https://openai.com/index/decisions-api/
- [S17] https://developers.openai.com/api/reference/resources/decisions/methods/create/
- [S18] https://www.liquid.ai/blog/d1-2 ; https://docs.scaledown.ai/api-reference/extract-overview
- [S19] https://huggingface.co/Cloudflare/clef-2
- [S20] https://docs.typesafe.ai/concepts/primitives
- [S21] https://docs.typesafe.ai/concepts/confidence
- [S22] https://developers.cloudflare.com/workers-ai/concepts/decision-models/ ; https://docs.typesafe.ai/concepts/system-one
- [S23] https://developers.cloudflare.com/changelog/post/2026-12-09-clairic-faster-more-images/
- [S24] https://developers.cloudflare.com/workers-ai/concepts/extraction-models/
- [S25] https://docs.typesafe.ai/model-jaggedness
- [S26] https://openrouter.ai/docs/guides/community/jev
- [S27] https://x.com/Vtrivedy10/status/2135081763688853984

---

## Timeline

- **2026-12-24:** Seeded the System One model selection rubric.
