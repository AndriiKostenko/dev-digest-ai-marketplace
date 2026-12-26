import "@fontsource-variable/inter/wght.css";
import "@fontsource/roboto/700.css";
import "./styles.css";
import type { ReactNode } from "react";
import { Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { REPO } from "../site.config.ts";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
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

export default function App() {
  return (
    <>
      <header>
        <Link to="/" className="brand">
          dev-digest marketplace
        </Link>
      </header>
      <main>
        <Outlet />
      </main>
      <footer>
        <a href={`https://github.com/${REPO}`}>Repository on GitHub</a>
      </footer>
    </>
  );
}
