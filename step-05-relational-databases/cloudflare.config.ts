import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "learn-mcp-step-05",
    compatibilityDate: "2026-12-14",
    entrypoint,
    env: {
      AUTH_DB: bindings.d1({ id: "15e662d6-e29d-48e5-a35b-f8ec3aace209" }),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      MCP_RESOURCE_URL: bindings.secret(),
      DATABASE_URL: bindings.secret(),
    },
  },
});
