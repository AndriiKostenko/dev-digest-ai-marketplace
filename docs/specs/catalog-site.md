# Spec: marketplace catalog site

| | |
| :- | :- |
| Status | Draft, waiting for review |
| Date | 2026-12-26 |
| Owner | Andrii Kostenko |
| Site URL | `https://andriikostenko.github.io/dev-digest-ai-marketplace/` |

## 1. Problem and goal

The only way to see what this marketplace offers is to browse the repository. Someone who needs "a skill for X" can't
tell whether it exists, what it would run on their machine, or how to install it.

The goal is a static site on GitHub Pages where a team member can find an artifact, decide whether to trust it, and
install it, without asking anyone.

**Success criteria**

- For the agreed set of test queries, the expected artifact is in the top 3 results at least 90% of the time
  ([section 10](#10-testing)).
- A new team member with Claude Code already installed and signed in gets a first plugin working within 30 seconds of
  opening the onboarding page.
- Nobody edits the site by hand to publish a plugin. A merge to `main` is enough.

## 2. Scope

| Release | Features |
| :- | :- |
| **MVP** | Search, artifact pages, "What runs on your machine", missing-artifact request, What's new with RSS, stats and catalog health, onboarding |
| **v1.1** | Bundle builder: pick several plugins, get the install commands and a `.claude/settings.json` fragment |
| **Later** | Collections by role (from about 10 plugins), semantic search in the browser |

**Out of scope:** ratings and reviews, install counts, search analytics, an AI chat, sign-in, and a Ukrainian
interface. All but the last need a backend or an external service.

### Terms

- **Plugin:** the unit that Claude Code installs.
- **Artifact:** a plugin, or a component inside one: a skill, agent, command, hook, MCP server or other component.
- **Catalog:** the generated `catalog.json` that describes every artifact.

A component can't be installed alone. Every install command on the site installs the whole plugin.

## 3. Architecture

```text
push to main ─► GitHub Action ─► generator ─► catalog.json ─► static site build ─► GitHub Pages
                                    ▲
     marketplace.json, plugins/**, CHANGELOG.md, site/search/*.json
```

| Decision | Choice | Reason |
| :- | :- | :- |
| Site framework | React with Vite and TypeScript | Team decision, 2026-12-26 |
| Routing and page generation | React Router in framework mode, with `ssr: false` and `prerender` | Runs on Vite and writes an HTML file per page at build time, so no server is needed |
| Search | MiniSearch, in the browser | Typo tolerance, prefix search, field weights and a custom tokenizer, with no server |
| Generator | TypeScript, in the same package | Shares types and text normalization with the search |
| Location | `site/` | Keeps the site out of installed plugins |

- **ARCH-1.** The build must write an HTML file for every page in the table below. The list of plugin and component
  pages comes from `catalog.json`. A single-page app without these files isn't enough: GitHub Pages would answer direct
  links with a 404 status, and pages would be empty without JavaScript.
- **ARCH-2.** The generator, not React Router, writes `catalog.json`, the search index and `rss.xml` as static files.
- **ARCH-3.** The site is served from a subpath, so every internal link and asset must use the base path
  `/dev-digest-ai-marketplace/`. Set it for both React Router (`basename`) and Vite (`base`).
- **ARCH-4.** An unknown address shows a `404.html` page with a link to the search.

### Pages

| Path | Content |
| :- | :- |
| `/` | Search, counters, latest three releases |
| `/plugins/<plugin>/` | Plugin page |
| `/plugins/<plugin>/<type>/<name>/` | Component page |
| `/whats-new/` | Release feed |
| `/health/` | Catalog health |
| `/start/` | Onboarding |
| `/rss.xml`, `/catalog.json` | Machine-readable data |

## 4. Catalog data

### 4.1 Sources

The generator reads `.claude-plugin/marketplace.json`, then each plugin it lists.

| Type | Default location | Effect of the `plugin.json` field |
| :- | :- | :- |
| Skill | `skills/<name>/SKILL.md` | `skills` adds paths |
| Command | `commands/*.md` | `commands` replaces the default |
| Agent | `agents/*.md` | `agents` replaces the default |
| Hook | `hooks/hooks.json` | `hooks` merges |
| MCP server | `.mcp.json` | `mcpServers` merges |
| LSP server | `.lsp.json` | `lspServers` merges |
| Monitor | `monitors/monitors.json` | `experimental.monitors` replaces the default |
| Executable | `bin/` | None |

- **CAT-1.** The generator must support both the default locations and the `plugin.json` fields, including inline
  definitions.
- **CAT-2.** Component fields set on the marketplace entry must be included too.
- **CAT-3.** Output styles, themes and workflows appear in the plugin's file structure, but aren't separate search
  results in the MVP.
- **CAT-4.** A plugin whose `source` is not a relative path is shown using only its marketplace entry. Its page says
  "Contents are in another repository and were not scanned". It has no health results or release feed.
- **CAT-5.** Invalid data must fail the build with the file and the reason. The previously published site stays live.
- **CAT-6.** The generator must never execute plugin code.
- **CAT-7.** The same commit must always produce the same `catalog.json`. Anything that depends on today's date is
  calculated in the browser.

- **CAT-8.** Hooks have no name of their own, so a hook is named after its event and position, such as
  `pre-tool-use-1`. Its description is the event, matcher and action.

### 4.2 Shape

```ts
interface Catalog {
  schemaVersion: 1;
  commit: string;
  marketplace: { name: string; repo: string };
  plugins: Plugin[];
  renames: Record<string, string | null>; // Former name to current name, or null if removed
}

interface Plugin {
  name: string;
  displayName?: string;
  description: string;
  version?: string;
  author?: string;
  claudeCode?: string; // Supported versions, from engines in plugin.json
  dependencies: { name: string; version?: string; marketplace?: string }[];
  keywords: string[];
  aliases: string[];
  sourceKind: "local" | "external";
  sourceUrl?: string; // Unknown for some external sources
  folder?: string; // Local plugins only
  files: string[];
  readme?: string;
  components: Component[];
  releases: Release[]; // Newest first
  footprint?: Footprint; // Local plugins only
  health?: Record<"descriptions" | "readme" | "changelog", { ok: boolean; reasons: string[] }>;
}

interface Component {
  id: string; // "<plugin>/<type>/<name>", also the page path
  type: "skill" | "agent" | "command" | "hook" | "mcp" | "lsp" | "monitor" | "bin";
  name: string;
  description: string;
  aliases: string[];
  body?: string;
  docs?: { path: string; text: string }[]; // Other Markdown files in a skill's folder
  file: string; // Relative to the plugin
  sourceUrl: string; // Pinned to the commit
}

interface Release {
  version: string;
  date: string; // YYYY-MM-DD
  notes: string; // Markdown
}

interface Footprint {
  hooks: { event: string; matcher?: string; action: string; file: string }[];
  servers: { kind: "mcp" | "lsp"; name: string; target: string; envNames: string[]; file: string }[];
  monitors: { name: string; command: string; file: string }[];
  scripts: string[];
  loadTimeCommands: { artifact: string; command: string; file: string }[];
  tools: { artifact: string; allowed: string[] | null; denied: string[]; file: string }[]; // null: not restricted
}
```

The search index is a separate file, loaded after the page is shown.

## 5. Features

### 5.1 Search

**Story:** as a team member, I describe what I need in my own words and see every matching artifact.

**What is indexed**

| Field | Weight |
| :- | :- |
| Name | 10 |
| Keywords and aliases | 6 |
| Description | 4 |
| Parent plugin | 1 |
| Body: `SKILL.md`, other Markdown in the skill's folder, agent and command text, plugin README | 1 |

The weights are starting values, to be tuned against the test queries. Scripts are listed by file name, but their code
isn't indexed.

**How a query is processed**

1. Convert to lowercase, drop apostrophes (`'`, `’`, `ʼ`), and split into words.
2. Remove filler words in English and Ukrainian ("I need", "for", "мені треба", "для").
3. If a word names a type ("skill", "скіл", "agent", "агент"), turn the first such word into a type filter.
4. Add synonyms.
5. Match any remaining word, allowing prefixes. Typos are allowed only for a word that matches nothing otherwise.
   Artifacts that match more of the words rank higher.

**Requirements**

- **SRCH-1.** Results update as the user types, with no submit button.
- **SRCH-2.** A type filter taken from the query is shown as a chip that the user can remove. If it leaves no results,
  search again without it and say so. This covers queries such as "skill for creating agents".
- **SRCH-3.** A query with only a type word ("скіли") lists every artifact of that type.
- **SRCH-4.** An empty query lists all plugins alphabetically.
- **SRCH-5.** A card shows the type, name, description, parent plugin, a text fragment with the match highlighted, and
  a button that copies the install command.
- **SRCH-6.** The query and filters are kept in the URL (`/#q=review&type=skill`), so a link reproduces the results. They
  come after `#`, because browsers send anything after `?` to the server, which would break SRCH-7.
- **SRCH-7.** Search text never leaves the browser, unless the user opens a missing-artifact request.

**Ukrainian queries.** Artifacts are written in English, so a Ukrainian query matches nothing without help. Two files
provide it:

- `site/search/synonyms.json`: general terms. Ukrainian keys are word beginnings, so one key covers the word's
  other forms. English keys are whole words, so that `pr` doesn't match `project`.
  `{ "рев'ю": ["review"], "тест": ["test"] }`
- `site/search/aliases.json`: extra words for one artifact.
  `{ "example-plugin/skill/hello": ["перевірка", "привітання"] }`

Andrii Kostenko maintains both files.

They are outside `plugins/` so that improving search doesn't require a new plugin version. An alias for an artifact
that doesn't exist fails the build.

### 5.2 Artifact pages

**Story:** before installing, I see exactly what I'm getting.

- **ART-1.** A plugin page shows the description, version, author, supported Claude Code versions,
  dependencies, install commands, components, file structure,
  README, releases and the "What runs on your machine" block.
- **ART-2.** A component page shows its full text, its parent plugin and that plugin's install command.
- **ART-3.** Every file links to GitHub at the commit the site was built from.
- **ART-4.** Plugins listed in `renames` in `marketplace.json` keep a page at the old address. It points to the new
  name or says the plugin was removed.

### 5.3 What runs on your machine

**Story:** I decide whether to trust a plugin before it gets my permissions.

| Shown | Detail |
| :- | :- |
| Hooks | Event, matcher, and the command or other action, including hooks declared in a skill |
| MCP and LSP servers | Name, and the command or URL |
| Monitors | Name and command |
| Executables and scripts | Files in `bin/` and other script files |
| Load-time commands | Shell commands that a skill runs before Claude reads it (`` !`command` `` and ` ```! ` blocks) |
| Tools | `allowed-tools` of skills and commands, `tools` of agents |

- **TRUST-1.** The block is on every plugin page, above the README.
- **TRUST-2.** Each item links to its source file.
- **TRUST-3.** Show only the names of environment variables and headers, never their values.
- **TRUST-4.** If nothing is found, say "No hooks, servers or scripts found". Never call a plugin "safe" or
  "verified": this is an automatic listing, not a security review, and the block says so.
- **TRUST-5.** An agent that doesn't declare `tools` is shown as "Not restricted", not as having none.

### 5.4 Missing-artifact request

**Story:** I didn't find what I need, so I tell the maintainers.

- **REQ-1.** When there are no results, show "Request this artifact". A smaller link stays below any results.
- **REQ-2.** The link opens a GitHub issue form with the user's query filled in. The user reviews and submits it on
  GitHub.
- **REQ-3.** Text next to the button says that the issue is public and must not contain client information.
- **REQ-4.** The form is `.github/ISSUE_TEMPLATE/missing-artifact.yml`. The form sets the existing `enhancement`
  label, because labels in a link need repository permissions.

### 5.5 What's new

**Story:** I see what was added or changed since I last looked.

Each local plugin gets a `CHANGELOG.md`. Claude Code has no standard field for this, so it is a rule of this
repository:

```markdown
# Changelog

## [0.2.0] - 2027-01-15

- Added the `review` skill.

## [0.1.0] - 2026-12-26

- First release.
```

- **NEW-1.** The feed lists releases of all local plugins, newest first, with the plugin, version, date and notes. It
  can be filtered by plugin.
- **NEW-2.** A plugin's first release is labeled "New" and later ones "Updated". Cards show the same label for 30 days
  after the release.
- **NEW-3.** Each release has a button that copies the update command:
  `claude plugin update <plugin>@dev-digest-ai-marketplace`.
- **NEW-4.** The page explains that auto-update is off by default and how to turn it on: `/plugin` →
  **Marketplaces**.
- **NEW-5.** `/rss.xml` contains the latest 50 releases.

**Changes to `scripts/validate.py`.** For local plugins, it must fail when:

- `version` or `CHANGELOG.md` is missing;
- the version in `plugin.json` isn't the newest changelog entry;
- an entry has no notes or no valid date, or a version is repeated.

`example-plugin` needs a changelog. Adding it changes the plugin, so its version must also be raised, to `0.1.1`.

### 5.6 Stats and catalog health

**Story:** as a visitor I see how much is here; as a maintainer I see what needs fixing.

- **STAT-1.** The home page shows the number of plugins, skills and agents. Each number opens the search with that
  filter.
- **STAT-2.** All numbers are calculated from the catalog. None are entered by hand.
- **STAT-3.** `/health/` shows, for each check, how many local plugins pass out of the total ("8 of 10").
- **STAT-4.** Selecting a check lists the plugins that fail it, with the reason.
- **STAT-5.** There is no combined score, because it wouldn't say what to fix.

| Check | Passes when |
| :- | :- |
| Descriptions | The plugin and all its skills and agents have a description of at least 40 characters |
| README | `README.md` exists and has text besides the heading |
| Changelog | The current version has an entry |
| Recently updated | The newest release is at most 180 days old |

"Recently updated" is calculated in the browser. Otherwise the number would be wrong whenever nobody had pushed for a
while. It is a reminder to look, not a defect: a stable plugin may not need changes.

### 5.7 Onboarding

**Story:** I just joined the team and want a working plugin in 30 seconds.

- **START-1.** `/start/` has two tabs, **Terminal** (default) and **In a Claude Code session**, with a copy button for
  each command.

  Terminal:

  ```bash
  claude plugin marketplace add AndriiKostenko/dev-digest-ai-marketplace
  claude plugin install example-plugin@dev-digest-ai-marketplace
  ```

  In a session:

  ```text
  /plugin marketplace add AndriiKostenko/dev-digest-ai-marketplace
  /plugin install example-plugin@dev-digest-ai-marketplace
  /reload-plugins
  ```

- **START-2.** The last step checks the result: `/example-plugin:hello`.
- **START-3.** A step before the commands links to the Claude Code install guide for people who don't have it.
- **START-4.** The page covers updates, auto-update and common problems: an old Claude Code version, no access to
  GitHub, and a plugin that doesn't appear until the reload.
- **START-5.** Copying shows a confirmation. If the browser blocks the clipboard, the command is selected instead.

**Install command on cards and plugin pages.** Use the single command that also adds the marketplace, so it works for
someone who skipped onboarding:

```bash
claude plugin install example-plugin --marketplace AndriiKostenko/dev-digest-ai-marketplace
```

It needs Claude Code 2.1.292 or later, and the page says so. The two-step version works as a fallback.

**Checked on 2026-12-26** with Claude Code 2.1.332 and empty settings: both terminal variants installed the plugin, and
the two-step one took about 5 seconds. The single command also works when the marketplace is already added. The session
variant was not tested.

## 6. Build and deployment

- **DEP-1.** A new workflow, `.github/workflows/pages.yml`, builds on every pull request and deploys only from `main`.
- **DEP-2.** Only the deploy job gets `pages: write` and `id-token: write`. It uses the `github-pages` environment.
- **DEP-3.** Actions are pinned by commit SHA, as in `validate.yml`. Dependencies are installed from the lockfile.
- **DEP-4.** `validate.yml` stays separate and keeps checking the plugins.
- **DEP-5.** A pull request shows `Site tests` and `Site build` as checks of their own, apart from the plugins' `validate`.
  `Site publish` runs on `main`, only after both pass.

**One-time manual step, done on 2026-12-26:** in the repository settings, set **Pages → Source** to
**GitHub Actions**.

**GitHub Pages limits:** 1 GB per site and a soft limit of 100 GB of traffic a month. This site should stay far below
both.

## 7. Security and privacy

- **SEC-1.** Text from plugins is untrusted. Raw HTML in Markdown is shown as text, and links allow only `https:`, `http:`,
  `mailto:` and relative addresses.
- **SEC-2.** A Content Security Policy blocks third-party scripts. GitHub Pages can't send custom headers, so the
  policy is a `<meta>` tag. Inline scripts that React Router adds to the pages are allowed by hash, calculated after
  the build, and not with `unsafe-inline`.
- **SEC-3.** No analytics, cookies or external fonts. Inter and Roboto are served from the site itself.
- **SEC-4.** The repository and the site are both public. Plugins must not contain client names, client code or
  secrets.

## 8. Quality requirements

| Area | Target |
| :- | :- |
| Search speed | Results within 100 ms of a keystroke with 200 artifacts, on a mid-range laptop |
| Search index | At most 500 KB compressed with 200 artifacts |
| Accessibility | WCAG 2.2 AA, full keyboard use, result count announced to screen readers |
| Screens | From 360 px wide, dark theme only |
| Browsers | Current and previous major versions of Chrome, Edge, Firefox and Safari |
| Without JavaScript | Artifact pages, releases and onboarding text can be read. Search needs JavaScript |

## 9. Risks

| Risk | Response |
| :- | :- |
| Ukrainian queries miss because a synonym isn't listed | Test queries in both languages. Requests from users show which words are missing |
| There is one plugin today, so the site looks empty and search can't be judged | Test with a sample marketplace. Announce the site once there are several real plugins |
| Users read "What runs on your machine" as a security approval | The wording in TRUST-4 |
| The plugin format changes and the generator misses a component | An unknown field in `plugin.json` gives a build warning |
| Page generation, the subpath and the script hashes don't work well together on GitHub Pages. The React Router docs don't cover this combination | Prove it first, with a small deployed page, before building features (step 2 in section 11) |
| Adding the marketplace fails for someone without GitHub SSH keys: the test cloned over SSH | Test on a machine without keys before launch, and add the result to the common problems |

## 10. Testing

- **Sample marketplace:** `site/tests/fixtures/`, with about 10 plugins that cover every component type, inline
  definitions, an external source, a rename, unsafe HTML and invalid data.
- **Test queries:** at least 30, half of them in Ukrainian, each with the expected artifact. CI fails below 90% in the
  top 3.
- **Generator:** unit tests for each requirement in section 4 and for the "What runs on your machine" data.
- **Browser tests:** search, shared links, copy buttons, the no-results flow and keyboard use.
- **Onboarding:** one timed run by a person who hasn't used the marketplace.

**Acceptance examples**

| Given | When | Then |
| :- | :- | :- |
| The sample marketplace has a code review skill | I type "Мені треба скіл для код-рев'ю" | The skill is in the top 3, with a "Skill" chip |
| The same | I type "reveiw" | The skill is still found |
| Nothing matches | I select "Request this artifact" | A GitHub form opens with my query filled in |
| A plugin has a hook | I open its page | I see the event, the command and a link to the file |
| A pull request raises a version without a changelog entry | CI runs | `validate.py` fails and names the plugin |
| A plugin is merged to `main` | The workflow finishes | The counters, search and feed include it |

## 11. Delivery order

1. Changelog rule: `validate.py`, `CHANGELOG.md` for `example-plugin`, README update.
2. Site skeleton: one generated page deployed to GitHub Pages, with the subpath, 404 page and security policy working.
3. Generator, sample marketplace and tests.
4. Artifact pages and "What runs on your machine".
5. Search, synonyms and test queries.
6. Onboarding, What's new with RSS, stats and health, missing-artifact request.
7. Accessibility check, timed onboarding run, launch.

If the MVP must ship sooner, move `/health/` to v1.1 and keep the counters.

## 12. Design

**Status:** approved by Andrii Kostenko on 2026-12-26, including the dark-only theme.

**Mockups:** [Marketplace catalog site](https://claude.ai/artifact/BpPugZJXEsZHDwFDRkfUWc). They are private to the
owner until shared. They show search on desktop and phone, the plugin and skill pages, What's new, catalog health and
onboarding. The plugins in them are sample data.

The look:

| Element | Rule |
| :- | :- |
| Background | `#0A0A0C`, panels `#131317`, cards white at 6% with a 1 px border at 10% |
| Text | `#F5F5F7`, supporting text white at 72%, small labels `#9A9AA3` |
| Accent | Orange `#FF8200` for the main button, links, the current selection on the health page and step numbers |
| Type colors | One color and icon per artifact type, always next to the type's name |
| Fonts | Roboto Bold for page titles, Inter for everything else, the system monospace font for commands |
| Shapes | Cards 14 px, buttons and filters fully rounded, touch targets at least 44 px |
| Theme | Dark only |

- **DES-1.** Where a mockup and this spec disagree, the spec wins.

## 13. Open questions

1. Who answers the missing-artifact requests?

## References

- [Plugin manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference)
- [Marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference)
- [Install and manage plugins](https://code.claude.com/docs/en/discover-plugins)
- [React Router: pre-rendering](https://reactrouter.com/how-to/pre-rendering)
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
