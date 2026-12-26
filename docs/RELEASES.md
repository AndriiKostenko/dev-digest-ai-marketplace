# Releases

Each plugin has its own version. A merge to `main` publishes the change and the catalog site. The tag lets other plugins
find that version.

## Versions

| Raise | When | Example |
| :- | :- | :- |
| Major, `2.0.0` | Something users rely on is removed, renamed or works differently | An agent, skill or settings field is renamed |
| Minor, `1.1.0` | Something is added, and existing use still works | A new skill, a new check in an agent |
| Patch, `1.0.1` | A fix or documentation | A corrected README |

`^1.0.0` accepts every later 1.x version, so a breaking change in a minor version also breaks the plugins that depend on it.

## Release a plugin

Release dependencies first, then the plugins that use them.

1. Merge the pull request with the new `version` and changelog entry.
2. Wait until the `Validate` and `Catalog site` workflows pass on `main`.
3. Tag that commit:

   ```bash
   git switch --detach origin/main
   claude plugin tag plugins/<name> --dry-run
   claude plugin tag plugins/<name> --push
   ```

This creates a tag such as `sdd-engineering--v1.0.0`. Never move a tag. To correct a release, publish a new version.

## Update

Updating takes two steps, because the list of plugins and the installed plugin are separate copies:

```bash
claude plugin marketplace update dev-digest-ai-marketplace
claude plugin update sdd-engineering@dev-digest-ai-marketplace --scope project
```

Then start a new session or run `/reload-plugins`. Use the scope you installed with. Auto-update is off by default. To turn
it on, open `/plugin` → **Marketplaces**.

## Channels

| Channel | Add the marketplace as | You get |
| :- | :- | :- |
| Latest | `AndriiKostenko/dev-digest-ai-marketplace` | The current `main` |
| Stable | `AndriiKostenko/dev-digest-ai-marketplace#stable` | The last release that passed the smoke eval, now `sdd-engineering` 1.0.0 |
| Pinned | `AndriiKostenko/dev-digest-ai-marketplace#<tag>` | Plugins as they were at that tag |

All have the same marketplace name, so a project uses one at a time.

`stable` is a branch that always points at a release tag's commit. Nobody commits to it. After a release passes the smoke
eval `sdd-draft-spec` on its installed files, move the branch forward:

```bash
git push origin 'sdd-engineering--v<version>^{commit}:refs/heads/stable'
```

## Check the active version

`claude plugin list --json` shows what is installed: `version`, `enabled` and, if a plugin didn't load, `errors`. The first
event of a session's trace shows what is really loaded. Run this in the project:

```bash
claude -p "Reply OK" --model claude-haiku-5-5 --output-format stream-json --verbose \
  | python3 -c "import json,sys; [print(p['name'], p.get('version')) for p in json.loads(next(l for l in sys.stdin if '\"init\"' in l))['plugins']]"
```

## Go back to an earlier version

Claude Code has no rollback command. Remove the marketplace, add it again at the stable channel, and install the plugin. For
one exact version, use its tag instead of `stable`, such as `#sdd-engineering--v1.0.0`:

```bash
claude plugin marketplace remove dev-digest-ai-marketplace
claude plugin marketplace add 'AndriiKostenko/dev-digest-ai-marketplace#stable' --scope project
claude plugin install sdd-engineering@dev-digest-ai-marketplace --scope project
claude plugin list --json
```

Start a new session or run `/reload-plugins`, then run a short check, such as asking for a spec for a small feature.

Before you start:

- **Removing the marketplace uninstalls all its plugins** and deletes their saved options and data. Install the others
  again. The plugins here keep no data there: settings are in `.claude/sdd-engineering.json`, and specs, plans and `.sdd/`
  are in your project. They stay.
- **Dependencies don't go back.** Claude Code takes the highest tag that fits the range. In our test, the marketplace at
  `sdd-engineering--v1.0.0` installed `sdd-engineering` 1.0.0 with the other three at 1.0.1. If the problem is in a
  dependency, it needs a [fixed release](SECURITY.md#after-a-dangerous-release).
- **Files that the plugin changed stay changed.** Undo them with git.

To return to the latest version, run the same commands without `#stable`.

**Stable channel, checked on 2026-12-26** with Claude Code 2.1.332, from GitHub, in an empty project and a separate Claude
Code profile:

| Step | `sdd-engineering` | Dependencies | Errors |
| :- | :- | :- | :- |
| Install from the tag `sdd-engineering--v1.0.0` | 1.0.0 | 1.0.1 | None |
| Update from `main` | 1.1.0 | 1.0.1 | None |
| Return through `#stable` | 1.0.0 | 1.0.1 | None |

The eval `sdd-draft-spec` passed 2 of 2 on these 1.0.0 files, with Haiku. Both traces name `sdd-engineering` 1.0.0 as the
loaded version.

**Checked on 2026-12-26** with Claude Code 2.1.332, in an empty project:

- The commands above, from GitHub.
- The update from 1.0.2 to 1.1.0 and the way back to 1.0.0, from a local copy of the marketplace before 1.1.0 was released.
  The eval `sdd-draft-spec` passed twice on the 1.0.0 files that this installed.
