import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Измислени стойности: в тестовете Microsoft Graph е имитация (test/sarvar/graph.js).
const bindings = { SP_TENANT: 'test-tenant', SP_KLIENT: 'test-klient', SP_TAYNA: 'test-tayna', ADMIN_KLYUCH: 'test-admin' };
export default defineConfig({ plugins: [cloudflareTest({ config: true, miniflare: { bindings } })], test: { include: ['test/sarvar/*.test.js'] } });
