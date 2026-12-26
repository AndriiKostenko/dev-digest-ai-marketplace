# Contributing

How to change a plugin or add a new one. What a plugin must look like is in the
[plugin guidelines](docs/PLUGIN-GUIDELINES.md).

You need Python 3, Node.js 22.22 or later, and the `claude` CLI.

## Add a plugin

1. Copy `plugins/example-plugin` to `plugins/<name>` and set the same `<name>` in its `plugin.json`.
   Start `CHANGELOG.md` again with your first version.
2. Add an entry to `.claude-plugin/marketplace.json` with `"source": "./plugins/<name>"`.
3. Add the plugin to the table in the [README](README.md#plugins).

## Change a plugin

1. Make the change in `plugins/<name>/`.
2. Raise `version` in its `plugin.json`. [Which number to raise](docs/RELEASES.md#versions).
3. Describe the change at the top of its `CHANGELOG.md`.

## Check your work

```bash
python3 scripts/validate.py --base origin/main   # manifests, changelogs, versions, dependencies
node --test tests/*.test.mjs                     # hook scripts
```

The version check compares commits, so commit first. Then try the plugin. Load its dependencies too:

```bash
claude --plugin-dir plugins/research-tools --plugin-dir plugins/engineering-paved-path \
  --plugin-dir plugins/architecture-review --plugin-dir plugins/sdd-engineering
```

If you changed instructions for Claude, run the plugin's evals. The command is in the plugin's README. CI doesn't run
evals, because they cost money, so put the results in the pull request.

If you changed `site/`, run its checks:

```bash
cd site && npm ci && npm run typecheck && npm test && npm run build && npm run check
```

## Pull request checklist

- [ ] `validate.py` and the tests pass.
- [ ] `version` is raised, and the changelog says what changed for the user.
- [ ] Every plugin whose skills or agents are used is in `dependencies`.
- [ ] There are no secrets, client information, absolute paths or details of one project. See [Security](docs/SECURITY.md).
- [ ] New hooks, scripts, MCP servers and agent `tools` are named in the description, with the reason for each.
- [ ] Changed instructions: eval results are in the description, with the number of runs and the model.
- [ ] Settings, commands or behavior changed: the plugin's README is updated.

A change reaches `main` only through a pull request with a passing `validate` check. After the merge, the owner
[tags the release](docs/RELEASES.md#release-a-plugin).
