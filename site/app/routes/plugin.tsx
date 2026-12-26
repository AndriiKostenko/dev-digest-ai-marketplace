import { Link } from "react-router";
import { fileUrl } from "../../catalog/links.ts";
import { loadCatalog } from "../../catalog/load.ts";
import { renderMarkdown } from "../../catalog/markdown.ts";
import type { Footprint as FootprintData } from "../../catalog/types.ts";
import { formatDate, pageTitle, TYPES } from "../artifacts.ts";
import { Footprint, type LinkedFootprint } from "../components/footprint.tsx";
import { Install } from "../components/install.tsx";
import { Markdown } from "../components/markdown.tsx";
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
        All plugins
      </Link>
      <div className="title">
        <h1>{plugin.displayName ?? plugin.name}</h1>
        {plugin.version && (
          <span>
            Version {plugin.version}
            {newest && `, ${formatDate(newest.date)}`}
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
                  <h2>What is inside</h2>
                  <ul className="cards small">
                    {contents.components.map(({ id, type, name, description }) => (
                      <li key={id} className="card">
                        <Link to={`/plugins/${id}/`}>
                          <TypeIcon type={type} />
                          <span>
                            <strong>{name}</strong>
                            <span className={`type-label type-${type}`}>{TYPES[type].label}</span>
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
                  <h2>README</h2>
                  <Markdown html={contents.readme} />
                </section>
              )}
            </>
          ) : (
            <section className="footprint">
              <h2>What runs on your machine</h2>
              <p>Contents are in another repository and were not scanned. Check them there before you install the plugin.</p>
            </section>
          )}
        </div>

        <aside>
          <dl className="card">
            {plugin.author && <Fact label="Author">{plugin.author}</Fact>}
            {plugin.claudeCode && <Fact label="Claude Code version">{plugin.claudeCode}</Fact>}
            {plugin.dependencies.length > 0 && (
              <Fact label="Also installs">
                <ul className="dependencies">
                  {plugin.dependencies.map(({ name, version, marketplace, hasPage }) => (
                    <li key={`${name}@${marketplace}`}>
                      {hasPage ? <Link to={`/plugins/${name}/`}>{name}</Link> : name} {version}
                      {marketplace && ` from ${marketplace}`}
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            {plugin.keywords.length > 0 && <Fact label="Keywords">{plugin.keywords.join(", ")}</Fact>}
            {plugin.sourceUrl && (
              <Fact label="Source">
                <a href={plugin.sourceUrl}>{contents ? `Commit ${contents.commit}` : plugin.sourceUrl.replace("https://", "")}</a>
              </Fact>
            )}
          </dl>
          {contents && (
            <section>
              <h2>Files</h2>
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
              <h2>Releases</h2>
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
          This plugin is now called <Link to={`/plugins/${currentName}/`}>{currentName}</Link>.
        </p>
      ) : (
        <p className="lead">This plugin was removed from the marketplace.</p>
      )}
      <Link to="/">See all plugins</Link>
    </>
  );
}
