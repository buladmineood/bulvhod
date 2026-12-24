import { bindings, defineConfig, exports } from "cf/config";

// Примерният вход работи само локално и в тестовете. Публикуваната версия няма данни,
// докато не бъдат свързани SharePoint и изпращането на кодове по имейл.
export default defineConfig(({ mode }) => ({
  worker: {
    name: "bulvhod",
    compatibilityDate: "2026-12-17",
    entrypoint: "./src/index.js",
    observability: { enabled: true, logs: { enabled: true } },
    assets: { runWorkerFirst: ["/api/*"], notFoundHandling: "404-page" },
    env: {
      PRIMER: bindings.text(mode === "production" ? "" : "1"),
      // Локално идват от .dev.vars, записан от sharepoint/nastroy.ps1.
      ...(mode !== "production" && {
        SP_TENANT: bindings.secret(),
        SP_KLIENT: bindings.secret(),
        SP_TAYNA: bindings.secret(),
        ADMIN_KLYUCH: bindings.secret(),
      }),
    },
    ...(mode === "production" && { domains: ["www.bulvhod.eu"] }),
    exports: {
      Vhod: exports.durableObject({ storage: "sqlite" }),
      Registar: exports.durableObject({ storage: "sqlite" }),
    },
  },
}));
