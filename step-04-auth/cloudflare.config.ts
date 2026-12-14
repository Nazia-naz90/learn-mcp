import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "learn-mcp-step-04",
    compatibilityDate: "2026-12-13",
    entrypoint,
    env: {
      NOTES: bindings.kv({ id: "5dd660b091214390963a23135ac026d1" }),
      AUTH_DB: bindings.d1({ id: "6c470ba4-4ea5-40d2-ba00-4d8eebf7e840" }),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      MCP_RESOURCE_URL: bindings.secret(),
    },
  },
});
