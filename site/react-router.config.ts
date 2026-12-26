import type { Config } from "@react-router/dev/config";
import { artifactPages, loadCatalog } from "./catalog/load.ts";
import { BASE } from "./site.config.ts";

export default {
  basename: BASE,
  ssr: false,
  prerender: async () => {
    const { catalog } = await loadCatalog();
    return ["/", "/404/", "/whats-new/", "/health/", "/start/", "/rss.xml", "/search.json", ...artifactPages(catalog).map((page) => `/plugins/${page}/`)];
  },
} satisfies Config;
