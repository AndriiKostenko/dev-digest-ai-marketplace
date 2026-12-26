# architecture-review

An agent that checks changed code against the project's architecture and reports findings with evidence. It never edits
files.

```bash
claude plugin install architecture-review@dev-digest-ai-marketplace
```

This also installs [engineering-paved-path](../engineering-paved-path), which has the shared architecture skills.

## Use

After you change code and before you open a pull request:

> Use architecture-review:architecture-reviewer to review my changes against origin/main.

The agent:

1. Finds the changed files, committed or not.
2. Runs the project's lint command, if there is one in the settings.
3. Takes the rules from the project's own docs. Where they say nothing, it uses the shared skill for a TypeScript backend
   or a React frontend.
4. Reports each problem with its severity, rule, `path:line` and a suggested place for the code.

| Verdict | Meaning |
| :- | :- |
| PASS | No problems that must be fixed |
| CHANGES REQUESTED | There is a CRITICAL or WARNING finding, or lint fails on the changed code |
| BLOCKED | The lint command couldn't run |
| NO RULES | Neither the project's docs nor the shared skills fit this code |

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

`lint` runs from the package's `path`. Use a command that doesn't change files, so without `--fix`.

## What the hooks do

The hooks need Node.js. Your main session and other agents aren't affected.

- Bash runs only read commands and the `lint` commands from the settings. Everything else is blocked.
- `.env` files can't be read. `.env.example` can.
- A report without a verdict, a rule or a `path:line` goes back to the agent, at most three times. So does a report from
  an agent that skipped a configured lint command.

## Limits

- It doesn't look for bugs, security problems or missing tests.
- The hooks check the text of a command and the shape of a report. They aren't a sandbox and can't tell whether a finding
  is right.

## Evals

They are in [evals/architecture-review](../../evals/architecture-review), outside the plugin, because they also load
`engineering-paved-path`, and an eval inside a plugin can't load another one. From the repository root:

```bash
claude plugin eval . --ablation with-without --scaffold --allow-tools Bash --judge-model sonnet --no-publish
```
