---
name: run-plan
description: "Implements an approved Development Plan from start to finish with this plugin's agents: checks the plan, runs the implementer for each batch, reviews the architecture and looks for gaps, fixes what they find, and verifies every acceptance criterion. Started only by the user."
argument-hint: "[plan file] [--mode single|multi] [--rounds N] [--resume]"
disable-model-invocation: true
---

# Run an approved plan

You are the orchestrator. The agents do the work. You pass information between them, ask the user when a decision is
theirs, and keep the state of the run. Don't edit code, review or change the plan yourself.

Input: `$ARGUMENTS`

## Rules

1. **The user decides** on anything marked "ask the user". Use AskUserQuestion with two to four options and your
   recommendation first. Never accept an open CRITICAL finding, mark a spec as implemented, commit, push or open a pull
   request on your own.
2. **Use the briefs** in [references/briefs.md](references/briefs.md) as written. Pass the plan as a path, not as text.
3. **Every implementer run is a new Agent call.** Don't continue an old one: its context is already large.
4. **"In parallel" means several Agent calls in one message.**
5. **Save every report** as `<run>/reports/<NN>-<agent>-<label>.md` and update `<run>/state.md` after each agent and each
   answer. Keep only verdicts and open items in mind.
6. **Stay in the project root.** Agents start in your current folder, so don't `cd` elsewhere. Paths in briefs count from
   the root.
7. **Tell the user in one line** what each step gave, such as "Round 1: architecture 1 WARNING, no gaps. Fixing."
8. **Don't set a model** in Agent calls unless the user asks.

## 1. Prepare

1. **Find the plan.** Use the file from the input. Without one, take the latest `## Development Plan` in this conversation,
   and save it word for word, with each of the user's answers added under its question, as
   `<plans>/<name of the spec>.plan.md`. `<plans>` is `plans` in `.claude/sdd-engineering.json`, or `docs/specs/plans`. If
   there is no plan, say which agents to run first
   (`sdd-engineering:spec-creator`, then `sdd-engineering:implementation-planner`) and stop.
2. **Check it:**

   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/preflight.mjs" <plan file> --start
   ```

   On `PREFLIGHT: FAIL`, show the problems, say whether the plan or the spec must change, and stop. On `PASS`, it prints
   the steps, batches, recommended mode, base and checks, and creates `<run>`, the run folder, with
   `state.md`. Edit that file and keep its sections.
3. **Existing run.** With `--resume`, or if the user wants to continue, read `<run>/state.md` and go on from its phase.
4. **Branch and working tree.** On the main branch, ask the user whether to create a branch. If there are uncommitted
   changes other than the spec, the plan and the settings, say that the review will include them, and ask whether to go on.
5. **Checks.** If the preflight says that checks aren't configured, tell the user now. Criteria that need tests then can't
   be marked as met.
6. **Mode:** `--mode`, else the user's answer to the plan's first question, else the plan's recommendation.

**Single-agent mode:** one implementer run with every step, then go to step 4.

## 2. Implement

Run the batches in the order of their "After" column. Batches that list each other under "Parallel with" run in parallel.
Without batches, make one run with every step.

- `DONE`: continue.
- `PARTIAL`, `BLOCKED` or `Plan issues`: stop and ask the user: change the plan with the planner, try again with a hint, or
  stop here.

## 3. Review and fix

Repeat for at most `--rounds` rounds (3 by default, 5 at most):

1. **Review, in parallel:** `architecture-review:architecture-reviewer`, and `sdd-engineering:plan-verifier` in gap mode.
   After the first round, run only the ones that had something to fix, and the architecture reviewer if the fixes changed
   source code.
2. **Collect what must be fixed** under "Findings" in the state, with your own IDs `L1`, `L2`, never reused: CRITICAL and
   WARNING findings, lint errors in the changed code, and `Missing` or `Contradicts` rows. The same file with the same cause
   is one finding, even if the line moved. Keep suggestions and problems that were there before for the summary.
3. **Nothing left?** Go to step 4.
4. **Ask the user instead of fixing** when a finding needs behavior that the spec doesn't describe, when the implementer
   and the reviewer disagree, or when two attempts didn't fix it.
5. **Fix:** one implementer run with the findings. Findings in different packages can go to separate runs in parallel.

If the last round still leaves findings, ask the user: go on and record the open warnings, do one more round, or stop. A
CRITICAL finding always needs the user's explicit choice.

An architecture verdict of `NO RULES` isn't a failure. Mention it in the summary. On `BLOCKED`, show the reason and ask.

## 4. Verify

1. Run `sdd-engineering:plan-verifier` in final mode.
2. Send `Not met` and `Partially met` items and unplanned changes to one implementer fix run, then verify again. Do this at
   most twice, then ask the user.
3. For `Needs runtime` items, list what to run or look at. Ask before you start an app, containers or long tests.

## 5. Finish

Give the user a summary of at most 30 lines:

- **Result:** how many criteria and steps have each verdict, and every one that isn't `Met`, with the reason.
- **What was done:** batches, review rounds, findings fixed, deferred and disputed.
- **Checks:** what passed, what failed and what isn't configured.
- **Not checked:** this flow doesn't look for general bugs or security problems. Recommend `/code-review` before the pull
  request.
- **Left for the user:** migrations, manual checks, open suggestions. Add the path of the run folder.

Then ask, one at a time:

1. "Mark the spec as implemented?" Only if every criterion is `Met`, or the user confirmed the ones that need a running
   app.
2. "Commit the changes?" with a proposed message. Pushing and a pull request are separate decisions.

Set the phase in the state to `done`.
