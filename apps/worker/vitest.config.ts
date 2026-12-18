import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      name: "css-as-text",
      enforce: "pre",
      resolveId(source, importer) {
        if (source.endsWith(".css") && importer) {
          return `${resolve(dirname(importer), source)}.cssraw.mjs`;
        }
      },
      load(id) {
        if (id.endsWith(".cssraw.mjs")) {
          const text = readFileSync(id.slice(0, -".cssraw.mjs".length), "utf8");
          return `export default ${JSON.stringify(text)};`;
        }
      },
    },
  ],
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
