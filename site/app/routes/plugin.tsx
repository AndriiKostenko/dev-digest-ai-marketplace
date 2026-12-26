import { Link } from "react-router";
import { fileUrl } from "../../catalog/links.ts";
import { loadCatalog } from "../../catalog/load.ts";
import { renderMarkdown } from "../../catalog/markdown.ts";
import type { Footprint as FootprintData } from "../../catalog/types.ts";
import { t } from "../../texts/text.ts";
import { formatDate, pageTitle } from "../artifacts.ts";
import { Footprint, type LinkedFootprint } from "../components/footprint.tsx";
import { Install } from "../components/install.tsx";
import { Markdown } from "../components/markdown.tsx";
import { Text } from "../components/text.tsx";
import { TypeIcon } from "../components/type-icon.tsx";
import type { Route } from "./+types/plugin";

export const meta: Route.MetaFunction = ({ loaderData, params }) => [
  { title: pageTitle(params.name) },
  { name: "description", content: loaderData && "plugin" in loaderData ? loaderData.plugin?.description : undefined },
];

export async function loader({ params }: Route.LoaderArgs) {
  const { catalog } = await loadCatalog();
  const plugin = catalog.plugins.find(({ name }) => name === params.name);
  if (!plugin) {
    if (!Object.hasOwn(catalog.renames, params.name)) throw new Response("Not found", { status: 404 });
    return { formerName: params.name, currentName: catalog.renames[params.name] };
  }

  const { name, displayName, description, version, author, claudeCode, keywords, sourceUrl, folder } = plugin;
  const dependencies = plugin.dependencies.map((dependency) => ({
    ...dependency,
    hasPage: !dependency.marketplace && catalog.plugins.some((other) => other.name === dependency.name),
  }));
  const marketplace = catalog.marketplace.name;
  const shared = { marketplace, name, displayName, description, version, author, claudeCode, dependencies, keywords, sourceUrl };
  if (folder === undefined || !plugin.footprint) return { plugin: { ...shared, contents: null } };

  const location = { repo: catalog.marketplace.repo, commit: catalog.commit, folder };
  const link = (file: string) => ({ file, url: fileUrl(location, file) });
  const contents = {
    commit: catalog.commit.slice(0, 7),
    footprint: linkFootprint(plugin.footprint, link),
    components: plugin.components.map(({ id, type, name, description }) => ({ id, type, name, description })),
    files: plugin.files.map(link),
    readme: plugin.readme && renderMarkdown(plugin.readme, location, "README.md"),
    releases: plugin.releases.map(({ notes, ...release }) => ({ ...release, notes: renderMarkdown(notes, location, "CHANGELOG.md") })),
  };
  return { plugin: { ...shared, contents } };
}

function linkFootprint(data: FootprintData, link: (file: string) => { file: string; url: string }): LinkedFootprint {
  const add = <T extends { file: string }>(items: T[]) => items.map((item) => ({ ...item, ...link(item.file) }));
  return {
    hooks: add(data.hooks),
    servers: add(data.servers),
    monitors: add(data.monitors),
    scripts: data.scripts.map(link),
    loadTimeCommands: add(data.loadTimeCommands),
    tools: add(data.tools),
  };
}

export default function PluginPage({ loaderData }: Route.ComponentProps) {
  if (!loaderData.plugin) return <Moved {...loaderData} />;
  const { plugin } = loaderData;
  const { contents } = plugin;
  const newest = contents?.releases.find(({ version }) => version === plugin.version);
  return (
    <>
      <Link to="/" className="back">
        {t("plugin.back")}
      </Link>
      <div className="title">
        <h1>{plugin.displayName ?? plugin.name}</h1>
        {plugin.version && (
          <span>
            {newest
              ? t("plugin.versionWithDate", { version: plugin.version, date: formatDate(newest.date) })
              : t("plugin.version", { version: plugin.version })}
          </span>
        )}
      </div>
      <p className="lead">{plugin.description}</p>
      <Install plugin={plugin.name} marketplace={plugin.marketplace} />

      <div className="columns">
        <div className="main-column">
          {contents ? (
            <>
              <Footprint data={contents.footprint} />
              {contents.components.length > 0 && (
                <section>
                  <h2>{t("plugin.inside")}</h2>
                  <ul className="cards small">
                    {contents.components.map(({ id, type, name, description }) => (
                      <li key={id} className="card">
                        <Link to={`/plugins/${id}/`}>
                          <TypeIcon type={type} />
                          <span>
                            <strong>{name}</strong>
                            <span className={`type-label type-${type}`}>{t(`types.${type}.name`)}</span>
                            <span className="description">{description}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {contents.readme && (
                <section>
                  <h2>{t("plugin.readme")}</h2>
                  <Markdown html={contents.readme} />
                </section>
              )}
            </>
          ) : (
            <section className="footprint">
              <h2>{t("footprint.title")}</h2>
              <p>{t("footprint.external")}</p>
            </section>
          )}
        </div>

        <aside>
          <dl className="card">
            {plugin.author && <Fact label={t("plugin.author")}>{plugin.author}</Fact>}
            {plugin.claudeCode && <Fact label={t("plugin.claudeCode")}>{plugin.claudeCode}</Fact>}
            {plugin.dependencies.length > 0 && (
              <Fact label={t("plugin.dependencies")}>
                <ul className="dependencies">
                  {plugin.dependencies.map(({ name, version, marketplace, hasPage }) => (
                    <li key={`${name}@${marketplace}`}>
                      {hasPage ? <Link to={`/plugins/${name}/`}>{name}</Link> : name} {version}
                      {marketplace && ` ${t("plugin.dependencyFrom", { marketplace })}`}
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            {plugin.keywords.length > 0 && <Fact label={t("plugin.keywords")}>{plugin.keywords.join(", ")}</Fact>}
            {plugin.sourceUrl && (
              <Fact label={t("plugin.source")}>
                <a href={plugin.sourceUrl}>{contents ? t("plugin.commit", { commit: contents.commit }) : plugin.sourceUrl.replace("https://", "")}</a>
              </Fact>
            )}
          </dl>
          {contents && (
            <section>
              <h2>{t("plugin.files")}</h2>
              <ul className="files">
                {contents.files.map(({ file, url }) => (
                  <li key={file}>
                    <a href={url}>{file}</a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {contents && contents.releases.length > 0 && (
            <section>
              <h2>{t("plugin.releases")}</h2>
              {contents.releases.map(({ version, date, notes }) => (
                <div key={version} className="release">
                  <strong>{version}</strong> <time dateTime={date}>{formatDate(date)}</time>
                  <Markdown html={notes} />
                </div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Moved({ formerName, currentName }: { formerName: string; currentName: string | null }) {
  return (
    <>
      <h1>{formerName}</h1>
      {currentName ? (
        <p className="lead">
          <Text id="plugin.renamed" values={{ plugin: currentName }} tags={{ link: <Link to={`/plugins/${currentName}/`} /> }} />
        </p>
      ) : (
        <p className="lead">{t("plugin.removed")}</p>
      )}
      <Link to="/">{t("site.allPlugins")}</Link>
    </>
  );
}
