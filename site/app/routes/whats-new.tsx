import { Link } from "react-router";
import { loadCatalog } from "../../catalog/load.ts";
import { listReleases } from "../../catalog/releases.ts";
import { BASE } from "../../site.config.ts";
import { releaseLabel } from "../age.ts";
import { formatDate, pageTitle } from "../artifacts.ts";
import { CopyButton } from "../components/copy-button.tsx";
import { Filters } from "../components/filters.tsx";
import { Markdown } from "../components/markdown.tsx";
import { useHashState } from "../use-hash-state.ts";
import type { Route } from "./+types/whats-new";

export const meta: Route.MetaFunction = () => [
  { title: pageTitle("What's new") },
  { name: "description", content: "Every plugin release, newest first" },
];

export async function loader() {
  const { catalog } = await loadCatalog();
  return { marketplace: catalog.marketplace.name, releases: listReleases(catalog) };
}

export default function WhatsNew({ loaderData }: Route.ComponentProps) {
  const { marketplace, releases } = loaderData;
  const [params, setParams] = useHashState();
  const plugins = [...new Set(releases.map(({ plugin }) => plugin))];
  const selected = plugins.find((plugin) => plugin === params.get("plugin")) ?? "";
  const shown = releases.filter(({ plugin }) => !selected || plugin === selected);
  return (
    <>
      <h1>What's new</h1>
      <p className="lead">
        Every plugin release, newest first. Auto-update is off by default. To turn it on, run <code>/plugin</code> in Claude Code and open{" "}
        <strong>Marketplaces</strong>.
      </p>
      <div className="toolbar">
        <Filters
          label="Plugin"
          options={[{ value: "", text: "All" }, ...plugins.map((plugin) => ({ value: plugin, text: plugin }))]}
          selected={selected}
          onSelect={(plugin) => setParams({ plugin })}
        />
        <a href={`${BASE}rss.xml`}>RSS feed</a>
      </div>
      <ol className="rows">
        {shown.map(({ plugin, version, date, isNew, notes }) => (
          <li key={`${plugin}@${version}`} className="feed-item">
            <time dateTime={date}>{formatDate(date)}</time>
            <div>
              <div className="feed-title">
                <h2>
                  <Link to={`/plugins/${plugin}/`}>
                    {plugin} {version}
                  </Link>
                </h2>
                <span className={isNew ? "tag new" : "tag"}>{releaseLabel(isNew)}</span>
              </div>
              <Markdown html={notes} />
            </div>
            <CopyButton command={`claude plugin update ${plugin}@${marketplace}`} label={`Copy update command for ${plugin}`}>
              Copy update command
            </CopyButton>
          </li>
        ))}
      </ol>
      {releases.length === 0 && <p>There are no releases yet.</p>}
    </>
  );
}
