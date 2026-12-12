import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        test: {
          name: "dom",
          environment: "happy-dom",
          include: ["src/zeta/**/*.test.ts", "src/fold/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/zeta/**", "src/fold/**"],
        },
      },
    ],
  },
});
