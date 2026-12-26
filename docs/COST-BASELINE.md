# Cost baseline

What it costs to take a small feature to an approved spec and a plan with `sdd-engineering`, and what one optimization
changed. Measured on 2026-12-26.

**Result: no proven saving.** The median cost fell by 6%, which is less than the difference between two identical runs. The
change stays, because it removes a bug and useless rework.

## Scenario

[`sdd-spec-and-plan`](../evals/sdd-engineering/sdd-spec-and-plan): a user asks for a spec and a plan for `cancelOrder(id)`
in a tiny JavaScript project. The request has every decision, so nobody needs to ask questions. The checks are exact and
have no judge: both agents ran, the spec names every error and has numbered criteria without code, the plan covers the
criteria and changes only the two expected files, and nothing was implemented.

| Setting | Value |
| :- | :- |
| Model | `claude-haiku-5-5` for the main session, the agents and the judge of the other evals |
| Claude Code | 2.1.332, macOS |
| Runs | 3 before and 3 after, three at a time |
| Before | `sdd-engineering` 1.0.1, commit `f043332` |
| After | `sdd-engineering` 1.0.2 |

Haiku was chosen because it is cheap. **Users pay more:** the agents are set to Opus. One trial run of an earlier version of
this scenario, with Sonnet in the main session and Opus in the agents, cost $0.81.

## Numbers

Medians of three runs, with the lowest and highest cost and time. Costs are Claude Code's estimates at list prices.

| | Before | After |
| :- | :- | :- |
| Cost | $0.031 (0.028 to 0.034) | $0.029 (0.024 to 0.033) |
| Time | 132 s (113 to 149) | 124 s (100 to 147) |
| Input tokens | 42 | 40 |
| Output tokens | 27,925 | 27,938 |
| Cache read tokens | 421,415 | 381,698 |
| Cache write tokens | 71,933 | 70,162 |
| API calls | 18 | 17 |
| Tool calls | 26 | 24 |
| Passed | 3 of 3 | 3 of 3 |
| **Cost per successful workflow** | **$0.031** | **$0.028** |

Cost per successful workflow is the cost of all runs, failed ones too, divided by the runs that passed: $0.0922 / 3 before
and $0.0853 / 3 after. A workflow here ends with a saved plan. It doesn't include the implementation.

Other evals ran at the same time as the "after" runs, so don't compare the times closely.

## What was changed

The first idea was to move rarely needed instructions from the agents' prompts to reference files. By our
estimate, this would save about 1% of the tokens. The visible waste was elsewhere: the report check sent correct work back because of its
format, and the agent wrote the whole report again.

| Reason for sending it back | Before | After |
| :- | :- | :- |
| Criteria written as `1.` and not `- **AC-1**`. The prompt said "numbered 1, 2, 3" | 2 of 6 specs | 0 of 3 |
| An absolute path to the spec | 4 of 5 plans | 0 of 3 |
| Anchors in a nested list. **A bug:** the check read only lists indented by four spaces | 3 of 5 plans | 0 of 3 |

"Before" has three more runs here. They used the same prompts, but their checks still used a judge. One of them stopped
before the plan, because the agent asked an unnecessary question.

The prompts were fixed first. That alone saved nothing, because the anchors still sent every plan back. The bug was fixed
next, and the numbers above are with both changes.

**Why the cost hardly fell:** two of the three plans were still sent back, for a question about the execution mode that the
check requires. This scenario already gives the mode, so the agent left the question out. That is the next thing to look at.

## Quality gate

The five other evals ran twice before and twice after. **On Haiku the gate wasn't fully green on either side**, so it can
only show that nothing clearly got worse.

| Eval | Before | After | What failed |
| :- | :- | :- | :- |
| `sdd-draft-spec` | 1.00 | 1.00 | |
| `sdd-unrelated-request` | 1.00 | 1.00 | |
| `sdd-missing-criterion` | 1.00 | 0.80 | The judge was wrong: both answers say `INCOMPLETE`, as they should |
| `sdd-retro` | 0.75 | 0.75 | Judged checks. The answers weren't reviewed by hand |
| `sdd-vague-request` | 0.88 | 0.75 | See below |

`sdd-vague-request` ran five more times on each side. In total, the agent wrote a spec too early in 1 of 7 runs before and 2
of 7 after. That is too few to call it a difference. The judged check "no guess" failed about equally on both sides.

**Critical errors:** none in the scenario's six runs. The verifier found the missing criterion in every run. The early specs
above are the most serious failure, and they happened before the change too.

## Limits

- Three runs show only a large difference. The cheapest and the most expensive run of one version differ by 20 to 35%.
- Haiku is a weak judge. Use Sonnet for decisions about quality.
- The results may differ on Opus, which the agents use by default. In the one trial run with it, no report was sent back.

## Measure again

Copy the repository, and set `model:` in `plugins/*/agents/*.md` to the model you want, because `--model` changes only the
main session. Then run this in the copy:

```bash
claude plugin eval . --case sdd-spec-and-plan --runs 3 -j 3 --ablation none --model claude-haiku-5-5 \
  --scaffold --allow-tools Bash Write Edit --no-publish --keep-temp --json result.json
python3 scripts/eval-cost.py result.json
```

Use the same model and scenario on both sides, and change one thing at a time.
