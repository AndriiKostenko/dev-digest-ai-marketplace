import { Link } from "react-router";
import { loadCatalog } from "../../catalog/load.ts";
import { listReleases } from "../../catalog/releases.ts";
import { BASE } from "../../site.config.ts";
import { t } from "../../texts/text.ts";
import { releaseLabel } from "../age.ts";
import { formatDate, pageTitle } from "../artifacts.ts";
import { CopyButton } from "../components/copy-button.tsx";
import { Filters } from "../components/filters.tsx";
import { Markdown } from "../components/markdown.tsx";
import { Text } from "../components/text.tsx";
import { useHashState } from "../use-hash-state.ts";
import type { Route } from "./+types/whats-new";

export const meta: Route.MetaFunction = () => [
  { title: pageTitle(t("whatsNew.title")) },
  { name: "description", content: t("whatsNew.description") },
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
      <h1>{t("whatsNew.title")}</h1>
      <p className="lead">
        <Text id="whatsNew.text" />
      </p>
      <div className="toolbar">
        <Filters
          label={t("whatsNew.filters")}
          options={[{ value: "", text: t("whatsNew.filterAll") }, ...plugins.map((plugin) => ({ value: plugin, text: plugin }))]}
          selected={selected}
          onSelect={(plugin) => setParams({ plugin })}
        />
        <a href={`${BASE}rss.xml`}>{t("whatsNew.rss")}</a>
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
            <CopyButton command={`claude plugin update ${plugin}@${marketplace}`} label={t("whatsNew.copyUpdateLabel", { plugin })}>
              {t("whatsNew.copyUpdate")}
            </CopyButton>
          </li>
        ))}
      </ol>
      {releases.length === 0 && <p>{t("whatsNew.empty")}</p>}
    </>
  );
}
