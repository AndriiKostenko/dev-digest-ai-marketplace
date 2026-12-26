import { Link } from "react-router";
import { fileUrl } from "../../catalog/links.ts";
import { loadCatalog } from "../../catalog/load.ts";
import { renderMarkdown } from "../../catalog/markdown.ts";
import { t } from "../../texts/text.ts";
import { pageTitle } from "../artifacts.ts";
import { Tools } from "../components/footprint.tsx";
import { Install } from "../components/install.tsx";
import { Markdown } from "../components/markdown.tsx";
import { Text } from "../components/text.tsx";
import { TypeIcon } from "../components/type-icon.tsx";
import type { Route } from "./+types/component";

export const meta: Route.MetaFunction = ({ loaderData, params }) => [
  { title: pageTitle(t("component.pageTitle", { name: loaderData?.name ?? params.component, plugin: params.name })) },
  { name: "description", content: loaderData?.description },
];

export async function loader({ params }: Route.LoaderArgs) {
  const { catalog } = await loadCatalog();
  const plugin = catalog.plugins.find(({ name }) => name === params.name);
  const component = plugin?.components.find(({ id }) => id === `${params.name}/${params.type}/${params.component}`);
  if (!plugin?.footprint || plugin.folder === undefined || !component) throw new Response("Not found", { status: 404 });

  const location = { repo: catalog.marketplace.repo, commit: catalog.commit, folder: plugin.folder };
  const { type, name, description, body, file, sourceUrl } = component;
  const tools = plugin.footprint.tools.find((item) => item.artifact === name && item.file === file);
  return {
    marketplace: catalog.marketplace.name,
    plugin: plugin.name,
    type,
    name,
    description,
    body: body && renderMarkdown(body, location, file),
    docs: component.docs?.map((doc) => ({ file: doc.path, url: fileUrl(location, doc.path) })) ?? [],
    tools: tools && { allowed: tools.allowed, denied: tools.denied },
    source: { file, url: sourceUrl },
  };
}

export default function ComponentPage({ loaderData }: Route.ComponentProps) {
  const { marketplace, plugin, type, name, description, body, docs, tools, source } = loaderData;
  const pluginPage = `/plugins/${plugin}/`;
  return (
    <>
      <Link to={pluginPage} className="back">
        {t("component.back", { plugin })}
      </Link>
      <div className="component-title">
        <TypeIcon type={type} />
        <div>
          <h1>{name}</h1>
          <Text
            id="component.typeInPlugin"
            values={{ type: t(`types.${type}.name`), plugin }}
            tags={{ type: <span className={`type-label type-${type}`} />, link: <Link to={pluginPage} /> }}
          />
        </div>
      </div>
      <p className="lead">{description}</p>
      <Install plugin={plugin} marketplace={marketplace} />
      <p className="note">
        <Text id="component.installsPlugin" values={{ plugin }} tags={{ link: <Link to={`${pluginPage}#footprint`} /> }} />
      </p>

      <div className="columns">
        <div className="main-column">
          {body && (
            <section className="card">
              <h2>{t("component.fullText")}</h2>
              <Markdown html={body} />
            </section>
          )}
        </div>
        <aside>
          <dl className="card">
            {(type === "skill" || type === "command") && (
              <div>
                <dt>{t("component.startWith")}</dt>
                <dd>
                  <code>{`/${plugin}:${name}`}</code>
                </dd>
              </div>
            )}
            {tools && (
              <div>
                <dt>{t("component.tools")}</dt>
                <dd>
                  <Tools {...tools} />
                </dd>
              </div>
            )}
            <div>
              <dt>{t("component.source")}</dt>
              <dd>
                <a href={source.url}>{source.file}</a>
              </dd>
            </div>
            {docs.length > 0 && (
              <div>
                <dt>{t("component.documents")}</dt>
                {docs.map(({ file, url }) => (
                  <dd key={file}>
                    <a href={url}>{file}</a>
                  </dd>
                ))}
              </div>
            )}
          </dl>
        </aside>
      </div>
    </>
  );
}
