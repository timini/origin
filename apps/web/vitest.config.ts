import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      name: "mock-cloudflare-workers-for-vitest",
      resolveId(id) {
        if (id === "cloudflare:workers") return "\0cloudflare:workers";
      },
      load(id) {
        if (id === "\0cloudflare:workers") {
          return "export const env = {};";
        }
      },
    },
  ],
  test: {
    globals: true,
    environment: "node",
    include: ["lib/__tests__/**/*.test.ts"],
  },
});
