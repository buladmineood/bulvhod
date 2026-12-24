// Регистрация на етажна собственост, сайтът ѝ, заявките, поканите, операторите и абонаментът.
import { env, exports } from 'cloudflare:workers';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import obrazets from '../../vhodove/obrazets.json';
import worker from '../../src/index.js';
import { graph } from './graph.js';

const OPERATOR = 'operator@example.com';
let g, broy = 0;
beforeEach(() => { g = graph(); vi.stubGlobal('fetch', g.fetch); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

// Както е публикувано: без пример, писмата минават през Graph.
async function api(pat, { telo, sesiya, biskvitki = '', sreda = {} } = {}) {
  const chakat = [];
  const r = await worker.fetch(new Request(`https://bulvhod.test/api/${pat}`, {
    method: telo ? 'POST' : 'GET', redirect: 'manual', headers: { ...(telo && { 'Content-Type': 'application/json' }), Cookie: `${sesiya ? `sesiya=${sesiya}; ` : ''}${biskvitki}` }, body: telo && JSON.stringify(telo),
  }), { ...env, PRIMER: '', ...sreda }, { exports, waitUntil: (p) => chakat.push(p) });
  await Promise.all(chakat);
  const nova = r.headers.getSetCookie().map((b) => /^sesiya=(\w+)/.exec(b)?.[1]).find(Boolean);
  return { status: r.status, x: r.status === 302 ? null : await r.json(), sesiya: nova, kam: r.headers.get('Location'), biskvitki: r.headers.getSetCookie().map((b) => b.split(';')[0]).join('; ') };
}
const posledenKod = () => /\d{3} \d{3}/.exec(g.pisma.findLast((p) => p.message.subject.includes('код')).message.subject)[0];
async function vlez(imeyl) {
  await api('kod', { telo: { imeyl } });
  return (await api('vlez', { telo: { imeyl, kod: posledenKod() } })).sesiya;
}
const platforma = () => obekt(exports, 'Platforma', 'platforma');
const chovek = () => `chovek${++broy}@example.com`;
const danni = (n) => ({ ...structuredClone(obrazets), es: { ...obrazets.es, ime: `ЕС Проба ${n}`, adres: `ул. Пробна ${n}, София` } });
async function registrirai(imeyl = chovek(), oshte = {}) {
  const sesiya = await vlez(imeyl), n = ++broy;
  const r = await api('registratsiya', { sesiya, telo: { danni: danni(n), plan: 'mesechen', saglasen: true, ...oshte } });
  return { ...r, imeyl, sesiya, n, id: r.x.id };
}
const do_ = (imeyl) => g.pisma.filter((p) => p.message.toRecipients.some((x) => x.emailAddress.address === imeyl)).map((p) => p.message.subject);
async function budi(puti = 1) {
  for (let i = 0; i < puti; i++) { await runInDurableObject(platforma(), (p) => p.sql.exec('UPDATE saytove SET koga = 0')); await runDurableObjectAlarm(platforma()); }
}

test('регистрацията отваря входа веднага, с пробен период и без одобрение', async () => {
  const r = await registrirai();
  expect(r.status).toBe(200);
  const { x } = await api('az', { sesiya: r.sesiya });
  expect(x.vhodove).toMatchObject([{ id: r.id, kasa: 'domoupravitel' }]);
  expect((await api(`v/${r.id}/portal`, { sesiya: r.sesiya })).x.s.es.ime).toBe(`ЕС Проба ${r.n}`);
  expect(do_(r.imeyl).at(-1)).toContain('е в БулВход');
  expect(do_(OPERATOR).at(-1)).toContain('Нова регистрация');
});

test('сайтът в SharePoint се създава сам и данните отиват в него', async () => {
  await runInDurableObject(platforma(), (p) => p.sql.exec("UPDATE es SET sayt = 'gotov' WHERE sayt IS NULL"));
  g.bavenSayt = 1;
  const r = await registrirai();
  await budi(1);
  expect(g.noviSaytove).toMatchObject([{ webUrl: `https://test.sharepoint.com/sites/bulvhod-${r.id}`, name: `БулВход, ЕС Проба ${r.n}`, shareByEmailEnabled: false, ownerIdentityToResolve: { email: 'admin@example.com' } }]);
  // Входът работи и докато сайтът се прави.
  expect((await api(`v/${r.id}/portal`, { sesiya: r.sesiya })).status).toBe(200);
  await budi(3);
  expect(g.noviSaytove).toHaveLength(1);
  const [sayt] = [...g.saytove.keys()];
  expect(g.saytove.get(sayt).size).toBe(12);
  expect(g.redove(sayt, 'Обекти').map((x) => x.fields.Title)).toEqual(['Ап. 1', 'Ап. 2', 'Ап. 3']);
  expect((await platforma().pregled()).es.find((e) => e.id === r.id)).toMatchObject({ sayt: 1, greshka: '' });
  expect((await api(`v/${r.id}/portal`, { sesiya: r.sesiya })).x.s.es.ime).toBe(`ЕС Проба ${r.n}`);
});

test('без право за нови сайтове входът работи, а причината се вижда от оператора', async () => {
  await runInDurableObject(platforma(), (p) => p.sql.exec("UPDATE es SET sayt = 'gotov' WHERE sayt IS NULL"));
  g.bezSazdavane = true;
  const r = await registrirai();
  await budi(1);
  expect((await platforma().pregled()).es.find((e) => e.id === r.id)).toMatchObject({ sayt: 0, greshka: expect.stringContaining('403') });
  expect((await api(`v/${r.id}/portal`, { sesiya: r.sesiya })).status).toBe(200);
  g.bezSazdavane = false;
  await budi(2);
  expect((await platforma().pregled()).es.find((e) => e.id === r.id)).toMatchObject({ sayt: 1, greshka: '' });
});

test('докато регистрацията е затворена, нов вход прави само операторът', async () => {
  const telo = { danni: danni(++broy), plan: 'mesechen', saglasen: true };
  expect((await api('registratsiya', { sesiya: await vlez(chovek()), telo, sreda: { REGISTRATSIYA: '' } })).status).toBe(403);
  expect((await api('registratsiya', { sesiya: await vlez(OPERATOR), telo, sreda: { REGISTRATSIYA: '' } })).status).toBe(200);
});

test('същата сграда не се регистрира втори път, нито без потвърждение', async () => {
  const a = await registrirai(), sesiya = await vlez(chovek());
  const pak = await api('registratsiya', { sesiya, telo: { danni: danni(a.n), plan: 'mesechen', saglasen: true } });
  expect([pak.status, pak.x.greshka]).toEqual([422, expect.stringContaining('вече е регистрирана')]);
  expect((await registrirai(chovek(), { saglasen: false })).status).toBe(422);
});

test('собственик намира входа, иска достъп и го получава от домоуправителя', async () => {
  const d = await registrirai(), imeyl = chovek(), sesiya = await vlez(imeyl);
  const { x } = await api(`es?q=${encodeURIComponent(`пробна ${d.n}`)}`, { sesiya });
  expect(x.es.map((e) => e.id)).toContain(d.id);
  expect(Object.keys(x.es[0]).sort()).toEqual(['adres', 'id', 'ime', 'upravitel']);
  expect((await api('zayavka', { sesiya, telo: { es: d.id, ime: 'Мария Иванова', obekt: 'Ап. 2', rolya: 'sobstvenik' } })).x).toEqual({ ok: true });
  expect((await api(`v/${d.id}/portal`, { sesiya })).status).toBe(403);
  expect(do_(d.imeyl).at(-1)).toContain('Заявка за достъп');
  const { zayavki: [z] } = (await api(`v/${d.id}/zayavki`, { sesiya: d.sesiya })).x;
  const r = await api(`v/${d.id}/portal`, { sesiya: d.sesiya, telo: { komanda: { tip: 'dostap', obekt: obrazets.obekti[1].id, ime: z.ime, imeyl: z.imeyl, rolya: z.rolya, ot: '2026-12-24' }, klyuch: crypto.randomUUID(), zayavka: z.id } });
  expect(r.x.greshka).toBeUndefined();
  expect(do_(imeyl).at(-1)).toContain('Достъп до');
  expect((await api(`v/${d.id}/portal`, { sesiya })).status).toBe(200);
  expect((await api(`v/${d.id}/zayavki`, { sesiya: d.sesiya })).x.zayavki).toEqual([]);
  expect((await api(`v/${d.id}/zayavki`, { sesiya })).status).toBe(403);
});

test('отказаната заявка стига до човека с причината', async () => {
  const d = await registrirai(), imeyl = chovek(), sesiya = await vlez(imeyl);
  await api('zayavka', { sesiya, telo: { es: d.id, ime: 'Петър', obekt: 'Ап. 3', rolya: 'polzvatel' } });
  const { zayavki: [z] } = (await api(`v/${d.id}/zayavki`, { sesiya: d.sesiya })).x;
  expect((await api(`v/${d.id}/zayavka`, { sesiya: d.sesiya, telo: { id: z.id, prichina: 'Няма документ' } })).x.zayavki).toEqual([]);
  expect((await api('az', { sesiya })).x.zayavki).toMatchObject([{ st: 'otkazana', prichina: 'Няма документ' }]);
});

test('парола: слага се след влизане с код, грешната не пуска', async () => {
  const imeyl = chovek(), sesiya = await vlez(imeyl), parola = 'дълга парола 12';
  expect((await api('parola', { telo: { imeyl, parola } })).status).toBe(401);
  expect((await api('novaparola', { sesiya, telo: { parola: 'къса' } })).status).toBe(422);
  expect((await api('novaparola', { sesiya, telo: { parola } })).status).toBe(200);
  expect((await api('parola', { telo: { imeyl, parola: `${parola}3` } })).status).toBe(401);
  const s = (await api('parola', { telo: { imeyl, parola } })).sesiya;
  expect((await api('az', { sesiya: s })).x).toMatchObject({ imeyl, imaParola: true });
  expect((await api('novaparola', { sesiya: s, telo: { parola: 'друга парола 34' } })).status).toBe(422); // без старата
}, 30_000);

test('операторът управлява всичко, но само със силно влизане', async () => {
  const d = await registrirai(), o = await vlez(OPERATOR);
  expect((await api('op/pregled', { sesiya: d.sesiya })).status).toBe(404);
  expect((await api('op/pregled', { sesiya: o })).x.es.map((e) => e.id)).toContain(d.id);
  expect((await api(`op/v/${d.id}/portal`, { sesiya: o })).x.s.es.ime).toBe(`ЕС Проба ${d.n}`);
  expect((await api('op/spri', { sesiya: o, telo: { id: d.id } })).status).toBe(200);
  expect((await api(`v/${d.id}/portal`, { sesiya: d.sesiya })).status).toBe(403);
  expect((await api('op/pusni', { sesiya: o, telo: { id: d.id } })).status).toBe(200);
  expect((await api(`v/${d.id}/portal`, { sesiya: d.sesiya })).status).toBe(200);
  expect((await api('op/operator', { sesiya: o, telo: { imeyl: OPERATOR, dobavi: false } })).status).toBe(422);
  await api('novaparola', { sesiya: o, telo: { parola: 'дълга парола 56' } });
  const slab = (await api('parola', { telo: { imeyl: OPERATOR, parola: 'дълга парола 56' } })).sesiya;
  expect((await api('op/pregled', { sesiya: slab })).status).toBe(403);
}, 30_000);

test('след пробния и гратисния период касата е само за четене', async () => {
  const d = await registrirai();
  const kasa = () => api(`v/${d.id}/kasa`, { sesiya: d.sesiya, telo: { komanda: { tip: 'nishto' }, klyuch: crypto.randomUUID(), ot: 0 } });
  expect((await kasa()).x.greshka).toBe('Непознато действие.');
  const { dnevnik } = (await api(`v/${d.id}/abonament`, { sesiya: d.sesiya })).x;
  vi.setSystemTime(Date.parse(dnevnik.find((z) => z.tip === 'vhod').probenDo) + 30 * 86_400_000);
  try { expect(await platforma().mozheDaZapisva(d.id)).toBe(false); } finally { vi.useRealTimers(); }
});

test('Google и Microsoft: непотвърденият имейл минава през код, чуждо връщане се отказва', async () => {
  const b = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const osnova = g.fetch;
  let otgovor;
  vi.stubGlobal('fetch', async (u, i) => (/oauth2\/v2\.0\/token|googleapis/.test(String(u)) && !String(u).includes('test-tenant') ? Response.json({ id_token: `a.${b(otgovor)}.c` }) : osnova(u, i)));
  async function mini(dostavchik, danni, { state = null } = {}) {
    const n = await api(`oauth/${dostavchik}/nachalo`), u = new URL(n.kam).searchParams;
    otgovor = { aud: u.get('client_id'), nonce: u.get('nonce'), exp: Date.now() / 1000 + 600, ...danni };
    return api(`oauth/${dostavchik}/obratno?code=x&state=${state ?? u.get('state')}`, { biskvitki: n.biskvitki });
  }
  const google = { iss: 'https://accounts.google.com', sub: '1', email: 'google@example.com', email_verified: true };
  const r = await mini('google', google);
  expect(r.kam).toBe('/profil/');
  expect((await api('az', { sesiya: r.sesiya })).x.imeyl).toBe('google@example.com');
  expect((await mini('google', google, { state: 'f'.repeat(64) })).kam).toBe('/vhod/?greshka=dostavchik');
  expect((await mini('google', { ...google, aud: 'drug' })).kam).toBe('/vhod/?greshka=dostavchik');
  const tid = '11111111-1111-4111-8111-111111111111';
  const chuzhd = { iss: `https://login.microsoftonline.com/${tid}/v2.0`, tid, oid: 'o1', email: 'firma@example.com' };
  const m = await mini('microsoft', chuzhd);
  expect([m.sesiya, m.kam]).toEqual([undefined, '/vhod/?potvardi=firma%40example.com']);
  expect((await api('vlez', { telo: { imeyl: 'firma@example.com', kod: posledenKod() }, biskvitki: m.biskvitki })).sesiya).toBeTruthy();
  expect((await mini('microsoft', chuzhd)).kam).toBe('/profil/'); // вече е свързан
});
