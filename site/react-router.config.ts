import type { Config } from "@react-router/dev/config";
import { loadCatalog } from "./catalog/load.ts";
import { BASE } from "./site.config.ts";

export default {
  basename: BASE,
  ssr: false,
  prerender: async () => {
    const { catalog } = await loadCatalog();
    return ["/", "/404/", ...catalog.plugins.map((plugin) => `/plugins/${plugin.name}/`)];
  },
} satisfies Config;
