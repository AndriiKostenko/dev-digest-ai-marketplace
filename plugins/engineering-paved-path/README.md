# engineering-paved-path

Seven engineering skills for TypeScript projects: where code goes, and how to use Fastify, Zod, PostgreSQL, Drizzle and
TypeScript well. Claude follows them when it writes or reviews code.

```bash
claude plugin install engineering-paved-path@dev-digest-ai-marketplace
```

You also get it with [architecture-review](../architecture-review) and [sdd-engineering](../sdd-engineering), which use
these skills.

## Skills

| Skill | Use it for |
| :- | :- |
| `onion-architecture` | Where backend code goes and what it may import |
| `frontend-ui-architecture` | Where React and Next.js code goes and what it may import |
| `fastify-best-practices` | Routes, plugins, validation, errors, authentication and deployment with Fastify |
| `zod` | Schemas, parsing, errors and type inference with Zod 4 |
| `postgresql-table-design` | Tables, data types, indexes and constraints |
| `drizzle-orm-patterns` | Schemas, queries, relations, transactions and migrations with Drizzle |
| `typescript-expert` | Compiler errors, slow type checks, strict mode, project references and tooling |

## Use

**Just work as usual.** Claude loads a skill when a task fits its description. These requests usually load one:

| You ask | Skill |
| :- | :- |
| "Add an endpoint that cancels an order" | `onion-architecture`, `fastify-best-practices` |
| "This route handler has 200 lines. Split it" | `onion-architecture` |
| "A second page needs this card. Where should it live?" | `frontend-ui-architecture` |
| "Validate the webhook payload" | `zod` |
| "Design tables for orders and refunds" | `postgresql-table-design` |
| "Write a query for orders with their items" | `drizzle-orm-patterns` |
| "Why is `tsc` so slow?" | `typescript-expert` |

**Load a skill yourself** when you want to be sure that Claude uses it:

```text
/engineering-paved-path:onion-architecture review the files I changed
```

**In your own agents and `CLAUDE.md`,** use the full name without the slash:

```markdown
Before you add or move backend code, load the `engineering-paved-path:onion-architecture` skill.
```

**In your own plugin,** also add `engineering-paved-path` to `dependencies` in its `plugin.json`.

## The two architecture skills

They work without any setup. A project's own rules come first: if its `CLAUDE.md` or architecture docs say something
else, Claude follows them and says so. The folder names in these skills are defaults for projects that have none.

**`onion-architecture`** splits a backend into rings. Dependencies point inward only:

```text
HTTP routes, repositories, adapters  →  use cases and ports  →  domain rules
```

**`frontend-ui-architecture`** splits a frontend into layers. Each layer imports only from the ones after it:

```text
routes  →  shared components  →  data access and logic  →  design system and API types
```

Each skill has a table that says where every kind of code goes, code templates and a review checklist. The main choices
and their reasons:

| Choice | Why |
| :- | :- |
| Rings live inside each feature folder, not in global `domain/` or `infrastructure/` folders | A feature stays in one place and can change alone |
| The use case opens the transaction, not the route or repository | It knows which writes belong together |
| Dependencies are wired by hand in one file per feature | It needs no library, and the wiring is easy to read |
| A component stays in its route until a second route needs it | Code that is shared too early is hard to change |
| No `utils` or `common` files | A name should say what is inside |
| Old code isn't rewritten unless you ask | A small task shouldn't become a large refactoring |

`onion-architecture` also includes a
[dependency-cruiser config](skills/onion-architecture/references/dependency-cruiser.cjs) to copy if you want CI to check
the import rules.

## What runs on your machine

There are no hooks, servers or commands that run on load. `typescript-expert` includes a Python script that Claude may
run to collect diagnostics. It reads the project's files and runs the TypeScript version installed in the project.

## Limits

- The skills target TypeScript. The architecture rules can apply to other languages, but the examples don't.
- `zod` targets Zod 4. Check its advice before using it with Zod 3.

## Evals

`evals/` checks both architecture skills. From the repository root:

```bash
claude plugin eval plugins/engineering-paved-path --judge-model sonnet --no-publish
```

Use `--judge-model sonnet`: the default judge often marks correct answers as wrong here.

## Sources and licenses

Five skills come from other repositories, under the MIT License. Each folder has its `LICENSE`.

| Skill | Source | Changes |
| :- | :- | :- |
| `fastify-best-practices` | [mcollina/skills](https://github.com/mcollina/skills/tree/80b0da77af6efaed18e8741d9905cac5b95ead08/skills/fastify) | None |
| `zod` | [pproenca/dot-skills](https://github.com/pproenca/dot-skills/tree/cf93c57cac89d6fc3e4194686000411567f5caf3/skills/.curated/zod) | None |
| `postgresql-table-design` | [wshobson/agents](https://github.com/wshobson/agents/tree/6bd882757248cbe78282d8625b61fec169bf3045/plugins/database-design/skills/postgresql-table-design) | None |
| `drizzle-orm-patterns` | [giuseppe-trisciuoglio/developer-kit](https://github.com/giuseppe-trisciuoglio/developer-kit/tree/fe73fb33a09ee6562eeec7415a3f9a3bcf795177/plugins/developer-kit-typescript/skills/drizzle-orm-patterns) | Removed `allowed-tools`, which let the skill run any shell command without asking |
| `typescript-expert` | [sickn33/antigravity-awesome-skills](https://github.com/sickn33/antigravity-awesome-skills/tree/750863cdbb8724b6973d95e88911fbe5d76199c0/skills/typescript-expert), adapted from vudovn/ag-kit | None |

The two architecture skills are our own. Their reading lists are in `references/sources.md` in each folder.
