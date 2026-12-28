import { bindings, defineConfig, exports, triggers } from "cf/config";

// Примерният вход работи само локално и в тестовете. Празно OTVOREN затваря публикуваната версия.
// Входът с Google се включва, като тук се впише номерът на приложението, а GOOGLE_TAYNA в .dev.vars.
const GOOGLE_KLIENT = "287169803404-dqpa3s302fetrtk6b7tvfq7dq3t0ovsi.apps.googleusercontent.com";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "bulvhod",
    compatibilityDate: "2026-12-17",
    compatibilityFlags: ["nodejs_compat"], // scrypt за паролите
    entrypoint: "./src/index.js",
    observability: { enabled: true, logs: { enabled: true } },
    assets: { runWorkerFirst: ["/api/*"], notFoundHandling: "404-page" },
    env: {
      PRIMER: bindings.text(mode === "production" ? "" : "1"),
      OTVOREN: bindings.text("1"),
      REGISTRATSIYA: bindings.text("1"), // празно: нови входове регистрират само операторите
      PODATEL: bindings.text("no-reply@bulvhod.eu"),
      // Фактурите влизат в профила на БУЛАДМИН в cloud.buladmin.eu, който дава и номерата им. Локално и в тестовете няма връзка.
      ...(mode === "production" && { CLOUD: bindings.worker({ worker: "buladmin-cloud-api", exportName: "Fakturi" }) }),
      SAYTOVE: bindings.text(mode === "production" ? "1" : ""), // локално регистрациите не правят истински сайтове
      GOOGLE_KLIENT: bindings.text(GOOGLE_KLIENT),
      ...(GOOGLE_KLIENT && { GOOGLE_TAYNA: bindings.secret() }),
      // Записва ги sharepoint/nastroy.ps1 в .dev.vars. Публикуване: npm run deploy -- --secrets-file .dev.vars
      SP_TENANT: bindings.secret(),
      SP_KLIENT: bindings.secret(),
      SP_KLYUCH: bindings.secret(),
      SP_SERTIFIKAT: bindings.secret(),
      SP_DOMEYN: bindings.secret(), // ….sharepoint.com, където се създават сайтовете
      SP_SOBSTVENIK: bindings.secret(), // администраторът, който ги притежава
      ADMIN_KLYUCH: bindings.secret(),
      OPERATORI: bindings.secret(), // имейли на първите оператори, със запетая
      MS_KLIENT: bindings.secret(),
      MS_KLYUCH: bindings.secret(),
      MS_SERTIFIKAT: bindings.secret(),
    },
    triggers: [triggers.scheduled({ schedule: "0 6 * * *" })], // писмата за абонамента, сутрин
    ...(mode === "production" && { domains: ["www.bulvhod.eu"] }),
    exports: {
      Vhod: exports.durableObject({ storage: "sqlite" }),
      Registar: exports.durableObject({ storage: "sqlite" }),
      Platforma: exports.durableObject({ storage: "sqlite" }),
      Parolnik: exports.durableObject({ storage: "sqlite" }),
      Kadastar: exports.durableObject({ storage: "sqlite" }),
    },
  },
}));
