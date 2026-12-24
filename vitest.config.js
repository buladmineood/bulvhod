import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { generateKeyPairSync } from 'node:crypto';
import { defineConfig } from 'vitest/config';

// Измислени стойности: в тестовете Microsoft Graph е имитация (test/sarvar/graph.js).
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const bindings = { SP_TENANT: 'test-tenant', SP_KLIENT: 'test-klient', SP_KLYUCH: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'), SP_SERTIFIKAT: 'test-otpechatak', PROBA_JAVEN: JSON.stringify(publicKey.export({ format: 'jwk' })), ADMIN_KLYUCH: 'test-admin' };
export default defineConfig({ plugins: [cloudflareTest({ config: true, miniflare: { bindings } })], test: { include: ['test/sarvar/*.test.js'] } });
