// Влизането в публикуваната версия: без пример, с връзка по имейл.
import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import worker from '../../src/index.js';
import * as pisma from '../../src/pisma.js';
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

const zhetonOt = (p) => /#t=([0-9a-f]{64})/.exec(p.message.body.content)[1];

test('връзката отива само в писмото и с нея се влиза', async () => {
  await poznat('a@example.com');
  expect((await zayavka('rezhim', null)).x).toEqual({ primer: false, otvoren: true, vlizane: { google: true, microsoft: true }, vlyazal: false });
  expect((await zayavka('vrazka', { imeyl: ' A@example.com' })).x).toEqual({ ok: true });
  expect(g.pisma).toMatchObject([{ message: { subject: 'Активирайте профила си в БулВход', toRecipients: [{ emailAddress: { address: 'a@example.com' } }] }, saveToSentItems: false }]);
  expect(g.pisma[0].message.body.content).toMatch(/24 часа<\/b>, до \d\d\.\d\d\.\d{4} г\., \d\d:\d\d ч\./);
  const r = await zayavka('aktivirai', { t: zhetonOt(g.pisma[0]), usloviya: true, lichniDanni: true });
  expect(r.status).toBe(200);
  expect(r.biskvitka).toContain('Secure');
  // Отговорът е еднакъв за познат и непознат имейл; разликата е само в писмото.
  expect((await zayavka('vrazka', { imeyl: 'a@example.com' })).x).toEqual({ ok: true });
  expect(g.pisma.map((p) => p.message.subject).slice(1)).toEqual(['Приехте условията на БулВход', 'Връзка за вход в БулВход']);
  expect(g.pisma[2].message.body.content).toContain('един час');
});

test('неизпратено писмо се записва без имейла и връзката', async () => {
  await poznat('b@example.com');
  const dnevnik = vi.spyOn(console, 'error').mockImplementation(() => {});
  g.otkazhiPisma = true;
  expect((await zayavka('vrazka', { imeyl: 'b@example.com' })).x).toEqual({ ok: true });
  expect(dnevnik.mock.calls.flat().join(' ')).toBe('Писмото не е изпратено: Microsoft Graph 403 ErrorAccessDenied (POST /users/no-reply@bulvhod.eu/sendMail)');
});

test('писмото за задължения е до един човек, без сумата в заглавието, а въведеното се показва като текст', async () => {
  const c = { imeyl: 'd@example.com', ime: '<b>Д</b>', obekti: [{ ime: 'Ап. 3', suma: 2728, redove: [{ t: 'декември 2026 г., поддържане', suma: 2728, padezh: '2026-12-15', prosrocheno: true }] }] };
  expect(await pisma.zaDalg({ ...env, PRIMER: '' }, c, { es: 'Примерен вход', id: 'es-1', kasier: { ime: 'Касиер', telefon: '000' } })).toBe(true);
  const { subject, body, toRecipients } = g.pisma[0].message;
  expect([subject, toRecipients.length]).toEqual(['Неплатени вноски, Примерен вход', 1]);
  expect(body.content).toContain('27,28');
  expect(body.content).toContain('просрочено');
  expect(body.content).not.toContain('<b>Д</b>');
});

test('докато входът е затворен, връзка не се издава', async () => {
  await poznat('v@example.com');
  expect((await zayavka('vrazka', { imeyl: 'v@example.com' }, { OTVOREN: '' })).status).toBe(503);
  expect(g.pisma).toEqual([]);
});
