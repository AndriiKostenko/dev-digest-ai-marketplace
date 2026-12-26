import "@fontsource-variable/inter/wght.css";
import "@fontsource/roboto/700.css";
import "./styles.css";
import type { ReactNode } from "react";
import { Link, Links, Meta, NavLink, Outlet, Scripts, ScrollRestoration } from "react-router";
import { BASE, REPO } from "../site.config.ts";
import { findText, type TextKey, t } from "../texts/text.ts";
import { usePageFocus } from "./use-page-focus.ts";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang={findText("language")}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <link rel="alternate" type="application/rss+xml" title={t("rss.linkTitle")} href={`${BASE}rss.xml`} />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

const PAGES: { to: string; name: TextKey }[] = [
  { to: "/", name: "menu.search" },
  { to: "/whats-new/", name: "menu.whatsNew" },
  { to: "/health/", name: "menu.health" },
  { to: "/start/", name: "menu.start" },
];

/** Lets keyboard users pass the menu. The address stays the same, because the part after "#" holds the search. */
function SkipLink() {
  return (
    <a
      href="#content"
      className="skip"
      onClick={(event) => {
        event.preventDefault();
        document.getElementById("content")?.focus();
      }}
    >
      {t("site.skipToContent")}
    </a>
  );
}

export default function App() {
  usePageFocus();
  return (
    <>
      <SkipLink />
      <header>
        <Link to="/" className="brand">
          {t("site.name")}
        </Link>
        <nav aria-label={t("site.menu")}>
          {PAGES.map(({ to, name }) => (
            <NavLink key={to} to={to} end>
              {t(name)}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <footer>
        <a href={`https://github.com/${REPO}`}>{t("site.repository")}</a>
      </footer>
    </>
  );
}
