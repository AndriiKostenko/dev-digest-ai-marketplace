import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("search.json", "routes/search-data.ts"),
  route("plugins/:name", "routes/plugin.tsx"),
  route("plugins/:name/:type/:component", "routes/component.tsx"),
  route("404", "routes/not-found.tsx"),
] satisfies RouteConfig;
