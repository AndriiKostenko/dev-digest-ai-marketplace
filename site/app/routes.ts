import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("whats-new", "routes/whats-new.tsx"),
  route("health", "routes/health.tsx"),
  route("start", "routes/start.tsx"),
  route("rss.xml", "routes/rss.ts"),
  route("search.json", "routes/search-data.ts"),
  route("plugins/:name", "routes/plugin.tsx"),
  route("plugins/:name/:type/:component", "routes/component.tsx"),
  route("404", "routes/not-found.tsx"),
] satisfies RouteConfig;
