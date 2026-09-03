import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["./vitest.setup.ts"],
    // Integration tests share one richardparkes_test database and truncate
    // tables in beforeEach — running test files in parallel would let one
    // file's truncation race another's mid-assertion.
    fileParallelism: false,
  },
});
