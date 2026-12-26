import { Link } from "react-router";
import { t } from "../../texts/text.ts";
import { pageTitle } from "../artifacts.ts";

export const meta = () => [{ title: pageTitle(t("notFound.title")) }];

export default function NotFound() {
  return (
    <>
      <h1>{t("notFound.title")}</h1>
      <p className="lead">{t("notFound.text")}</p>
      <Link to="/">{t("site.allPlugins")}</Link>
    </>
  );
}
