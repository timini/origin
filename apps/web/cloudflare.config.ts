import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "origin-music",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-08",
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "origin-db", id: "c023eead-1b67-4c01-9481-ead01e3885e0" }),
    },
  }),
});
