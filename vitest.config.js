import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { generateKeyPairSync } from 'node:crypto';
import { defineConfig } from 'vitest/config';

// Измислени стойности: в тестовете Microsoft Graph е имитация (test/sarvar/graph.js).
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const bindings = { SP_TENANT: 'test-tenant', SP_KLIENT: 'test-klient', SP_KLYUCH: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'), SP_SERTIFIKAT: 'test-otpechatak', SAYTOVE: '1', SP_DOMEYN: 'test.sharepoint.com', SP_SOBSTVENIK: 'admin@example.com', OPERATORI: 'operator@example.com', MS_KLIENT: 'ms-klient', MS_KLYUCH: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'), MS_SERTIFIKAT: 'ms-otpechatak', GOOGLE_KLIENT: 'google-klient', GOOGLE_TAYNA: 'google-tayna', PROBA_JAVEN: JSON.stringify(publicKey.export({ format: 'jwk' })), ADMIN_KLYUCH: 'test-admin' };
export default defineConfig({ plugins: [cloudflareTest({ config: true, miniflare: { bindings } })], test: { include: ['test/sarvar/*.test.js'] } });
