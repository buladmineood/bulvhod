// Влизането в публикуваната версия: без пример, с код по имейл.
import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import worker from '../../src/index.js';
import { graph } from './graph.js';

let g;
beforeEach(() => { g = graph(); vi.stubGlobal('fetch', g.fetch); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

async function zayavka(pat, telo, sreda) {
  const chakat = [];
  const r = await worker.fetch(new Request(`https://bulvhod.test/api/${pat}`, telo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) }),
    { ...env, PRIMER: '', OTVOREN: '1', ...sreda }, { exports, waitUntil: (p) => chakat.push(p) });
  await Promise.all(chakat);
  return { status: r.status, x: await r.json(), biskvitka: r.headers.get('Set-Cookie') };
}
const poznat = (imeyl) => obekt(exports, 'Registar', 'registar').obnovi(`vhod-${imeyl}`, [imeyl]);

test('кодът отива само в писмото и с него се влиза', async () => {
  await poznat('a@example.com');
  expect((await zayavka('rezhim', null)).x).toEqual({ primer: false, otvoren: true, vlizane: { google: true, microsoft: true } });
  expect((await zayavka('kod', { imeyl: ' A@example.com' })).x).toEqual({ ok: true });
  expect(g.pisma).toMatchObject([{ message: { toRecipients: [{ emailAddress: { address: 'a@example.com' } }] }, saveToSentItems: false }]);
  const { subject, body } = g.pisma[0].message, kod = /\d{3} \d{3}/.exec(subject)[0];
  expect(body.content).toContain(kod);
  const r = await zayavka('vlez', { imeyl: 'a@example.com', kod });
  expect(r.status).toBe(200);
  expect(r.biskvitka).toContain('Secure');
});

test('код получава и имейл без вход, за да може да регистрира или да поиска достъп', async () => {
  expect((await zayavka('kod', { imeyl: 'nikoy@example.com' })).x).toEqual({ ok: true });
  expect(g.pisma).toHaveLength(1);
});

test('неизпратено писмо се записва без имейла и кода', async () => {
  await poznat('b@example.com');
  const dnevnik = vi.spyOn(console, 'error').mockImplementation(() => {});
  g.otkazhiPisma = true;
  expect((await zayavka('kod', { imeyl: 'b@example.com' })).x).toEqual({ ok: true });
  expect(dnevnik.mock.calls.flat().join(' ')).toBe('Писмото не е изпратено: Microsoft Graph 403 ErrorAccessDenied (POST /users/no-reply@bulvhod.eu/sendMail)');
});

test('докато входът е затворен, код не се издава', async () => {
  await poznat('v@example.com');
  expect((await zayavka('kod', { imeyl: 'v@example.com' }, { OTVOREN: '' })).status).toBe(503);
  expect(g.pisma).toEqual([]);
});
