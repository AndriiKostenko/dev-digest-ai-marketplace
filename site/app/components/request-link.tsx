import { REPO } from "../../site.config.ts";

/** Opens a GitHub form with the query filled in. The user reviews and sends it there. */
export function RequestLink({ query, isMain }: { query: string; isMain: boolean }) {
  const params = new URLSearchParams({ template: "missing-artifact.yml" });
  if (query.trim()) {
    params.set("title", `Request: ${query.trim()}`);
    params.set("need", query.trim());
  }
  const url = `https://github.com/${REPO}/issues/new?${params}`;
  const warning = "The request is a public GitHub issue, so leave out client names and project details.";
  if (!isMain) {
    return (
      <p className="note request">
        Not what you need? <a href={url}>Request an artifact</a>. {warning}
      </p>
    );
  }
  return (
    <div className="card">
      <h2>Nothing matches yet</h2>
      <p>Try fewer or more general words, or ask the maintainers to add it. {warning}</p>
      <a href={url} className="button primary">
        Request this artifact
      </a>
    </div>
  );
}
