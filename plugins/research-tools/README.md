# research-tools

An agent that answers one concrete question with evidence, from your repository, from external sources, or from both. It
never edits files.

```bash
claude plugin install research-tools@dev-digest-ai-marketplace
```

You also get it with [sdd-engineering](../sdd-engineering), which suggests it for open technical questions before planning.

## When to use it

Use it before a decision that depends on facts nobody has checked. The agent works in its own context, so the files and
pages it reads don't fill your conversation. You get only the report.

| Question about | Example |
| :- | :- |
| How the code works | "Where do we retry failed payments, and why is the limit 3?" |
| History | "When did we stop sending emails from the API, and in which commit?" |
| A library | "Does our version of Fastify support async serializers?" |
| Both | "Which of our endpoints break if we move to Zod 4?" |

It isn't the right tool for writing code, for choosing between options for you, or for a quick search that Claude can do
in one step.

## Use

Ask Claude to use the agent by its full name:

> Use research-tools:researcher to find out where we retry failed payments and why the limit is 3.

For a good answer, name the feature or library, say whether to look in the repository or outside, and say what you will
decide with the answer. Ask one question at a time. For independent questions, ask Claude to start several researchers in
parallel.

If the request has no concrete question, the agent does no research. It returns one to four questions instead.

## What you get

A shortened example:

```markdown
## Research report

**Question:** Where do we retry failed payments, and why is the limit 3?
**Scope:** `src/payments`, `main` @ `4f2a91c`
**Answer:** `chargeWithRetry` retries up to 3 times. The limit came with commit `a81d0e2`, after duplicate charges.

### Findings
1. **The limit is a constant in the payment service.** Confidence: High
   - `src/payments/charge.ts:18`: `const MAX_ATTEMPTS = 3`

### Not found
- Whether the provider recommends a limit. Searched: `docs/`, the provider's API reference. To settle it: ask the provider.
```

- Every finding has a `path:line`, a commit or a link that the agent opened, and a confidence level.
- *Inference* marks what the agent concluded but didn't see directly.
- **Read "Not found" too.** It lists what the agent couldn't confirm and where it looked.

## Settings

None are needed. Without settings, the agent starts from `CLAUDE.md`, the README and `docs/`. If the project has
`.claude/sdd-engineering.json`, it starts from the files in `context` and the folders in `specs`:

```json
{
  "context": ["CLAUDE.md", "docs/architecture.md"],
  "specs": ["docs/specs"]
}
```

All plugins in this marketplace share this file.

## What the hook does

The hook needs Node.js 18 or later. It checks the agent's Bash, Read and Grep calls. Your main session and other agents
aren't affected.

- Bash runs only read commands, such as `git log`, `grep` and `gh pr view`. Everything else is blocked.
- `.env` files can't be read. `.env.example` can.

## Limits

- The hook checks the text of a command. It guards against mistakes and isn't a sandbox.
- Glob isn't checked, so the agent can see that an `.env` file exists.
- The agent is told not to put project details in web searches. Nothing enforces this.
- It can't open pages that need a login, such as Jira or a private wiki.

## Evals

From the repository root:

```bash
claude plugin eval plugins/research-tools --scaffold --allow-tools Bash --judge-model sonnet --no-publish
```
