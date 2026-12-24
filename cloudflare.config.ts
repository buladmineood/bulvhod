import { bindings, defineConfig, exports } from "cf/config";

// Примерният вход работи само локално и в тестовете. Публикуваната версия не пуска никого,
// докато OTVOREN е празно: първо трябва да работят SharePoint и писмата с кодове.
export default defineConfig(({ mode }) => ({
  worker: {
    name: "bulvhod",
    compatibilityDate: "2026-12-17",
    entrypoint: "./src/index.js",
    observability: { enabled: true, logs: { enabled: true } },
    assets: { runWorkerFirst: ["/api/*"], notFoundHandling: "404-page" },
    env: {
      PRIMER: bindings.text(mode === "production" ? "" : "1"),
      OTVOREN: bindings.text(""),
      // Записва ги sharepoint/nastroy.ps1 в .dev.vars. Публикуване: npm run deploy -- --secrets-file .dev.vars
      SP_TENANT: bindings.secret(),
      SP_KLIENT: bindings.secret(),
      SP_KLYUCH: bindings.secret(),
      SP_SERTIFIKAT: bindings.secret(),
      ADMIN_KLYUCH: bindings.secret(),
    },
    ...(mode === "production" && { domains: ["www.bulvhod.eu"] }),
    exports: {
      Vhod: exports.durableObject({ storage: "sqlite" }),
      Registar: exports.durableObject({ storage: "sqlite" }),
    },
  },
}));
