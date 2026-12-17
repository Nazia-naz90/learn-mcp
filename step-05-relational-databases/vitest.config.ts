import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
  test: {
    exclude: [...configDefaults.exclude, "scripts/database.integration.test.ts"],
  },
});
