# Plugin guidelines

## What belongs in one plugin

Put things in one plugin when they change together and are used together. Move a skill or agent to its own plugin when it
is useful alone or when two plugins need it. That is why `researcher` isn't part of `sdd-engineering`.

Leave out what belongs to one project: its `CLAUDE.md`, specs, module names and paths. A plugin reads them from the
user's repository or from a settings file. Add a skill only if an agent or a user needs it now, because Claude reads the
description of every installed skill.

## Structure

```text
plugins/<name>/
├── .claude-plugin/plugin.json   # required
├── README.md                    # required
├── CHANGELOG.md                 # required
├── COMPATIBILITY.md             # if it needs a certain Claude Code version or other software
├── skills/<skill>/SKILL.md      # details go in references/, scripts in scripts/
├── agents/<agent>.md
├── hooks/hooks.json
├── scripts/                     # used by hooks
└── evals/
```

Evals of a plugin with dependencies go in `evals/<name>/` at the repository root. An eval inside a plugin can't load
other plugins.

## plugin.json

| Field | Rule |
| :- | :- |
| `name` | Same as the folder and the marketplace entry. Permanent: to rename or remove a plugin, add it to `renames` in `marketplace.json` |
| `version` | Required, `x.y.z`. Set it only here, not in `marketplace.json` |
| `description` | Required, 40 characters or more. The catalog and its search use it |
| `author`, `keywords` | Shown in the catalog. Keywords also help the search |
| `dependencies` | Plugins it uses, with ranges such as `^1.0.0` |
| `engines` | Lowest Claude Code version, such as `{ "claude-code": ">=2.1.110" }`, if the plugin needs one |

## Dependencies

- Call another plugin's skill or agent by its full name, such as `research-tools:researcher`, and list the plugin in
  `dependencies`.
- Write the range as `^x.y.z`. The dependency must be in this marketplace and match the range.
- Only the plugin's own folder is installed, so it can't use `../` or another plugin's files. If two plugins need the
  same script, keep identical copies in `scripts/shared/`.
- Put shared advice in one skill and refer to it. Don't repeat it in each agent.

## Paths

- In hooks and MCP settings, use `${CLAUDE_PLUGIN_ROOT}`.
- In a skill that runs its own script, use `${CLAUDE_SKILL_DIR}`.

## Agents, skills and hooks

- Give an agent only the `tools` it needs. If it must not write, leave out `Write` and `Edit` and limit Bash with a hook.
- Put hooks in `hooks/hooks.json`. Claude Code ignores hooks declared in a plugin's agent files.
- A plugin hook runs for the whole session. If it is meant for one agent, check `agent_type` and exit for all others.
- Don't put instructions in a `CLAUDE.md`. In a plugin, it isn't loaded.
- Set `disable-model-invocation: true` on a skill that only the user should start.
- Say what happens when something is missing. For example, a check without a command is "not configured", never "passed".

## Changelog

Newest version first. The first entry must match `version`:

```markdown
## [0.2.0] - 2027-01-15

- Added the `review` skill.
```

## README

Say what the plugin is for, how to install and use it, what it writes and where, its settings, what its hooks block, and
its limits.

## What is checked automatically

`scripts/validate.py` checks the manifests, names, versions, changelogs, dependencies, references to other plugins, shared
copies and traces of a specific project. A reviewer has to check the rest.
