import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "learn-mcp-step-03",
    compatibilityDate: "2026-12-13",
    entrypoint,
    env: {
      NOTES: bindings.kv({ id: "03e7af58faeb4ba1a31961a08fb4c198" }),
    },
  },
});
