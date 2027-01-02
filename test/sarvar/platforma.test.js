// Регистрация на етажна собственост, сайтът ѝ, заявките, поканите, операторите и абонаментът.
import { env, exports } from 'cloudflare:workers';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import obrazets from '../../vhodove/obrazets.json';
import worker from '../../src/index.js';
import { kod } from '../../src/vtori.js';
import opis from '../../sharepoint/spisatsi.json';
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
const posledenZheton = () => g.pisma.map((p) => /#t=([0-9a-f]{64})/.exec(p.message.body.content)?.[1]).findLast(Boolean);
async function vlez(imeyl) {
  await api('vrazka', { telo: { imeyl } });
  return (await api('aktivirai', { telo: { t: posledenZheton(), usloviya: true, lichniDanni: true } })).sesiya;
}
/** Влизане на оператор: първия път включва и кода от телефона, после го въвежда. */
const tayni = new Map();
async function vlezOperator(imeyl) {
  const sesiya = await vlez(imeyl);
  if (tayni.has(imeyl)) {
    await runInDurableObject(obekt(exports, 'Registar', 'registar'), (r) => r.sql.exec('UPDATE vtori SET broyach = 0'));
    expect((await api('vtorikod', { sesiya, telo: { kod: await kod(tayni.get(imeyl), Math.floor(Date.now() / 30_000)) } })).status).toBe(200);
    return sesiya;
  }
  const { x } = await api('vtorinachalo', { sesiya, telo: {} });
  tayni.set(imeyl, x.tayna);
  expect((await api('vtoripotvardi', { sesiya, telo: { kod: await kod(x.tayna, Math.floor(Date.now() / 30_000)) } })).x.kodove).toHaveLength(8);
  return sesiya;
}
const platforma = () => obekt(exports, 'Platforma', 'platforma');
const chovek = () => `chovek${++broy}@example.com`;
const danni = (n) => ({ ...structuredClone(obrazets), es: { ...obrazets.es, ime: `ЕС Проба ${n}`, adres: `ул. Пробна ${n}, София` } });
async function registrirai(imeyl = chovek(), oshte = {}) {
  const sesiya = await vlez(imeyl), n = ++broy;
  const r = await api('registratsiya', { sesiya, telo: { danni: danni(n), plan: 'mesechen', saglasen: true, usloviya: true, dogovor: true, ...oshte } });
  return { ...r, imeyl, sesiya, n, id: r.x.id };
}
const do_ = (imeyl) => g.pisma.filter((p) => p.message.toRecipients?.some((x) => x.emailAddress.address === imeyl)).map((p) => p.message.subject);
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
  expect(g.saytove.get(sayt).size).toBe(opis.spisatsi.length);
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
  const telo = { danni: danni(++broy), plan: 'mesechen', saglasen: true, usloviya: true, dogovor: true };
  expect((await api('registratsiya', { sesiya: await vlez(chovek()), telo, sreda: { REGISTRATSIYA: '' } })).status).toBe(403);
  expect((await api('registratsiya', { sesiya: await vlezOperator(OPERATOR), telo, sreda: { REGISTRATSIYA: '' } })).status).toBe(200);
});

test('същата сграда не се регистрира втори път, нито без потвърждение', async () => {
  const a = await registrirai(), sesiya = await vlez(chovek());
  const pak = await api('registratsiya', { sesiya, telo: { danni: danni(a.n), plan: 'mesechen', saglasen: true, usloviya: true, dogovor: true } });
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

test('парола: слага се след влизане с връзка, грешната не пуска', async () => {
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
  const d = await registrirai(), o = await vlezOperator(OPERATOR);
  expect((await api('op/pregled', { sesiya: d.sesiya })).status).toBe(404);
  expect((await api('op/pregled', { sesiya: o })).x.es.map((e) => e.id)).toContain(d.id);
  expect((await api(`op/v/${d.id}/portal`, { sesiya: o })).x.s.es.ime).toBe(`ЕС Проба ${d.n}`);
  expect((await api('op/spri', { sesiya: o, telo: { id: d.id } })).status).toBe(200);
  expect((await api(`v/${d.id}/portal`, { sesiya: d.sesiya })).status).toBe(403);
  expect((await api('op/pusni', { sesiya: o, telo: { id: d.id } })).status).toBe(200);
  expect((await api(`v/${d.id}/portal`, { sesiya: d.sesiya })).status).toBe(200);
  expect((await api('op/operator', { sesiya: o, telo: { imeyl: OPERATOR, rolya: '' } })).status).toBe(422);
  await api('novaparola', { sesiya: o, telo: { parola: 'дълга парола 56' } });
  const slab = (await api('parola', { telo: { imeyl: OPERATOR, parola: 'дълга парола 56' } })).sesiya;
  expect((await api('op/pregled', { sesiya: slab })).x).toMatchObject({ kod: true }); // първо кодът от телефона
  await runInDurableObject(obekt(exports, 'Registar', 'registar'), (r) => r.sql.exec('UPDATE vtori SET broyach = 0'));
  await api('vtorikod', { sesiya: slab, telo: { kod: await kod(tayni.get(OPERATOR), Math.floor(Date.now() / 30_000)) } });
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

test('Google и Microsoft: непотвърденият имейл минава през връзка, чуждо връщане се отказва', async () => {
  const b = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const osnova = g.fetch;
  let otgovor;
  vi.stubGlobal('fetch', async (u, i) => (/oauth2\/v2\.0\/token|googleapis/.test(String(u)) && !String(u).includes('test-tenant') ? Response.json({ id_token: `a.${b(otgovor)}.c` }) : osnova(u, i)));
  async function mini(dostavchik, danni, { state = null, oshte = '' } = {}) {
    const n = await api(`oauth/${dostavchik}/nachalo${oshte}`), u = new URL(n.kam).searchParams;
    otgovor = { aud: u.get('client_id'), nonce: u.get('nonce'), exp: Date.now() / 1000 + 600, ...danni };
    return api(`oauth/${dostavchik}/obratno?code=x&state=${state ?? u.get('state')}`, { biskvitki: n.biskvitki });
  }
  const google = { iss: 'https://accounts.google.com', sub: '1', email: 'google@example.com', email_verified: true };
  const p = await mini('google', google); // нов човек: първо приема условията
  expect([p.sesiya, p.kam]).toEqual([undefined, expect.stringMatching(/^\/vhod\/#t=[0-9a-f]{64}$/)]);
  expect((await api('aktivirai', { telo: { t: p.kam.slice(9), usloviya: true, lichniDanni: true }, biskvitki: p.biskvitki })).sesiya).toBeTruthy();
  const r = await mini('google', google);
  expect(r.kam).toBe('/profil/');
  expect((await api('profil', { sesiya: r.sesiya })).x).toMatchObject({ svarzani: ['google'], sesii: [{ nachin: 'google' }, { nachin: 'google' }] });
  expect((await api('az', { sesiya: r.sesiya })).x.imeyl).toBe('google@example.com');
  expect([(await api('rezhim', { sesiya: r.sesiya })).x.vlyazal, (await api('rezhim')).x.vlyazal, (await api('rezhim', { sesiya: 'f'.repeat(64) })).x.vlyazal]).toEqual([true, false, false]); // за бутона на публичните страници
  expect((await mini('google', google, { state: 'f'.repeat(64) })).kam).toBe('/vhod/?greshka=dostavchik');
  expect((await mini('google', { ...google, aud: 'drug' })).kam).toBe('/vhod/?greshka=dostavchik');
  const tid = '11111111-1111-4111-8111-111111111111';
  const chuzhd = { iss: `https://login.microsoftonline.com/${tid}/v2.0`, tid, oid: 'o1', email: 'firma@example.com' };
  const m = await mini('microsoft', chuzhd);
  expect([m.sesiya, m.kam]).toEqual([undefined, '/vhod/?potvardi=firma%40example.com']);
  expect((await api('aktivirai', { telo: { t: posledenZheton(), usloviya: true, lichniDanni: true }, biskvitki: m.biskvitki })).sesiya).toBeTruthy();
  expect((await mini('microsoft', chuzhd)).kam).toBe('/profil/'); // вече е свързан
  // от приложението: направо обратно в него, браузърът остава невлязъл
  const klyuch = 'd4'.repeat(32), proba = await otpechatak(klyuch), otApp = (danni) => mini('google', danni, { oshte: `?prilozhenie=${proba}` });
  const a = await otApp(google);
  expect([a.sesiya, a.kam]).toEqual([undefined, expect.stringMatching(/^bulvhod:\/\/vlizane\?k=[0-9a-f]{64}$/)]);
  const vleze = (x) => api('vlezprilozhenie', { telo: { k: x.kam.slice(-64), klyuch } }), s = await vleze(a);
  expect((await api('az', { sesiya: s.sesiya })).x.imeyl).toBe('google@example.com');
  expect((await otApp({ ...google, aud: 'drug' })).kam).toBe('bulvhod://vlizane?greshka=1');
  expect((await otApp({ ...google, sub: '2', email: 'nov-app@example.com' })).kam).toMatch(new RegExp(`^/vhod/\\?prilozhenie=${proba}#t=[0-9a-f]{64}$`)); // нов човек: първо условията
  // с включен код от телефона приложението пита за него
  const { x } = await api('vtorinachalo', { sesiya: r.sesiya, telo: {} });
  expect((await api('vtoripotvardi', { sesiya: r.sesiya, telo: { kod: await kod(x.tayna, Math.floor(Date.now() / 30_000)) } })).status).toBe(200);
  const v = await vleze(await otApp(google));
  expect([v.x.kod, (await api('az', { sesiya: v.sesiya })).status, (await api('rezhim', { sesiya: v.sesiya })).x.vlyazal]).toEqual([true, 401, false]);
});

test('профил от самия телефон: приема се само пресен жетон, подписан от доставчика и издаден за нас', async () => {
  const RSA = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
  const [nash, chuzhd] = await Promise.all([1, 2].map(() => crypto.subtle.generateKey(RSA, true, ['sign', 'verify'])));
  const jwk = await crypto.subtle.exportKey('jwk', nash.publicKey), osnova = g.fetch, tid = '22222222-2222-4222-8222-222222222222';
  vi.stubGlobal('fetch', async (u, i) => (/oauth2\/v3\/certs|discovery\/v2\.0\/keys/.test(String(u)) ? Response.json({ keys: [{ ...jwk, kid: 'k1', ...(String(u).includes('microsoft') && { issuer: 'https://login.microsoftonline.com/{tenantid}/v2.0' }) }] }) : osnova(u, i)));
  const b = (x) => Buffer.from(x).toString('base64url'), sega = () => Math.floor(Date.now() / 1000);
  async function opit(dostavchik, danni, { klyuch = nash, alg = 'RS256', nonce = null, zheton = null } = {}) {
    const n = (await api('telefonnachalo', { telo: {} })).x;
    const t = `${b(JSON.stringify({ alg, kid: 'k1' }))}.${b(JSON.stringify({ aud: n[dostavchik], nonce: n.nonce, iat: sega(), exp: sega() + 600, ...danni }))}`;
    const j = zheton ?? `${t}.${b(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', klyuch.privateKey, new TextEncoder().encode(t))))}`;
    return { ...(await api('telefonvlez', { telo: { dostavchik, zheton: j, nonce: nonce ?? n.nonce } })), nonce: n.nonce, zheton: j };
  }
  const google = { iss: 'https://accounts.google.com', sub: 'tel1', email: 'telefon@example.com', email_verified: true };
  const nov = await opit('google', google); // нов човек: първо условията
  expect([nov.sesiya, nov.x.nov]).toEqual([undefined, expect.stringMatching(/^[0-9a-f]{64}$/)]);
  await api('aktivirai', { telo: { t: nov.x.nov, usloviya: true, lichniDanni: true } });
  const r = await opit('google', google);
  expect((await api('az', { sesiya: r.sesiya })).x.imeyl).toBe('telefon@example.com');
  const zle = [
    await opit('google', google, { klyuch: chuzhd }), await opit('google', google, { alg: 'none' }), await opit('google', { ...google, aud: 'drug' }), await opit('google', { ...google, iss: 'https://example.com' }),
    await opit('google', { ...google, exp: sega() - 5 }), await opit('google', { ...google, nonce: 'drug' }), await opit('google', google, { nonce: r.nonce }), await opit('google', google, { zheton: r.zheton }), await opit('google', google, { zheton: 'a.b.c' }), await opit('toString', google),
  ];
  expect(zle.map((x) => [x.status, x.sesiya])).toEqual(zle.map(() => [401, undefined]));
  // Microsoft: чужда организация без доказан имейл минава през браузъра и писмо
  const ms = { iss: `https://login.microsoftonline.com/${tid}/v2.0`, tid, oid: 'tel', email: 'telefon@example.com', nonce: 'на библиотеката' };
  expect((await opit('microsoft', ms)).x).toEqual({ brauzar: true });
  const m = await opit('microsoft', { ...ms, xms_edov: true });
  expect((await api('az', { sesiya: m.sesiya })).x.imeyl).toBe('telefon@example.com');
  const pak = [await opit('microsoft', ms, { zheton: m.zheton }), await opit('microsoft', { ...ms, iat: sega() - 3600 }), await opit('microsoft', { ...ms, tid: '33333333-3333-4333-8333-333333333333' })];
  expect(pak.map((x) => [x.status, x.sesiya])).toEqual(pak.map(() => [401, undefined]));
});

const FIRMA = { ime: 'Проба ЕООД', eik: '000000000', mol: 'Проба', adres: 'гр. Проба', imeyl: 'f@example.com', telefon: '', dds: 20, ddsNomer: 'BG000000000', osnovanie: '', smetki: [{ banka: 'Банка', iban: 'BG80BNBG96611020345678', bic: 'BNBGBGSD', titulyar: 'Проба ЕООД' }], glavna: 0, parviNomer: '0000000124', sastavitel: 'Проба' };
const PDF = Buffer.from('%PDF-1.7 проба').toString('base64');

test('фактура: издава се с номер, праща се като PDF и се вижда от домоуправителя', async () => {
  const d = await registrirai(), o = await vlezOperator(OPERATOR), op = (komanda, oshte) => api('op/abonament', { sesiya: o, telo: { komanda, ...oshte } });
  expect((await op({ tip: 'iskane', vhod: d.id })).x.greshka).toContain('данните на фирмата');
  await op({ tip: 'nastroyki', nastroyki: { tseni: { osnoven: { mesechen: 120, godishen: null } }, minimum: {}, godishni: false, edinitsa: 'obekt', probniDni: 30, dniPredi: 14, gratisniDni: 14 } });
  expect((await op({ tip: 'firma', firma: FIRMA })).status).toBe(200);
  expect((await api('tseni')).x).toMatchObject({ tseni: { osnoven: { mesechen: 120 } }, godishni: false, dds: 20 });
  expect(JSON.stringify((await api('tseni')).x)).not.toContain('BNBG');
  expect((await op({ tip: 'iskane', vhod: d.id })).x.greshka).toContain('ЕИК на етажната собственост');
  const kupuvach = { ime: 'ЕС Проба', bezEik: true, adres: 'ул. Пробна', mol: 'Проба' };
  expect((await api(`v/${d.id}/abonament`, { sesiya: d.sesiya, telo: { komanda: { tip: 'kupuvach', kupuvach } } })).status).toBe(200);
  const f = (await op({ tip: 'iskane', vhod: d.id })).x.dnevnik.at(-1);
  expect(f.faktura.nomer).toBe('0000000124');
  expect((await api('op/dokument', { sesiya: o, telo: { nomer: '0000000124', pdf: 'PGh0bWw+' } })).status).toBe(422);
  expect((await api('op/dokument', { sesiya: o, telo: { nomer: '0000000124', pdf: PDF } })).status).toBe(200);
  expect(g.pisma.at(-1).message).toMatchObject({ subject: 'Фактура 0000000124 за БулВход', toRecipients: [{ emailAddress: { address: d.imeyl } }], attachments: [{ name: 'faktura-0000000124.pdf', contentType: 'application/pdf' }] });
  expect((await api('op/pregled', { sesiya: o })).x.prateni).toEqual(['0000000124']);
  expect([(await api('op/napomni', { sesiya: o, telo: { nomer: '0000000124' } })).status, (await api('op/napomni', { sesiya: o, telo: { nomer: '0000000124' } })).status]).toEqual([200, 429]);
  await op({ tip: 'kreditno', iskane: f.nomer, prichina: 'проба' });
  expect((await api('op/dokument', { sesiya: o, telo: { nomer: '0000000125', pdf: PDF } })).status).toBe(200);
  expect(do_(d.imeyl).at(-1)).toBe('Кредитно известие 0000000125 за БулВход');
  // Пробният период се удължава с причина, която домоуправителят не вижда.
  const den = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  expect((await op({ tip: 'proben', vhod: d.id, do: den, prichina: 'тайна бележка' }, { pismo: true })).status).toBe(200);
  expect(do_(d.imeyl).at(-1)).toBe('Пробният период е удължен');
  const n = JSON.stringify((await api(`v/${d.id}/abonament`, { sesiya: d.sesiya })).x);
  expect([n.includes(den), n.includes('тайна'), n.includes(OPERATOR)]).toEqual([true, false, false]);
});

test('фактурите влизат в Cloud: номерът е от общата поредица, а без Cloud не се издава', async () => {
  const pr = [], zapisi = new Map();
  let posleden = 500, raboti = true, zaet = '';
  const CLOUD = { zapishi: async (d) => {
    if (!raboti) throw new Error('няма връзка');
    pr.push(structuredClone(d));
    if (d.nomer && d.nomer === zaet) return { greshka: 'Номерът е зает.' };
    if (!zapisi.has(d.klyuch)) { posleden = d.nomer ? Math.max(posleden, Number(d.nomer)) : Math.max(posleden + 1, Number(d.nayMalko)); zapisi.set(d.klyuch, d.nomer ?? String(posleden).padStart(10, '0')); }
    return { nomer: zapisi.get(d.klyuch) };
  } };
  await runInDurableObject(obekt(exports, 'Registar', 'registar'), (r) => r.sql.exec('DELETE FROM granitsi')); // операторът влиза много пъти в този файл
  const d = await registrirai(), o = await vlezOperator(OPERATOR), op = async (komanda) => (await api('op/abonament', { sesiya: o, telo: { komanda } })).x;
  await op({ tip: 'nastroyki', nastroyki: { tseni: { osnoven: { mesechen: 120, godishen: null } }, minimum: {}, godishni: false, edinitsa: 'obekt', probniDni: 30, dniPredi: 14, gratisniDni: 14 } });
  await op({ tip: 'firma', firma: FIRMA });
  await op({ tip: 'kupuvach', vhod: d.id, kupuvach: { ime: 'ЕС Проба', bezEik: true, adres: 'ул. Пробна', mol: 'Проба' } });
  const stara = (await op({ tip: 'iskane', vhod: d.id })).dnevnik.at(-1); // отпреди връзката с Cloud
  await runInDurableObject(platforma(), (p) => { p.env = { ...p.env, CLOUD }; });
  try {
    raboti = false;
    expect((await op({ tip: 'kreditno', iskane: stara.nomer, prichina: 'проба' })).greshka).toContain('Cloud не отговаря');
    expect((await api('op/pregled', { sesiya: o })).x).toMatchObject({ cloud: true, izvanCloud: expect.arrayContaining([{ nomer: stara.faktura.nomer, greshka: 'Cloud не отговаря.' }]) });
    raboti = true;
    const k = (await op({ tip: 'kreditno', iskane: stara.nomer, prichina: 'проба' })).dnevnik.at(-1);
    expect(k.nomer).toBe('0000000501');
    // Старата фактура влиза с номера си преди известието, което сочи към нея.
    const mineStara = pr.findIndex((x) => x.klyuch === `${d.id}|1|f`), mineK = pr.findIndex((x) => x.klyuch === `${d.id}|1|k`);
    expect(mineStara).toBeLessThan(mineK);
    expect(pr[mineStara]).toMatchObject({ nomer: stara.faktura.nomer, plateno: null });
    expect(pr[mineK]).toMatchObject({ nomer: null, kam: `${d.id}|1|f` });
    const f = (await op({ tip: 'iskane', vhod: d.id })).dnevnik.at(-1);
    expect(f.faktura.nomer).toBe('0000000502');
    const predi = pr.length;
    await op({ tip: 'plateno', iskane: f.nomer, suma: f.smetka.obshto, dataPlashtane: f.data, referentsiya: 'ПРЕВОД 7' });
    await runInDurableObject(platforma(), (p) => p.podredi());
    // Само променената фактура тръгва отново, с плащането.
    expect(pr.slice(predi).map((x) => [x.klyuch, x.nomer, x.plateno?.referentsiya])).toEqual([[`${d.id}|2|f`, '0000000502', 'ПРЕВОД 7']]);
    expect(pr.at(-1).danni.i.ot).toBe(f.ot);
    zaet = '0000000502';
    await op({ tip: 'storno', iskane: f.nomer, prichina: 'грешка' });
    expect((await api('op/cloud', { sesiya: o, telo: {} })).x.izvanCloud).toEqual([{ nomer: '0000000502', greshka: 'Номерът е зает.' }]);
    zaet = '';
    expect((await api('op/cloud', { sesiya: o, telo: {} })).x.izvanCloud).toEqual([]);
    expect(pr.at(-1).plateno).toBe(null);
  } finally { await runInDurableObject(platforma(), (p) => { const { CLOUD: _, ...e } = p.env; p.env = e; }); }
});

test('ролите на операторите се проверяват от сървъра', async () => {
  const d = await registrirai(), o = await vlezOperator(OPERATOR), hora = { schetovodstvo: chovek(), poddrazhka: chovek() }, s = {};
  for (const [rolya, imeyl] of Object.entries(hora)) {
    expect((await api('op/operator', { sesiya: o, telo: { imeyl, rolya } })).status).toBe(200);
    s[rolya] = await vlez(imeyl);
    expect((await api('op/pregled', { sesiya: s[rolya] })).x).toMatchObject({ vtori: true }); // без код от телефона няма панел
    s[rolya] = await vlezOperator(imeyl);
  }
  const st = async (rolya, pat, telo) => (await api(`op/${pat}`, { sesiya: s[rolya], telo })).status;
  const proben = { komanda: { tip: 'proben', vhod: d.id, do: new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10), prichina: 'x' } };
  expect([await st('schetovodstvo', 'pregled'), await st('schetovodstvo', 'abonament', proben), await st('poddrazhka', 'abonament', proben)]).toEqual([200, 403, 200]);
  expect([await st('schetovodstvo', `v/${d.id}/portal`), await st('poddrazhka', `v/${d.id}/portal`)]).toEqual([403, 403]);
  await api('zapitvane', { sesiya: d.sesiya, telo: { vid: 'greshka', zaglavie: 'Отчетът', tekst: 'Не се публикува', vhod: d.id, dostap: true } });
  expect(await st('poddrazhka', `v/${d.id}/portal`)).toBe(200);
  await api(`v/${d.id}/ekip`, { sesiya: d.sesiya, telo: { spri: true } });
  expect(await st('poddrazhka', `v/${d.id}/portal`)).toBe(403);
  expect([await st('poddrazhka', 'napomni', { nomer: '0000000124' }), await st('schetovodstvo', 'napomni', { nomer: '9' })]).toEqual([403, 404]);
  for (const r of ['schetovodstvo', 'poddrazhka']) expect([await st(r, 'spri', { id: d.id }), await st(r, 'operator', { imeyl: hora[r], rolya: 'admin' }), await st(r, 'abonament', { komanda: { tip: 'podarak', vhod: d.id, meseci: 1, prichina: 'x' } }), await st(r, 'abonament', { komanda: { tip: 'firma', firma: FIRMA } })]).toEqual([403, 403, 403, 403]);
  expect(await st('poddrazhka', 'abonament', { komanda: { tip: 'toString' } })).toBe(422);
  expect(await st('poddrazhka', 'belezhka', { id: d.id, tekst: 'Чака събрание' })).toBe(200);
  expect((await api(`op/vhod/${d.id}`, { sesiya: s.schetovodstvo })).x).toMatchObject({ upraviteli: [{ imeyl: d.imeyl, profil: true }], belezhki: [{ tekst: 'Чака събрание', koy: hora.poddrazhka }] });
  await api('op/operator', { sesiya: o, telo: { imeyl: hora.poddrazhka, rolya: '' } });
  expect(await st('poddrazhka', 'pregled')).toBe(404);
});

test('покана за всички без достъп прескача активните и вече поканените', async () => {
  const d = await registrirai(), hora = [chovek(), chovek()];
  for (const [i, m] of hora.entries()) await api(`v/${d.id}/portal`, { sesiya: d.sesiya, telo: { klyuch: crypto.randomUUID(), komanda: { tip: 'dostap', obekt: obrazets.obekti[i].id, ime: 'Проба Пробна', imeyl: m, rolya: 'sobstvenik', ot: '2026-12-24' } } });
  await obekt(exports, 'Registar', 'registar').sesiya(hora[0], 'vrazka');
  expect((await api(`v/${d.id}/pokanivsichki`, { sesiya: d.sesiya, telo: {} })).x).toEqual({ prateni: 0, ostavat: 0 });
  await runInDurableObject(obekt(exports, 'Registar', 'registar'), (r) => r.sql.exec('UPDATE vrazki SET do = 1 WHERE imeyl = ?', hora[1]));
  expect((await api(`v/${d.id}/pokanivsichki`, { sesiya: d.sesiya, telo: {} })).x).toEqual({ prateni: 1, ostavat: 0 });
  expect(do_(hora[1])).toHaveLength(2);
});

test('запитване: номер, срок в работно време, отговор и решаване', async () => {
  const d = await registrirai(), o = await vlezOperator(OPERATOR);
  const { x } = await api('zapitvane', { sesiya: d.sesiya, telo: { vid: 'vapros', zaglavie: 'Как се променя адрес', tekst: 'Къде е?', vhod: d.id } }), z = x.zapitvaniya[0];
  expect(z).toMatchObject({ st: 'novo', vhod: `ЕС Проба ${d.n}`, dostapDo: null });
  expect(z.srok).toBeGreaterThan(z.koga);
  expect(do_(OPERATOR).at(-1)).toContain('Как се променя адрес');
  const chuzhd = await vlez(chovek());
  expect((await api('zapitvane', { sesiya: chuzhd, telo: { n: z.n, tekst: 'Аз' } })).status).toBe(422);
  expect((await api('op/zapitvaniya', { sesiya: d.sesiya })).status).toBe(404);
  await api('op/zapitvane', { sesiya: o, telo: { n: z.n, tekst: 'От „Обекти“.' } });
  expect(do_(d.imeyl).at(-1)).toMatch(/^БА-/);
  const { zapitvaniya: [sled] } = (await api('zapitvaniya', { sesiya: d.sesiya })).x;
  expect(sled).toMatchObject({ st: 'chaka', otgovori: [{ ekip: 0 }, { ekip: 1, koy: 'БУЛАДМИН', tekst: 'От „Обекти“.' }] });
  expect('imeyl' in sled).toBe(false);
  await api('zapitvane', { sesiya: d.sesiya, telo: { n: z.n, deystvie: 'resheno' } });
  expect((await api('op/zapitvaniya', { sesiya: o })).x.zapitvaniya.find((y) => y.n === z.n).st).toBe('resheno');
});

test('кодът от телефона се иска при всяко влизане, а всеки код важи веднъж', async () => {
  const imeyl = chovek(), a = await vlez(imeyl), sega = () => Math.floor(Date.now() / 30_000);
  const { x } = await api('vtorinachalo', { sesiya: a, telo: {} });
  expect((await api('vtoripotvardi', { sesiya: a, telo: { kod: '000000' } })).status).toBe(422);
  const { kodove } = (await api('vtoripotvardi', { sesiya: a, telo: { kod: await kod(x.tayna, sega()) } })).x;
  const b = await vlez(imeyl);
  for (const p of ['az', 'profil', 'danni']) expect((await api(p, { sesiya: b })).status).toBe(401);
  expect((await api('vtorikod', { sesiya: b, telo: { kod: await kod(x.tayna, sega() - 1) } })).status).toBe(422); // по-стар от приетия
  expect((await api('vtorikod', { sesiya: b, telo: { kod: kodove[0].toLowerCase() } })).status).toBe(200);
  expect((await api('profil', { sesiya: b })).x).toMatchObject({ vtori: true, rezervni: 7 });
  const c = await vlez(imeyl);
  expect((await api('vtorikod', { sesiya: c, telo: { kod: kodove[0] } })).status).toBe(422);
  expect((await api('vtorispri', { sesiya: b, telo: { kod: kodove[1] } })).status).toBe(200);
  expect((await api('az', { sesiya: await vlez(imeyl) })).status).toBe(200);
});

test('новите резервни кодове спират старите и искат верен код', async () => {
  const imeyl = chovek(), a = await vlez(imeyl), sega = () => Math.floor(Date.now() / 30_000), { x } = await api('vtorinachalo', { sesiya: a, telo: {} });
  const { kodove } = (await api('vtoripotvardi', { sesiya: a, telo: { kod: await kod(x.tayna, sega()) } })).x;
  expect((await api('vtorirezervni', { sesiya: a, telo: { kod: '000000' } })).status).toBe(422);
  const novi = (await api('vtorirezervni', { sesiya: a, telo: { kod: kodove[0] } })).x.kodove;
  expect(novi).toHaveLength(8);
  const b = await vlez(imeyl);
  expect((await api('vtorikod', { sesiya: b, telo: { kod: kodove[1] } })).status).toBe(422);
  expect((await api('vtorikod', { sesiya: b, telo: { kod: novi[0] } })).status).toBe(200);
});

test('общото табло събира само входовете, които човекът управлява', async () => {
  const imeyl = chovek(), a = await registrirai(imeyl), b = await registrirai(imeyl);
  const { vhodove } = (await api('obshto', { sesiya: b.sesiya })).x;
  expect(vhodove.map((x) => x.id).sort()).toEqual([a.id, b.id].sort());
  expect(vhodove[0]).toMatchObject({ obekti: 3, suma: 0, signali: 0, chakat: 0, sledvashto: null });
  expect((await api('obshto', { sesiya: await vlez(chovek()) })).x.vhodove).toEqual([]);
});

test('помощниците са до границата на плана', async () => {
  const d = await registrirai(), vh = obekt(exports, 'Vhod', d.id), pravi = (k, nivo) => vh.zapishiPortal(d.imeyl, k, crypto.randomUUID(), nivo);
  for (const [i, o] of obrazets.obekti.slice(0, 2).entries()) expect(await pravi({ tip: 'dostap', obekt: o.id, ime: `Човек ${i}`, imeyl: chovek(), rolya: 'sobstvenik', ot: '2026-01-01' })).toEqual({ ok: true });
  const { s } = (await api(`v/${d.id}/portal`, { sesiya: d.sesiya })).x, [p1, p2] = s.vrazki.filter((x) => x.rolya === 'sobstvenik').map((x) => x.potrebitel);
  const pomoshtnik = (potrebitel) => ({ tip: 'pomoshtnik', potrebitel, prava: ['deklaratsii'], do: '2099-01-01' });
  expect(await pravi(pomoshtnik(p1), 'osnoven')).toEqual({ ok: true });
  expect((await pravi(pomoshtnik(p2), 'osnoven')).greshka).toContain('Разширен');
  expect(await pravi(pomoshtnik(p1), 'osnoven')).toEqual({ ok: true }); // същият човек, сменени права
  expect(await pravi(pomoshtnik(p2), 'razshiren')).toEqual({ ok: true });
});

const otpechatak = (klyuch) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(klyuch)).then((b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
test('Приложението влиза с еднократен код от браузъра', async () => {
  const m = chovek(), b = await vlez(m), klyuch = 'a1'.repeat(32), proba = await otpechatak(klyuch);
  expect((await api('prilozhenie', { telo: { proba } })).status).toBe(401); // без влязъл човек няма код
  expect((await api('prilozhenie', { sesiya: b, telo: { proba: 'къс' } })).status).toBe(422);
  const kod = async () => (await api('prilozhenie', { sesiya: b, telo: { proba } })).x.k;
  const k = await kod();
  expect((await api('vlezprilozhenie', { telo: { k, klyuch: 'b2'.repeat(32) } })).status).toBe(410); // прихванат код без ключа
  expect((await api('vlezprilozhenie', { telo: { k, klyuch } })).status).toBe(410); // и вече е изразходван
  const nov = await kod(), r = await api('vlezprilozhenie', { telo: { k: nov, klyuch } });
  expect(r.status).toBe(200);
  expect((await api('az', { sesiya: r.sesiya })).x.imeyl).toBe(m);
  expect((await api('vlezprilozhenie', { telo: { k: nov, klyuch } })).status).toBe(410);
});

test('Връзката от приложението помни откъде е тръгнала', async () => {
  const m = chovek(), proba = await otpechatak('e5'.repeat(32)), posledno = () => g.pisma.at(-1).message.body.content;
  expect((await api('vrazka', { telo: { imeyl: m, prilozhenie: proba } })).status).toBe(200);
  expect(posledno()).toMatch(new RegExp(`/vhod/\\?prilozhenie=${proba}#t=[0-9a-f]{64}`));
  await api('vrazka', { telo: { imeyl: chovek(), prilozhenie: '"><b>' } });
  expect(posledno()).toMatch(/\/vhod\/#t=[0-9a-f]{64}/);
});

test('Сесията от приложението не отваря операторския панел', async () => {
  await runInDurableObject(obekt(exports, 'Registar', 'registar'), (r) => r.sql.exec('DELETE FROM granitsi'));
  const b = await vlezOperator(OPERATOR), klyuch = 'c3'.repeat(32);
  const { k } = (await api('prilozhenie', { sesiya: b, telo: { proba: await otpechatak(klyuch) } })).x;
  const { sesiya } = await api('vlezprilozhenie', { telo: { k, klyuch } });
  expect((await api('az', { sesiya })).status).toBe(200); // вторият код вече е въведен в браузъра
  expect((await api('op/pregled', { sesiya: b })).status).toBe(200);
  expect((await api('op/pregled', { sesiya })).status).toBe(403);
});

test('справката за лични данни показва профила, входа и какво е правил екипът, само за този човек', async () => {
  const d = await registrirai(), imeyl = chovek(), sesiya = await vlez(imeyl), drug = chovek(), op = await vlezOperator(OPERATOR);
  const dostap = (m, i) => api(`v/${d.id}/portal`, { sesiya: d.sesiya, telo: { komanda: { tip: 'dostap', obekt: obrazets.obekti[i].id, ime: 'Мария Иванова', imeyl: m, rolya: 'sobstvenik', ot: '2026-12-24' }, klyuch: crypto.randomUUID() } });
  expect((await dostap(imeyl, 1)).x.greshka).toBeUndefined();
  expect((await dostap(drug, 2)).x.greshka).toBeUndefined();
  expect((await api('zapitvane', { sesiya, telo: { vid: 'vapros', zaglavie: 'Въпрос', tekst: 'Как да сменя името си?' } })).status).toBe(200);
  expect((await api(`op/v/${d.id}/az`, { sesiya: op })).status).toBe(200);

  const r = await exports.LichniDanni.obrabotvane({ profil: 'x', imeyl: imeyl.toUpperCase() });
  expect([r.nameren, r.nepalno]).toEqual([true, []]);
  expect(r.zapisi).toContainEqual(expect.objectContaining({ kakvo: 'Съобщение до екипа', ekip: false, kade: expect.stringMatching(/^Запитване БА-/) }));
  expect(r.danni.map((x) => x.ime)).toEqual(expect.arrayContaining(['Профил в БулВход', `Вход ЕС Проба ${d.n}`]));
  expect(r.danni.find((x) => x.ime.startsWith('Вход')).redove).toContainEqual(['Ап. 2', 'Собственик, от 2026-12-24']);
  expect(r.zapisi).toContainEqual(expect.objectContaining({ kade: `ЕС Проба ${d.n}`, koy: OPERATOR, kakvo: 'Отвори входа без разрешение от домоуправителя', ekip: true }));
  expect(r.zapisi).toContainEqual(expect.objectContaining({ kakvo: 'Даден достъп до обект, Ап. 2', ekip: false }));
  expect(JSON.stringify(r)).not.toMatch(new RegExp(`${drug}|Ап\\. 3|parola":|tayna`));
  expect((await exports.LichniDanni.obrabotvane({ imeyl: 'nyama@example.com' })).nameren).toBe(false);
  expect((await api('lichnidanni', { sesiya: op })).status).toBe(404);
});

test('известие за промяна: условията за всеки с профил, договорът само за приелия го', async () => {
  const d = await registrirai(), imeyl = chovek();
  await vlez(imeyl);
  const r = await exports.LichniDanni.poluchateli(['bulvhod/usloviya', 'bulvhod/dogovor', 'cloud/usloviya']);
  expect(r.find((x) => x.imeyl === imeyl)?.dok).toEqual(['bulvhod/usloviya']);
  expect(r.filter((x) => x.dok.includes('bulvhod/dogovor')).length).toBeGreaterThan(0);
  expect(Object.keys(r[0]).sort()).toEqual(['dok', 'ime', 'imeyl']);
  expect(await exports.LichniDanni.poluchateli(['cloud/usloviya'])).toEqual([]);
  expect(d.id).toBeTruthy();
});
