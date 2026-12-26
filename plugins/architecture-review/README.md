# architecture-review

An agent that checks changed code against the project's architecture and reports findings with evidence. It never edits
files.

```bash
claude plugin install architecture-review@dev-digest-ai-marketplace
```

This also installs [engineering-paved-path](../engineering-paved-path), which has the shared architecture skills. The
agent needs them when your project has no rules of its own.

## When to use it

Use it after you change code and before you open a pull request. It answers one question: **is the code in the right place,
and does it import only what it may?** For example, it finds:

- a database query in a route handler
- a business rule that imports the web framework
- a page that imports another page's private components
- a request to the API from a component, past the data layer

It doesn't look for bugs, security problems, style or missing tests. Use `/code-review` for those.

## Use

> Use architecture-review:architecture-reviewer to review my changes against origin/main.

The agent:

1. Finds the changed files, committed or not.
2. Runs the project's lint command, if there is one in the settings.
3. Finds the rules that apply. See [Where the rules come from](#where-the-rules-come-from).
4. Reports each problem with its severity, rule, `path:line` and a suggested place for the code.

[sdd-engineering](../sdd-engineering) runs this agent for you when a plan is implemented in multi-agent mode.

## What you get

A shortened example:

```markdown
## Architecture review
**Verdict:** CHANGES REQUESTED
**Base:** `origin/main` · `cancel-order` @ `4f2a91c`
**Rules used:** `docs/architecture.md`, engineering-paved-path:onion-architecture

### Findings
| ID | Severity | Rule | Location | Evidence | Fix |
| :- | :- | :- | :- | :- | :- |
| A1 | CRITICAL | Services don't import the store, from `docs/architecture.md` | `src/orders/service.ts:1` | `import { createStore } from "./store"` | Pass the store in from `app.ts` |
```

| Verdict | Meaning |
| :- | :- |
| PASS | No problems that must be fixed |
| CHANGES REQUESTED | There is a CRITICAL or WARNING finding, or lint fails on the changed code |
| BLOCKED | The lint command couldn't run |
| NO RULES | Neither the project's docs nor the shared skills fit this code |

| Severity | What to do |
| :- | :- |
| CRITICAL | Fix it before the merge. Other code will build on the mistake |
| WARNING | Fix it before the merge |
| SUGGESTION | Your choice. No rule is broken |

The agent doesn't fix anything. To continue, ask Claude: "Fix A1, then review again." If you disagree with a finding, add
the exception to your architecture docs. The next review will follow it.

Problems that were there before your change are listed separately and don't affect the verdict.

## Where the rules come from

1. **Your project first:** the files in `context`, or `CLAUDE.md`, and the architecture docs and decision records that the
   agent finds.
2. **Shared skills where your docs say nothing:** `engineering-paved-path:onion-architecture` for a TypeScript backend and
   `engineering-paved-path:frontend-ui-architecture` for React or Next.js.

Your rules always win. For another stack without written rules, the verdict is NO RULES. A few lines are enough to start,
for example in `docs/architecture.md`:

```markdown
- `routes/` handles HTTP only and calls `services/`.
- `services/` holds business rules and must not import `db/`.
```

## Settings

None are needed. To set the base branch, the docs with your rules and the lint commands, add
`.claude/sdd-engineering.json`:

```json
{
  "base": "origin/main",
  "context": ["CLAUDE.md", "docs/architecture.md"],
  "packages": {
    "api": { "path": "server", "lint": "npm run lint" }
  }
}
```

All plugins in this marketplace share this file. `lint` runs from the package's `path`. Use a command that doesn't change files, so without `--fix`.

## What the hooks do

The hooks need Node.js 18 or later. Your main session and other agents aren't affected.

- Bash runs only read commands and the `lint` commands from the settings. Everything else is blocked.
- `.env` files can't be read. `.env.example` can.
- A report without a verdict, a rule or a `path:line` goes back to the agent, at most three times. So does a report from
  an agent that skipped a configured lint command.

## Limits

- The hooks check the text of a command and the shape of a report. They aren't a sandbox and can't tell whether a finding
  is right.

## Evals

They are in [evals/architecture-review](../../evals/architecture-review), outside the plugin, because they also load
`engineering-paved-path`, and an eval inside a plugin can't load another one. From the repository root:

```bash
claude plugin eval . --ablation with-without --scaffold --allow-tools Bash --judge-model sonnet --no-publish
```
