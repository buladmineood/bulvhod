// Влизането в публикуваната версия: без пример, с код по имейл.
import { env, exports } from 'cloudflare:workers';
import { afterEach, expect, test, vi } from 'vitest';
import worker from '../../src/index.js';

afterEach(() => vi.restoreAllMocks());

async function zayavka(pat, telo, sreda) {
  const chakat = [];
  const r = await worker.fetch(new Request(`https://bulvhod.test/api/${pat}`, telo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) }),
    { ...env, PRIMER: '', OTVOREN: '1', ...sreda }, { exports, waitUntil: (p) => chakat.push(p) });
  await Promise.all(chakat);
  return { status: r.status, x: await r.json(), biskvitka: r.headers.get('Set-Cookie') };
}
const poshta = (send = async () => ({ messageId: '1' })) => ({ POSHTA: { send: vi.fn(send) } });
const poznat = (imeyl) => exports.Registar.getByName('registar').obnovi(`vhod-${imeyl}`, [imeyl]);

test('кодът отива само в писмото и с него се влиза', async () => {
  await poznat('a@example.com');
  const s = poshta();
  expect((await zayavka('rezhim', null, s)).x).toEqual({ primer: false, otvoren: true });
  expect((await zayavka('kod', { imeyl: ' A@example.com' }, s)).x).toEqual({ ok: true });
  const [p] = s.POSHTA.send.mock.calls[0];
  expect(p).toMatchObject({ to: 'a@example.com', from: { email: 'vhod@poshta.bulvhod.eu' } });
  const kod = /\d{3} \d{3}/.exec(p.text)[0];
  expect(p.html).toContain(kod);
  const r = await zayavka('vlez', { imeyl: 'a@example.com', kod }, s);
  expect(r.status).toBe(200);
  expect(r.biskvitka).toContain('Secure');
});

test('непознат имейл получава същия отговор, но не и писмо', async () => {
  const s = poshta();
  const r = await zayavka('kod', { imeyl: 'nikoy@example.com' }, s);
  expect([r.status, r.x]).toEqual([200, { ok: true }]);
  expect(s.POSHTA.send).not.toHaveBeenCalled();
});

test('неизпратено писмо се записва без имейла и кода', async () => {
  await poznat('b@example.com');
  const dnevnik = vi.spyOn(console, 'error').mockImplementation(() => {});
  const s = poshta(async () => { throw Object.assign(new Error('b@example.com'), { code: 'E_DAILY_LIMIT_EXCEEDED' }); });
  expect((await zayavka('kod', { imeyl: 'b@example.com' }, s)).x).toEqual({ ok: true });
  expect(dnevnik.mock.calls.flat().join(' ')).toBe('Писмото с код не е изпратено: E_DAILY_LIMIT_EXCEEDED');
});

test('докато входът е затворен, код не се издава', async () => {
  await poznat('v@example.com');
  const s = { ...poshta(), OTVOREN: '' };
  expect((await zayavka('kod', { imeyl: 'v@example.com' }, s)).status).toBe(503);
  expect(s.POSHTA.send).not.toHaveBeenCalled();
});
