# sdd-engineering

Spec-driven development with Claude Code: from a request to code that is checked against every acceptance criterion. Four
agents and two skills do the work. You approve the spec, answer the plan's questions and decide on the commit.

```bash
claude plugin install sdd-engineering@dev-digest-ai-marketplace
```

This also installs [engineering-paved-path](../engineering-paved-path) (shared skills), [research-tools](../research-tools)
(the researcher) and [architecture-review](../architecture-review) (the architecture reviewer). It needs Claude Code 2.1.110
and Node.js 18, or later versions. See [Compatibility](COMPATIBILITY.md).

## How it works together

```mermaid
flowchart TD
    request([Your request]) --> spec["spec-creator<br/>what and why"]
    spec -->|questions| you1{{You answer}}
    you1 --> spec
    spec -->|draft| approve{{You approve the spec}}
    approve --> plan["implementation-planner<br/>how and in what order"]
    research["researcher<br/>facts, when needed"] -.-> plan
    plan -->|questions| you2{{You answer}}
    you2 --> run["/sdd-engineering:run-plan"]

    subgraph loop [run-plan]
        implement["implementer<br/>one run per batch"] --> review["architecture-reviewer and<br/>plan-verifier, gap mode"]
        review -->|findings, up to 3 rounds| implement
        review -->|nothing to fix| verify["plan-verifier<br/>final verdict per criterion"]
        verify -->|not met, up to 2 times| implement
    end

    run --> implement
    verify --> decide{{You decide on the commit}}
    decide -.-> retro["/sdd-engineering:workflow-retro"]
```

The files connect the steps. The spec numbers its criteria (`AC-1`). Every step of the plan names the criteria it covers.
The verifier returns one verdict for each criterion and step. So a requirement can't get lost without someone noticing.

| Step | Who | You get |
| :- | :- | :- |
| 1. What and why | `sdd-engineering:spec-creator` | Questions, then a draft spec `docs/specs/SPEC-01-<name>.md` |
| 2. Approval | **You** | Set `Status: approved`, or tell Claude to do it |
| 3. Open technical questions, if any | `research-tools:researcher` | An answer with evidence |
| 4. How | `sdd-engineering:implementation-planner` | A plan with steps, tests and questions |
| 5. Decisions | **You** | A plan ready to run |
| 6. Build and check | `/sdd-engineering:run-plan` | Code, reviews and a verdict for every criterion |
| 7. Commit and pull request | **You** | |
| 8. Look back, optional | `/sdd-engineering:workflow-retro` | Numbers and proposals |

## Example

> Use sdd-engineering:spec-creator: support staff need to cancel an order that hasn't shipped.

The agent reads the code and asks what you alone can decide, such as "Who may cancel an order?". Then it writes
`docs/specs/SPEC-01-cancel-order.md`:

```markdown
- **AC-1** WHEN a support agent cancels an open order, the API shall set its status to `cancelled`. [Verify: unit]
- **AC-2** IF the order has shipped, THEN the API shall answer with status 409. [Verify: integration]
```

> The spec is approved. Plan it with sdd-engineering:implementation-planner.

The plan has steps such as "S1 [api] Add the cancel rule. Covers: AC-1, AC-2". Its first question is always the execution
mode: one agent for a small change, or several with reviews.

> /sdd-engineering:run-plan

Claude saves the plan, builds it and returns the result:

```markdown
| ID | Requirement | Method | Verdict | Evidence |
| :- | :- | :- | :- | :- |
| AC-1 | Cancel an open order | Test | Met | `test/orders.test.ts:12`, `npm test`: 8 passed |
| AC-2 | Refuse a shipped order | Test | Met | `test/orders.api.test.ts:31` |
```

## Agents and skills

| Name | Input | Output | Can change |
| :- | :- | :- | :- |
| `spec-creator` | A request, designs, your answers | Spec and questions | Its own draft specs |
| `implementation-planner` | An approved spec or a technical task | Development Plan, or "Spec needed" | Nothing |
| `implementer` | A plan, and a batch or findings | Code, tests and a report | Files in the project, with the limits below |
| `plan-verifier` | A plan | A verdict with evidence for every item | Nothing |
| `/sdd-engineering:run-plan` | A plan file, `--mode single` or `multi`, `--rounds N`, `--resume` | A verified change | The plan and state files. The implementer changes code |
| `/sdd-engineering:workflow-retro` | `--deep`, `--run <id>`, a time window | Numbers and proposals | The retro ledger |

Only you can start the two skills. The agents also work one at a time, for example the verifier for a plan you built
yourself.

## Settings

The plugin works without settings, but **set the check commands**. Without them the agents don't know how to test your
project, and a criterion that needs a test can't be marked as met. Commit `.claude/sdd-engineering.json`:

```json
{
  "specs": ["docs/specs"],
  "plans": "docs/specs/plans",
  "base": "origin/main",
  "context": ["CLAUDE.md", "docs/architecture.md"],
  "retroLedger": "docs/retro/ledger.md",
  "packages": {
    "api": { "path": "server", "typecheck": "npm run typecheck", "lint": "npm run lint", "test": "npm test" }
  },
  "skills": {
    "engineering-paved-path:zod": ["server/src/**/schema.ts"]
  },
  "protected": ["server/src/db/migrations/**"]
}
```

| Field | Default | Meaning |
| :- | :- | :- |
| `specs` | `["docs/specs"]` | Folders for specs |
| `plans` | `"docs/specs/plans"` | Folder for plans |
| `base` | `"origin/main"` | What changes are compared with |
| `context` | `["CLAUDE.md"]` | Guides that every agent reads |
| `retroLedger` | `"docs/retro/ledger.md"` | File for retrospectives |
| `packages` | None | Check commands. Each runs from the package's `path`. Don't use commands that change files |
| `skills` | None | Skills that the implementer must load for matching files. Without it, the planner chooses |
| `protected` | None | Files that the implementer can't edit |

Runs keep their state in `.sdd/`, which Git ignores.

## What the hooks do

The hooks affect only this plugin's agents, not your main session or other agents.

| Agent | Limit |
| :- | :- |
| `spec-creator` | Bash can only read. Writes only draft specs, and can't approve them |
| `implementation-planner` | Bash can only read |
| `plan-verifier` | Bash can only read and run the commands from `packages` |
| `implementer` | No commits, pushes, branches, pull requests, recursive `rm`, `sudo`, or database migrations and seeds. No edits to specs, plans, `.claude/`, `.git/`, `.env` files, lockfiles and `protected` |

No agent can read `.env` files. `.env.example` is fine.

A second hook checks reports and sends an incomplete one back, at most three times. In a spec, every mandatory
requirement must have a criterion. A plan must cover every criterion. The verifier must have a row with evidence for
each item. The implementer can't say `DONE` without running the configured checks after its last edit. The hook only
reads what the agent ran and never runs your project's commands itself.

## Limits

- **Nothing here looks for general bugs or security problems.** Run `/code-review` before the pull request.
- The hooks check the text of commands and reports. They prevent mistakes and aren't a sandbox. They can't tell whether a
  verdict is right, or whether a spec lists every requirement.
- Specs are written in English, because the check for acceptance criteria knows only English keywords.
- `spec-creator` can't open Figma links. Give it screenshots.
- A full run uses many tokens. For a small change, choose the single-agent mode or skip this flow.
- `workflow-retro --deep` reads Claude Code's transcripts, whose format can change without notice.
- Shared skills cover TypeScript projects. In other projects, the agents use your own guides.

## Evals

They are in [evals/sdd-engineering](../../evals/sdd-engineering), outside the plugin, because an eval inside a plugin can't
load its dependencies. From the repository root:

```bash
claude plugin eval . --case "sdd-*" --ablation with-without --scaffold --allow-tools Bash Write Edit --judge-model sonnet --no-publish
```
