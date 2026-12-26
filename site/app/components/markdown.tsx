/** `html` must come from renderMarkdown, which makes a plugin's text safe. */
export function Markdown({ html }: { html: string }) {
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}
