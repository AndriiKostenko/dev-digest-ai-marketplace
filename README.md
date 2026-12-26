# dev-digest-ai-marketplace

A [Claude Code plugin marketplace](https://code.claude.com/docs/en/plugins/create-marketplace) with plugins for
spec-driven development, architecture review, research and TypeScript engineering. They work in any project.

## Install

In a Claude Code session:

```text
/plugin marketplace add AndriiKostenko/dev-digest-ai-marketplace
/plugin install sdd-engineering@dev-digest-ai-marketplace
```

Auto-update is off by default. Turn it on in `/plugin` → **Marketplaces**.

## Plugins

| Plugin | Description |
| :- | :- |
| [example-plugin](plugins/example-plugin) | Starter plugin with one skill |
| [engineering-paved-path](plugins/engineering-paved-path) | Shared engineering skills for TypeScript projects |
| [research-tools](plugins/research-tools) | Agent that answers a question with evidence from code and docs |
| [architecture-review](plugins/architecture-review) | Agent that checks changed code against architecture rules |
| [sdd-engineering](plugins/sdd-engineering) | Spec-driven development, from a request to verified code. Installs the three plugins above |

## Add a plugin

1. Copy `plugins/example-plugin` to `plugins/<name>` and set the same `<name>` in its `plugin.json`.
   Start `CHANGELOG.md` again with your first version.
2. Add an entry to `.claude-plugin/marketplace.json` with `"source": "./plugins/<name>"`.
3. Add the plugin to the table above.
4. Run the checks (needs Python 3 and the `claude` CLI):

   ```bash
   python3 scripts/validate.py
   ```

5. Try it locally with `claude --plugin-dir plugins/<name>`.

## Rules

- **Version:** set `version` only in `plugin.json`, and raise it with every change to the plugin. Otherwise users keep the old copy.
- **Changelog:** describe every version in the plugin's `CHANGELOG.md`, newest first. The first entry must match `version`:

  ```markdown
  ## [0.2.0] - 2027-01-15

  - Added the `review` skill.
  ```

- **Self-contained:** only the plugin's own directory is installed, so don't reference `../` files. In hooks and MCP configs, use `${CLAUDE_PLUGIN_ROOT}` paths.
- **Dependencies:** if a plugin uses another plugin's skill or agent, call it by its full name, such as `research-tools:researcher`, and list the plugin in `dependencies`.
- **No project details:** plugins are public and work in any project. Don't mention a specific project, its folders or paths on your computer. Read them from the user's settings instead.
- **Names are permanent:** to rename or remove a plugin, add it to `renames` in `marketplace.json`.
- **Instructions go in skills:** a `CLAUDE.md` in a plugin isn't loaded.
- **Review hooks, MCP servers and skills as code:** hooks and MCP servers run with the user's permissions, outside the sandbox.

## Catalog site

`site/` holds the [catalog site](https://andriikostenko.github.io/dev-digest-ai-marketplace/), described in its
[specification](docs/specs/catalog-site.md). A merge to `main` publishes it. To work on it (needs Node.js 22.22 or later):

```bash
cd site
npm ci
npm run dev
```

`npm test` checks the catalog generator against the sample marketplace in `site/tests/fixtures`.
Set `MARKETPLACE_ROOT=tests/fixtures/marketplace` for the build and check to see the site with that marketplace.
To improve search, edit `site/search/synonyms.json` (general words) or `site/search/aliases.json` (words for one
plugin or component), and add the query to `site/tests/queries.json`. `npm test` shows which queries miss.

`npm run build && npm run check && npm run preview` serves the finished site the way GitHub Pages does.
