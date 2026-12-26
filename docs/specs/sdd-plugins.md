# Spec: SDD Engineering and its shared plugins

| | |
| :- | :- |
| Status | Approved by Andrii Kostenko on 2026-12-26. One question is open ([section 10](#10-open-questions)) |
| Date | 2026-12-26 |
| Owner | Andrii Kostenko |
| Source | [AndriiKostenko/dev-digest](https://github.com/AndriiKostenko/dev-digest) at `24adb64`, folder `.claude/` |

## 1. Problem and goal

The spec-driven development (SDD) agents and skills live inside dev-digest and are tied to its folders, commands and
rules. No other project can use them.

The goal is four plugins in this marketplace. A user installs `sdd-engineering`, gets the other three automatically,
and can take a feature from request to verified code in any repository.

**Success criteria**

- `claude plugin install sdd-engineering@dev-digest-ai-marketplace` in an empty Claude Code setup installs and enables
  all four plugins.
- A small feature goes through the whole flow in a repository that isn't dev-digest, with no edits to plugin files.
- No plugin file mentions DevDigest or its paths, except to credit the source.

## 2. Plugins

```text
sdd-engineering ──► research-tools
       │
       ├──────────► architecture-review ──► engineering-paved-path
       │                                            ▲
       └────────────────────────────────────────────┘
                     every range is ^1.0.0
```

| Plugin | Contains | Depends on |
| :- | :- | :- |
| `engineering-paved-path` | 11 skills ([section 3](#3-shared-skills)) | None |
| `research-tools` | Agent `researcher` | None |
| `architecture-review` | Agent `architecture-reviewer` | `engineering-paved-path` |
| `sdd-engineering` | Agents `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`; skills `run-plan`, `workflow-retro` | All three |

`architecture-review` → `engineering-paved-path` isn't in the original outline. It is needed because the reviewer judges
code against the two architecture skills, and someone may install the reviewer alone.

Each plugin follows the same layout:

```text
plugins/sdd-engineering/
├── .claude-plugin/plugin.json   # version, author, dependencies
├── README.md                    # how everything works together
├── CHANGELOG.md                 # versions and releases
├── agents/                      # four agents
├── skills/run-plan/             # SKILL.md, references/briefs.md, scripts/preflight.mjs
├── skills/workflow-retro/       # SKILL.md, scripts/collect.mjs
├── hooks/hooks.json             # limits for the agents
└── scripts/                     # hook scripts and shared code
```

**Not moved:** product specs and plans, secrets, caches and run state, `CLAUDE.md` and `INSIGHTS.md` files,
`settings.json`, and DevDigest-specific instructions. The agents `correctness-reviewer`, `test-writer` and `doc-writer`,
and the skills `pr-self-review` and `engineering-insights`, also stay in dev-digest ([section 5](#5-how-the-flow-works)).

## 3. Shared skills

All shared skills go in `engineering-paved-path`, once. Other plugins call them by full name, such as
`engineering-paved-path:react-best-practices`.

| Skill | Mainly used by | Work needed |
| :- | :- | :- |
| `onion-architecture` | planner, implementer, architecture-reviewer | **Rewrite:** remove DevDigest modules, known deviations and `lint:arch` rules |
| `frontend-ui-architecture` | planner, implementer, architecture-reviewer | **Rewrite:** remove `@devdigest/*`, module paths and known deviations |
| `react-best-practices` | implementer | **On hold:** license or origin unclear |
| `next-best-practices` | implementer | **On hold:** license or origin unclear |
| `fastify-best-practices` | implementer | Copy |
| `react-testing-library` | implementer | **On hold:** license or origin unclear |
| `security` | spec-creator | **On hold:** origin unclear. Its examples are for Express and MongoDB, so say so in the README |
| `zod` | planner, implementer | Copy |
| `postgresql-table-design` | planner, implementer | Copy |
| `drizzle-orm-patterns` | implementer | Copy |
| `typescript-expert` | implementer | Copy |

The last four aren't in the original outline. The planner preloads `zod` and `postgresql-table-design` today, and
dev-digest's file-to-skill routing uses all four. `mermaid-diagram` is left out: only `spec-creator` mentions it, as an
optional extra, so that mention is removed.

- **SKILL-1.** `run-plan` and `workflow-retro` stay in `sdd-engineering`. Only this flow uses them.
- **SKILL-2.** Agents load shared skills with the `Skill` tool when the project's stack needs them, and don't preload
  them in `skills:`. Preloading a skill from another plugin works but isn't documented, and a project without React
  shouldn't pay for React rules. `architecture-reviewer` therefore needs the `Skill` tool added.
- **SKILL-3.** Copied skills come from the original repository at a recorded commit, not from dev-digest, and keep their
  license file. The README lists each source and change. `typescript-expert` in dev-digest is an older version with
  errors that its authors have since fixed.
- **SKILL-4.** Version 1.0.0 has the seven skills that aren't on hold. A skill cleared later is added in a minor version,
  which `^1.0.0` accepts. Agents must work without the skills on hold.

## 4. Making the agents portable

### Project settings

DevDigest paths become explicit inputs. A project keeps them in one committed file, `.claude/sdd-engineering.json`:

```json
{
  "specs": ["docs/specs"],
  "plans": "docs/specs/plans",
  "base": "origin/main",
  "context": ["CLAUDE.md"],
  "retroLedger": "docs/retro/ledger.md",
  "packages": {
    "api": { "path": "server", "typecheck": "pnpm typecheck", "lint": "pnpm lint", "test": "pnpm test" }
  },
  "skills": {
    "engineering-paved-path:fastify-best-practices": ["server/src/**/routes.ts"]
  },
  "protected": ["server/src/db/migrations/**"]
}
```

A file is used, not the plugin's `userConfig`, because `userConfig` values belong to one user, while these belong to the
project and the hooks need them too.

- **PORT-1.** Every field is optional. The defaults are the values above for `specs`, `plans`, `base`, `context` and
  `retroLedger`, and empty for the rest.
- **PORT-2.** A path or base branch given in the request wins over the file.
- **PORT-3.** Without a command for a check, agents report it as "not configured". They never guess a command or report
  the check as passed.
- **PORT-4.** Without `skills`, the planner picks skills by the project's stack and lists them in the plan.
- **PORT-5.** `architecture-reviewer` takes its rules from the project's own architecture docs first, then from the
  shared skills. If neither fits the stack, it says so and gives no findings.
- **PORT-6.** `researcher` and `spec-creator` lose their DevDigest traps, MCP tools and package names. `spec-creator`
  asks for screenshots instead of opening Figma links, because the names of Figma tools differ between setups.

### Paths and names

- **PORT-7.** Skills find their scripts through `${CLAUDE_SKILL_DIR}`, and hooks and agents through
  `${CLAUDE_PLUGIN_ROOT}`. Nothing refers to `.claude/skills/` or `.claude/agents/`.
- **PORT-8.** Agents are called by full name, such as `sdd-engineering:implementer`.

### Hooks

Today each agent declares its hooks in its own file. **Claude Code ignores `hooks` in agents that come from a plugin**, so
a plain copy would silently lose every limit, including read-only Bash.

- **HOOK-1.** Hooks move to each plugin's `hooks/hooks.json`. A script reads `agent_type`, which is the full name
  such as `research-tools:researcher`, and exits at once unless the call comes from one of its plugin's agents. The user's main session is never restricted.
- **HOOK-2.** These limits must hold:

  | Agent | Limit |
  | :- | :- |
  | `researcher`, `implementation-planner` | Read-only Bash |
  | `architecture-reviewer`, `plan-verifier` | Read-only Bash plus the configured checks |
  | `spec-creator` | Read-only Bash. Writes only its own drafts in the `specs` folders |
  | `implementer` | No commit, push or destructive git. No edits to `protected` paths, `.env*`, `.git/` or `.claude/` |

- **HOOK-3.** The report checks (every step and AC covered, evidence as `path:line`) move too. They must run on both
  events, because which one works depends on how the session runs:
  - `PreToolUse` on `SubagentHandback`, when the agent delivers its report through that tool (seen in `auto` mode);
  - `SubagentStop`, when it doesn't (seen in `default` mode). After a hand-back this event must not block: the report
    has already been delivered.
- **HOOK-4.** A plugin can't use another plugin's files, so `research-tools`, `architecture-review` and
  `sdd-engineering` each carry a copy of the read-only guard in `scripts/shared/`. `validate.py` fails if the copies
  differ.
- **HOOK-5.** Code imported from `pr-self-review` (file matching, skill routing) is copied into `scripts/`. The check
  cache is left out of 1.0.0, and so is `verify.mjs`: agents run the configured commands directly.
- **HOOK-6.** Hooks never run commands from the project's settings. A hook starts without a permission prompt, so a
  command in a cloned repository could run unseen. The report check only looks in the transcript for the commands that the
  implementer ran.

## 5. How the flow works

This is the core of the `sdd-engineering` README.

| Step | Who | Result |
| :- | :- | :- |
| 1. What and why | `spec-creator`, with questions to the user | Spec with numbered acceptance criteria (ACs) |
| 2. Approval | **User** | `Status: approved` |
| 3. Open technical questions, if any | `researcher` | Answer with evidence |
| 4. How | `implementation-planner` | Plan where every step names its ACs |
| 5. Approval | **User** answers the plan's questions | Saved plan |
| 6. Build | `/sdd-engineering:run-plan <plan>` | See below |
| 7. Look back, optional | `/sdd-engineering:workflow-retro` | Numbers and proposed improvements |

`run-plan` checks the plan and passes it to the agents as a path. It keeps its state in `.sdd/`, which Git ignores. Then
it runs:

1. `implementer`, one run per batch of steps.
2. `architecture-reviewer` and `plan-verifier` in gap mode, in parallel.
3. `implementer` again to fix findings, then another review. Three rounds at most, then the user decides.
4. `plan-verifier` in final mode: a verdict with evidence for every AC and step.
5. A summary. The user decides on the commit and pull request.

**Change from dev-digest.** There, `run-plan` also calls `correctness-reviewer`, `doc-writer`, `test-writer`,
`pr-self-review` and `engineering-insights`. None of them is in this release, so those steps and the `--tests` and
`--no-docs` options are removed. The implementer still writes the tests that the plan names. **Nothing in the flow then
looks for general bugs**, so the summary must say so and recommend `/code-review` before the pull request.

**The README must contain:** what the plugin is for, installation, this flow with a diagram, a table of agents and
skills with inputs and outputs, the settings file, a short worked example, what the hooks block, and known limits. The
other three READMEs are short: contents, usage, limits.

## 6. Registration and releases

- **REL-1.** Add four entries to `.claude-plugin/marketplace.json` with `name`, `source` and `description`, and four rows
  to the root README.
- **REL-2.** `version` and `author` go in each `plugin.json`. All four start at `1.0.0`. The outline says "owner", but
  that field belongs to the marketplace: in `plugin.json` it is an unknown field and fails our strict check.
- **REL-3.** `sdd-engineering/.claude-plugin/plugin.json` declares:

  ```json
  "dependencies": [
    { "name": "engineering-paved-path", "version": "^1.0.0" },
    { "name": "research-tools", "version": "^1.0.0" },
    { "name": "architecture-review", "version": "^1.0.0" }
  ]
  ```

- **REL-4.** Each plugin has a `CHANGELOG.md` in the format the [plugin guidelines](../PLUGIN-GUIDELINES.md#changelog) require.
- **REL-5.** After the merge, tag each release with `claude plugin tag plugins/<name> --push`, for example
  `sdd-engineering--v1.0.0`. Claude Code uses these tags to resolve version ranges.
- **REL-6.** `validate.py` must also fail when a dependency isn't in the marketplace or its current version is outside
  the range.
- **REL-7.** A removed or renamed agent, skill or settings field is a major version.

## 7. Testing

**Evals.** dev-digest has none for these four agents, `run-plan` or `workflow-retro`, so there is nothing to move and they
must be written. The existing evals for the two architecture skills depend on DevDigest code and need rewriting.
Minimum for 1.0.0:

| Plugin | Cases |
| :- | :- |
| `sdd-engineering` | A vague request gets questions, not a guess. A draft spec is refused by the planner. A missing AC is found by the verifier. A retro reports numbers with sources |
| `architecture-review` | One planted violation is found. A clean change gets no findings |
| `research-tools` | An answer cites evidence. An unanswerable question ends in "Not found" |
| `engineering-paved-path` | One placement case per architecture skill |

A plugin with dependencies keeps its evals in `evals/<plugin>/` at the repository root, because an eval inside a plugin
can't load another plugin, and the plugin doesn't load without its dependencies. The others use their own `evals/`.

**Acceptance**

| Given | When | Then |
| :- | :- | :- |
| An empty Claude Code setup | I install `sdd-engineering` | All four plugins are installed and enabled |
| The plugins are installed | `researcher` tries to write a file through Bash | The hook blocks it |
| The same | I run the same command in my main session | It isn't blocked |
| The implementer is running | It tries to commit | The hook blocks it |
| A small sample project, not DevDigest | I run steps 1 to 6 | Every AC has a verdict with evidence |
| The plugin folders | I search for `devdigest`, `reviewer-core`, `INSIGHTS`, `.claude/skills/` | Only source credits are found |

The hook tests in dev-digest (`hooks.test.mjs`) move to `tests/` with the hooks they cover and run in CI.

## 8. Risks

| Risk | Response |
| :- | :- |
| `SubagentHandback` isn't covered in the docs we read, so it may change | HOOK-3 uses both events. The hook tests cover each one |
| `vercel-labs/next-skills` shows no license, and the origin of `react-best-practices`, `react-testing-library` and `security` isn't recorded. This repository is public | Settle this before publishing. A skill that can't be cleared is left out or rewritten |
| Generalizing the architecture skills makes them vague | Keep the rules and examples. Replace only names, paths and project history |
| Guards match command text and aren't a sandbox | Say so in the README |

## 9. Delivery order

1. **Proof (done on 2026-12-26):** a throwaway plugin tested `agent_type`, blocking, the report checks, and loading a
   skill from another plugin. All work.
2. `engineering-paved-path`, with the seven skills that aren't on hold.
3. `research-tools` and `architecture-review`.
4. `sdd-engineering`: settings file, hooks, agents, then the two skills.
5. `validate.py` checks, evals, READMEs, and a full run in a sample project.
6. Merge and tag.

Each of steps 2 to 4 is its own pull request. dev-digest keeps its own copies for now. Moving it to the plugins is a
separate task.

## 10. Open questions

1. May the skills with an unclear license or origin be published? This needs an answer from their authors. It blocks
   only those skills, not the rest of the work.

**Decided on 2026-12-26:** `correctness-reviewer` stays out of 1.0.0 and is considered for 1.1.0. The four extra skills
in section 3 are included.

## What was checked

On 2026-12-26 with Claude Code 2.1.332, using a temporary local marketplace:

- Installing a plugin also installed and enabled its dependency, without git tags.
- A dependency at `2.0.0` was still installed and shown as enabled for the range `^1.0.0`. The docs say the dependent
  plugin should be disabled in that case. This is why REL-6 checks ranges in CI.
- `owner` in `plugin.json` failed `claude plugin validate --strict`.
- Validation passes for a plugin agent with `hooks`, so it won't warn that they are ignored.

With two throwaway plugins loaded through `--plugin-dir`:

- A plugin's `hooks/hooks.json` saw the agent as `proof-sdd:worker` and blocked its Bash command. The same command in the
  main session ran.
- A hook in the plugin agent's own file didn't run.
- A rejected report was corrected and delivered again, through `SubagentStop` in `default` mode and through
  `SubagentHandback` in `auto` mode. Other permission modes weren't tried.
- An agent used a skill from another plugin, both through the `Skill` tool and preloaded with `skills:`.
- `${CLAUDE_PLUGIN_ROOT}` worked in the agent's text and the hook command, and `${CLAUDE_SKILL_DIR}` in the skill.

Not checked: installation from GitHub with tags.

## References

- [Plugin dependencies](https://code.claude.com/docs/en/plugins/dependencies)
- [Plugin manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference)
- [Subagents](https://code.claude.com/docs/en/sub-agents)
- [Hooks](https://code.claude.com/docs/en/hooks)
- [Plugin evals](https://code.claude.com/docs/en/plugin-evals)
