# research-tools

An agent that answers one concrete question with evidence, from your repository, from external sources, or from both. It
never edits files.

```bash
claude plugin install research-tools@dev-digest-ai-marketplace
```

## Use

Ask Claude to use the agent by its full name:

> Use research-tools:researcher to find out where we retry failed payments and why the limit is 3.

The report starts with the answer. Each finding has a `path:line`, a commit or a link. "Not found" lists what the agent
couldn't confirm and where it looked. If the request has no concrete question, the agent returns questions instead.

## Settings

None are needed. If the project has `.claude/sdd-engineering.json`, the agent starts from the files in `context` and the
folders in `specs`:

```json
{
  "context": ["CLAUDE.md", "docs/architecture.md"],
  "specs": ["docs/specs"]
}
```

## What the hook does

The hook needs Node.js. It checks the agent's Bash, Read and Grep calls. Your main session and other agents aren't affected.

- Bash runs only read commands, such as `git log`, `grep` and `gh pr view`. Everything else is blocked.
- `.env` files can't be read. `.env.example` can.

## Limits

- The hook checks the text of a command. It guards against mistakes and isn't a sandbox.
- Glob isn't checked, so the agent can see that an `.env` file exists.
- The agent is told not to put project details in web searches. Nothing enforces this.

## Evals

From the repository root:

```bash
claude plugin eval plugins/research-tools --scaffold --allow-tools Bash --judge-model sonnet --no-publish
```
