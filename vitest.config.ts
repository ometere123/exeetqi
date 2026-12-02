import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: [
    { find: "@exeetqi/core/contract", replacement: r("./packages/core/src/contract.ts") },
    { find: "@exeetqi/core", replacement: r("./packages/core/src/index.ts") },
    { find: "@exeetqi/report", replacement: r("./packages/report/src/index.ts") },
  ] },
  test: { include: ["packages/*/test/**/*.test.ts", "site/test/**/*.test.mjs"], testTimeout: 60000, hookTimeout: 60000 },
});
