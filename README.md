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

## Documentation

| Document | Read it to |
| :- | :- |
| [Contributing](CONTRIBUTING.md) | Add or change a plugin and open a pull request |
| [Plugin guidelines](docs/PLUGIN-GUIDELINES.md) | See what a plugin must contain and the rules it follows |
| [Releases](docs/RELEASES.md) | Choose a version, release, update or go back to an earlier version |
| [Cost baseline](docs/COST-BASELINE.md) | See what a spec and a plan cost, and how to measure a change |
| [Security](docs/SECURITY.md) | See what is forbidden, report a problem or handle a dangerous release |
| [SDD plugins](docs/specs/sdd-plugins.md), [catalog site](docs/specs/catalog-site.md) | Read the specifications |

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

The site's own texts are in `site/texts/en.json`, not in components. Plugin names and descriptions come from the plugins.

`npm run build && npm run check && npm run preview` serves the finished site the way GitHub Pages does.
