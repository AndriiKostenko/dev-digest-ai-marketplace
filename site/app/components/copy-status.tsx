import { t } from "../../texts/text.ts";

/** Tells screen readers what happened, because they may not notice that a button's text changed. */
export function CopyStatus({ copied, refused }: { copied: boolean; refused: boolean }) {
  return (
    <span role="status" className="visually-hidden">
      {copied && t("copy.copied")}
      {refused && t("copy.refused")}
    </span>
  );
}
