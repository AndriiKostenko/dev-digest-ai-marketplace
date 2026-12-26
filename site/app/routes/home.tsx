import { useMemo, useRef } from "react";
import { Link } from "react-router";
import { loadCatalog } from "../../catalog/load.ts";
import { listReleases } from "../../catalog/releases.ts";
import { loadSearchData } from "../../catalog/search-data.ts";
import { type ArtifactType, plainText } from "../../search/documents.ts";
import type { Filter } from "../../search/engine.ts";
import { formatDate, TYPES } from "../artifacts.ts";
import { Filters } from "../components/filters.tsx";
import { RequestLink } from "../components/request-link.tsx";
import { ResultCard } from "../components/result-card.tsx";
import { useHashState } from "../use-hash-state.ts";
import { useSearch } from "../use-search.ts";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: "dev-digest marketplace" },
  { name: "description", content: "Claude Code plugins for dev-digest" },
];

const TYPE_ORDER = Object.keys(TYPES) as ArtifactType[];
const STATS = ["plugin", "skill", "agent"] as const;
const LATEST_RELEASES = 3;

export async function loader() {
  const { catalog } = await loadCatalog();
  const { documents } = await loadSearchData();
  const count = (type: ArtifactType) => documents.filter((document) => document.type === type).length;
  return {
    // The rest is in search.json. Plugins are here so that the page shows them before that file loads.
    plugins: documents
      .filter(({ type }) => type === "plugin")
      .map(({ keywords, body, ...artifact }) => artifact)
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
    types: TYPE_ORDER.filter(count),
    stats: STATS.map((type) => ({ type, count: count(type) })),
    latest: listReleases(catalog)
      .slice(0, LATEST_RELEASES)
      .map(({ plugin, version, date }) => {
        const release = catalog.plugins.find(({ name }) => name === plugin)?.releases.find((item) => item.version === version);
        return { plugin, version, date, notes: plainText(release?.notes ?? "") };
      }),
  };
}

const plural = (type: ArtifactType) => `${TYPES[type].label}s`;
/** "Skill" as "skill", but "MCP server" stays as it is. */
const inSentence = (label: string) => label.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase());

export default function Home({ loaderData }: Route.ComponentProps) {
  const { plugins, types, stats, latest } = loaderData;
  const [params, setParams] = useHashState();
  const inputRef = useRef<HTMLInputElement>(null);
  const { search, failed } = useSearch();

  const query = params.get("q") ?? "";
  const type = params.get("type");
  const chosen = type === "all" || types.some((item) => item === type) ? (type as Filter) : undefined;
  const outcome = useMemo(() => search?.(query, chosen), [search, query, chosen]);
  const isWaiting = !outcome && Boolean(query || chosen);

  const choose = (filter: Filter) => setParams({ q: query, type: filter });
  const count = outcome?.results.length ?? plugins.length;
  const noun = !outcome || outcome.filter !== "all" ? inSentence(TYPES[outcome ? (outcome.filter as ArtifactType) : "plugin"].label) : "result";

  let summary = `${count} ${noun}${count === 1 ? "" : "s"}`;
  if (outcome?.ignoredType) summary = `No ${inSentence(plural(outcome.ignoredType))} match, so all types are shown: ${summary}`;
  if (isWaiting) summary = "Loading search…";
  if (failed) summary = "Search didn't load. Reload the page to try again.";

  return (
    <>
      <div className="hero">
        <h1>Find a skill, agent or plugin</h1>
        <div className="stats">
          {stats.map(({ type, count }) => (
            <button key={type} type="button" onClick={() => setParams({ type })}>
              <strong>{count}</strong> {inSentence(count === 1 ? TYPES[type].label : plural(type))}
            </button>
          ))}
        </div>
      </div>
      <search className="search">
        <label htmlFor="query">Describe what you need, in English or Ukrainian</label>
        <div className="search-field">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M16.5 16.5L21 21" />
          </svg>
          <input
            ref={inputRef}
            id="query"
            type="search"
            value={query}
            // A new query decides the filter again.
            onChange={(event) => setParams({ q: event.target.value })}
            placeholder="For example: a skill for code review"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              className="clear"
              aria-label="Clear search"
              onClick={() => {
                setParams({});
                inputRef.current?.focus();
              }}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </button>
          )}
        </div>
        <noscript>
          <p className="note">Search needs JavaScript. All plugins are listed below.</p>
        </noscript>
        {outcome && (
          <Filters
            label="Type"
            options={[
              { value: "all" as Filter, text: `All ${outcome.total}` },
              ...types.map((value) => ({ value, text: `${plural(value)} ${outcome.counts[value] ?? 0}` })),
            ]}
            selected={outcome.filter}
            onSelect={choose}
          />
        )}
      </search>

      <section aria-label="Results">
        <div className="summary">
          <span role="status">{summary}</span>
          {outcome && outcome.filter !== "all" && outcome.total > count && (outcome.fromQuery || count === 0) && (
            <button type="button" className="link" onClick={() => choose("all")}>
              Search all types
            </button>
          )}
        </div>
        {!isWaiting && (
          <ul className="cards">
            {outcome
              ? outcome.results.map(({ document, terms }) => <ResultCard key={document.id} artifact={document} terms={terms} />)
              : plugins.map((plugin) => <ResultCard key={plugin.id} artifact={plugin} />)}
          </ul>
        )}
        {!isWaiting && <RequestLink query={query} isMain={count === 0} />}
      </section>

      {latest.length > 0 && (
        <section className="latest">
          <div className="toolbar">
            <h2>Latest releases</h2>
            <Link to="/whats-new/">See all releases</Link>
          </div>
          <ul className="rows">
            {latest.map(({ plugin, version, date, notes }) => (
              <li key={`${plugin}@${version}`}>
                <Link to={`/plugins/${plugin}/`}>
                  {plugin} {version}
                </Link>
                <span>{notes}</span>
                <time dateTime={date}>{formatDate(date)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
