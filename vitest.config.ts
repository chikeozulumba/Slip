import { defineConfig } from "vitest/config";

// Plain Node environment: we exercise the Hono app directly via app.request(),
// passing a mock KV as the env — no Workers runtime needed for these API tests.
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
