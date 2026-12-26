import { REPO } from "../../site.config.ts";
import { t } from "../../texts/text.ts";
import { Text } from "./text.tsx";

/** Opens a GitHub form with the query filled in. The user reviews and sends it there. */
export function RequestLink({ query, isMain }: { query: string; isMain: boolean }) {
  const params = new URLSearchParams({ template: "missing-artifact.yml" });
  if (query.trim()) {
    params.set("title", t("request.issueTitle", { query: query.trim() }));
    params.set("need", query.trim());
  }
  const url = `https://github.com/${REPO}/issues/new?${params}`;
  if (!isMain) {
    return (
      <p className="note request">
        <Text id="request.small" tags={{ link: <a href={url} /> }} />
      </p>
    );
  }
  return (
    <div className="card">
      <h2>{t("request.title")}</h2>
      <p>{t("request.text")}</p>
      <a href={url} className="button primary">
        {t("request.button")}
      </a>
    </div>
  );
}
