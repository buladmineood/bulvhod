// Модулите през сървъра: сигнал с файл, стикер, тайна анкета, напомняния и пренасяне в SharePoint.
import { env, exports } from 'cloudflare:workers';
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import obrazets from '../../vhodove/obrazets.json';
import worker from '../../src/index.js';
import { graph } from './graph.js';

let g, broy = 0;
beforeEach(() => { g = graph(); vi.stubGlobal('fetch', g.fetch); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

async function zayavka(pat, { telo, sesiya, headers = {} } = {}) {
  const chakat = [];
  const r = await worker.fetch(new Request(`https://bulvhod.test/api/${pat}`, { method: telo ? 'POST' : 'GET', headers: { ...(telo && { 'Content-Type': 'application/json' }), ...(sesiya && { Cookie: `sesiya=${sesiya}` }), ...headers }, body: telo instanceof Uint8Array ? telo : telo && JSON.stringify(telo) }), { ...env, PRIMER: '' }, { exports, waitUntil: (p) => chakat.push(p) });
  await Promise.all(chakat);
  return r;
}
const api = async (...x) => { const r = await zayavka(...x); return { status: r.status, x: await r.json(), sesiya: r.headers.getSetCookie().map((b) => /^sesiya=(\w+)/.exec(b)?.[1]).find(Boolean) }; };
async function vlez(imeyl) {
  await api('vrazka', { telo: { imeyl } });
  const t = g.pisma.map((p) => /#t=([0-9a-f]{64})/.exec(p.message.body.content)?.[1]).findLast(Boolean);
  return (await api('aktivirai', { telo: { t, usloviya: true, lichniDanni: true } })).sesiya;
}
/** Вход с домоуправител `d`, собственик `s` на Ап. 1 и съсед `n` на Ап. 2. */
async function vhod({ sayt = true } = {}) {
  const n = ++broy, imeyli = { d: `dom${n}@example.com`, s: `sob${n}@example.com`, n: `sas${n}@example.com` }, x = { imeyli };
  x.d = await vlez(imeyli.d);
  const danni = { ...structuredClone(obrazets), es: { ...obrazets.es, ime: `ЕС Модули ${n}`, adres: `ул. Модулна ${n}` } };
  ({ x: { id: x.id } } = await api('registratsiya', { sesiya: x.d, telo: { danni, plan: 'mesechen', nivo: 'razshiren', saglasen: true, usloviya: true, dogovor: true } }));
  x.v = obekt(exports, 'Vhod', x.id);
  if (sayt) { x.sayt = `test.sharepoint.com,${crypto.randomUUID()},${crypto.randomUUID()}`; g.nov(x.sayt); await x.v.svarzhi(x.sayt, null); }
  x.zapis = (koy, kakvo, komanda, klyuch = crypto.randomUUID()) => api(`v/${x.id}/${kakvo}`, { sesiya: x[koy], telo: { komanda, klyuch, ot: 0 } });
  for (const [i, k] of ['s', 'n'].entries()) { await x.zapis('d', 'portal', { tip: 'dostap', obekt: obrazets.obekti[i].id, ime: `Човек Пробен ${k}`, imeyl: imeyli[k], rolya: 'sobstvenik', ot: '2026-12-01' }); x[k] = await vlez(imeyli[k]); }
  x.moduli = async (koy) => (await api(`v/${x.id}/moduli`, { sesiya: x[koy] })).x;
  x.do = (m) => g.pisma.filter((p) => [...(p.message.toRecipients ?? []), ...(p.message.bccRecipients ?? [])].some((y) => y.emailAddress.address === m)).map((p) => p.message.subject);
  x.kachi = (koy, b, ime = 'снимка.jpg') => api(`v/${x.id}/fayl`, { sesiya: x[koy], telo: b, headers: { 'Content-Type': 'application/octet-stream', 'X-BulVhod': '1', 'X-Ime': encodeURIComponent(ime) } });
  return x;
}
const JPG = (n = 2000) => { const b = new Uint8Array(n).fill(7); b.set([0xff, 0xd8, 0xff]); return b; };

test('сигнал със снимка: домоуправителят получава писмо, съседът не вижда файла', async () => {
  const x = await vhod();
  expect((await x.kachi('s', new Uint8Array([60, 104, 116, 109]))).status).toBe(422);
  const f = (await x.kachi('s', JPG(1_700_000))).x;
  expect((await zayavka(`v/${x.id}/fayl?id=${f.id}`, { sesiya: x.s })).status).toBe(404); // още не е към запис
  expect((await x.zapis('n', 'moduli', { tip: 'signal_nov', opisanie: 'Чужд файл', faylove: [f] })).status).toBe(422);
  const klyuch = crypto.randomUUID(), k = { tip: 'signal_nov', opisanie: 'Теч в мазето', vidim: true, faylove: [f] };
  const r = await x.zapis('s', 'moduli', k, klyuch);
  expect(r.x.signali).toMatchObject([{ moy: true, dok: expect.stringMatching(/^ВХ-\d{4}-001$/) }]);
  expect(x.do(x.imeyli.d).filter((t) => t.startsWith('Нов сигнал'))).toHaveLength(1);
  await x.zapis('s', 'moduli', k, klyuch);
  expect(x.do(x.imeyli.d).filter((t) => t.startsWith('Нов сигнал'))).toHaveLength(1); // повторената заявка не праща пак
  const [ime] = [...g.faylove.keys()];
  expect(ime).toContain(f.id);
  const otg = await zayavka(`v/${x.id}/fayl?id=${f.id}`, { sesiya: x.d });
  expect([otg.status, otg.headers.get('Content-Type'), (await otg.arrayBuffer()).byteLength]).toEqual([200, 'image/jpeg', 1_700_000]);
  expect((await zayavka(`v/${x.id}/fayl?id=${f.id}`, { sesiya: x.n })).status).toBe(404);
  expect((await x.moduli('n')).signali[0]).toMatchObject({ faylove: [], hod: [] });
  expect(g.redove(x.sayt, 'Дневник на модулите')).toHaveLength(1);
  await evictDurableObject(x.v);
  expect((await x.moduli('d')).signali).toHaveLength(1);
});

test('стар сайт без новия списък го получава сам', async () => {
  const x = await vhod();
  g.saytove.get(x.sayt).delete('Дневник на модулите');
  await evictDurableObject(x.v);
  expect((await x.moduli('d')).signali).toEqual([]);
  expect(g.saytove.get(x.sayt).has('Дневник на модулите')).toBe(true);
});

test('стикерът приема сигнал без профил и не показва данни за входа', async () => {
  const x = await vhod();
  const { kod } = (await x.zapis('d', 'moduli', { tip: 'myasto_novo', ime: 'Асансьор', chesti: ['Не тръгва'] })).x.mesta[0];
  const s = await api(`stikar/${x.id}/${kod}`);
  expect(Object.keys(s.x).sort()).toEqual(['chesti', 'myasto', 'otvoreni', 'vhod']);
  expect((await api(`stikar/${x.id}/abcdefghjk`)).status).toBe(404);
  expect((await api(`stikar/${x.id}/${kod}`, { telo: { opisanie: 'Спря', ime: '', telefon: '1' } })).status).toBe(422);
  expect((await api(`stikar/${x.id}/${kod}`, { telo: { opisanie: 'Спря', ime: 'Гост', telefon: '0888' } })).x).toMatchObject({ ok: true });
  expect((await x.moduli('d')).signali[0].gost).toEqual({ ime: 'Гост', telefon: '0888' });
  expect('kod' in (await x.moduli('s')).mesta[0]).toBe(false);
});

test('тайна анкета: изборът не е в SharePoint, резултатът се записва след края', async () => {
  const x = await vhod(), utre = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await x.zapis('d', 'moduli', { tip: 'anketa_nova', vapros: 'Цвят?', otgovori: ['Сиво', 'Крем'], pravo: 'obekt', tayna: true, data: utre, chas: '20:00', vizhda: 'kray', otkrivane: true, kray: true });
  expect(x.do(x.imeyli.s).at(-1)).toBe('Анкета: Цвят?');
  const pismo = g.pisma.at(-1).message;
  expect(pismo.toRecipients).toBeUndefined(); // адресите са скрити един от друг
  await x.zapis('s', 'moduli', { tip: 'anketa_glas', id: 1, za: obrazets.obekti[0].id, otgovor: 1 });
  expect(g.redove(x.sayt, 'Дневник на модулите').at(-1).fields.Zapis).not.toContain('otgovor');
  expect((await x.moduli('s')).ankety[0]).toMatchObject({ broy: null, glasuvali: 1 });
  await x.zapis('d', 'moduli', { tip: 'anketa_zatvori', id: 1 });
  expect(await runDurableObjectAlarm(x.v)).toBe(true);
  expect((await x.moduli('n')).ankety[0]).toMatchObject({ broy: [0, 1], rezultat: [0, 1] });
  expect((await api('izvestiya', { sesiya: x.n })).x.spisak[0].zaglavie).toBe('Резултат от анкетата: Цвят?'); // будилникът е с локалната среда и писмото само се отбелязва
  expect(await runInDurableObject(x.v, (_, s) => s.storage.sql.exec("SELECT count(*) AS n FROM klyuchove WHERE rezultat LIKE '%otgovor%'").one().n)).toBe(0);
});

test('предпочитанията спират писмата, телефонът се почуква без текст', async () => {
  const x = await vhod();
  expect((await api('telefon', { sesiya: x.d, telo: { kraj: 'https://drug.example/x' } })).status).toBe(422);
  for (const kraj of ['https://fcm.googleapis.com/fcm/send/a', 'https://fcm.googleapis.com/fcm/send/mahnat']) await api('telefon', { sesiya: x.d, telo: { kraj } });
  await api('predpochitaniya', { sesiya: x.d, telo: { poshta: { signali: false } } });
  const predi = g.pisma.length;
  await x.zapis('s', 'moduli', { tip: 'signal_nov', opisanie: 'Не свети' });
  expect(g.pisma).toHaveLength(predi);
  expect(g.telefoni).toHaveLength(2);
  expect(g.telefoni[0].body).toBeUndefined();
  expect(g.telefoni[0].headers.Authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
  expect((await api('profil', { sesiya: x.d })).x.telefoni).toHaveLength(1); // махнатият е изтрит
  expect((await api('izvestiya', { sesiya: x.d })).x).toMatchObject({ novi: 1, spisak: [{ zaglavie: 'Нов сигнал: Не свети', kam: 'signali/1' }] });
  await api('izvestiya', { sesiya: x.d, telo: {} });
  expect((await api('izvestiya', { sesiya: x.d })).x.novi).toBe(0);
});

test('декларацията влиза в деловодството, документът за задълженията се проверява по код', async () => {
  const x = await vhod();
  const o = obrazets.obekti[0];
  const danni = { povod: 'pridobivane', vid: 'chovek', ime: 'Човек Пробен Първи', sobstveno: 'Човек', bashtino: 'Пробен', familno: 'Първи', plosht: '60', prednaznachenie: 'жилище', idealni: o.idealni, ot: '2026-12-01', zhivee: true, verno: true, domakinstvo: [] };
  expect((await x.zapis('s', 'portal', { tip: 'deklaratsiya', obekt: o.id, danni })).status).toBe(200);
  expect((await x.moduli('d')).dokumenti).toMatchObject([{ tip: 'dok_avto', posoka: 'vh', ot: 'Човек Пробен s' }]);
  const m = (await x.zapis('d', 'moduli', { tip: 'lipsa_nov', obekt: o.id, chovek: (await x.moduli('s')).iskaniya[0]?.chovek, ime: 'Човек Пробен Първи' })).x;
  expect((await api(`spravka/${x.id}/${m.spravki[0].kod}`)).x).toMatchObject({ nomer: m.spravki[0].nomer, suma: 0, anuliran: false });
  expect((await api(`spravka/${x.id}/abcdefghjkmn`)).status).toBe(404);
});
