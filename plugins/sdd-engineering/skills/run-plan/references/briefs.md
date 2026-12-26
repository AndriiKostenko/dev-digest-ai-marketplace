# Briefs

Fill in the `<…>` parts and send the text as the agent's prompt. An agent sees only its brief and the files it names. Copy
requirements and findings word for word. Leave out lines that don't apply. Keep the `Plan:` and `Mode:` lines on their own
lines: the report checks read them.

## Implement: `sdd-engineering:implementer`

```text
Plan: <path>
Batch: <B2>
Do only the steps of this batch: <S3, S4>.
Finished batches: <B1, and the files it changed>
Running now: <B3 in web/, don't touch its files>
The user's answers to the plan's questions: <answers>
```

## Fix: `sdd-engineering:implementer`

```text
Plan: <path>
Fix round <2>. Fix only these findings and report each one under "Fixes".

| Finding | Severity | Location | Problem | Suggested fix |
| :- | :- | :- | :- | :- |
| L3 | WARNING | `src/orders/service.ts:41` | <problem> | <fix> |

Earlier attempts: <L3: what changed and what the reviewer still reports>
```

## Architecture review: `architecture-review:architecture-reviewer`

```text
Review the changes against <base>, committed or not.
Notes for reviewers: <from the plan and the implementer's reports>
Fixed since your last review: <L3 at path:line>. Check that each is resolved, then review the rest as usual.
```

## Gap check: `sdd-engineering:plan-verifier`

```text
Mode: gap
Plan: <path>
Base: <base>
```

## Final verification: `sdd-engineering:plan-verifier`

```text
Plan: <path>
Base: <base>
Accepted or deferred findings: <L5, and what the user decided>
Results from the user: <AC-4 checked by hand: works>
```
