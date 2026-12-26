import "@fontsource-variable/inter/wght.css";
import "@fontsource/roboto/700.css";
import "./styles.css";
import type { ReactNode } from "react";
import { Link, Links, Meta, NavLink, Outlet, Scripts, ScrollRestoration } from "react-router";
import { BASE, REPO } from "../site.config.ts";
import { usePageFocus } from "./use-page-focus.ts";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <link rel="alternate" type="application/rss+xml" title="Plugin releases" href={`${BASE}rss.xml`} />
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

const PAGES = [
  { to: "/", name: "Search" },
  { to: "/whats-new/", name: "What's new" },
  { to: "/health/", name: "Health" },
  { to: "/start/", name: "Get started" },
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
      Skip to content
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
          dev-digest marketplace
        </Link>
        <nav aria-label="Main">
          {PAGES.map(({ to, name }) => (
            <NavLink key={to} to={to} end>
              {name}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <footer>
        <a href={`https://github.com/${REPO}`}>Repository on GitHub</a>
      </footer>
    </>
  );
}
