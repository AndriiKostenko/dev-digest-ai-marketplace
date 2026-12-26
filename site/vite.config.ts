import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import { BASE } from "./site.config.ts";

export default defineConfig({
  base: BASE,
  // The security policy allows fonts only as files, so none may be inlined into the CSS.
  build: { assetsInlineLimit: 0 },
  plugins: [reactRouter()],
});
