import type { Config } from "@react-router/dev/config";
import { readPlugins } from "./app/plugins.server.ts";
import { BASE } from "./site.config.ts";

export default {
  basename: BASE,
  ssr: false,
  prerender: async () => ["/", "/404/", ...(await readPlugins()).map((plugin) => `/plugins/${plugin.name}/`)],
} satisfies Config;
