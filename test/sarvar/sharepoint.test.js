import { exports } from 'cloudflare:workers';
import { evictDurableObject, runDurableObjectAlarm } from 'cloudflare:test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import obrazets from '../../vhodove/obrazets.json';
import { graph } from './graph.js';

const UPRAVITEL = 'upravitel@example.com', KASIER = 'kasier@example.com';
let g, broyach = 0, id, sayt, v;
beforeEach(() => {
  g = graph();
  vi.stubGlobal('fetch', g.fetch);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  id = `vhod-${++broyach}`;
  sayt = `primer.sharepoint.com,${crypto.randomUUID()},${crypto.randomUUID()}`;
  g.nov(sayt);
  v = obekt(exports, 'Vhod', id);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const admin = async (telo, klyuch = 'test-admin') => {
  const r = await exports.default.fetch('https://bulvhod.test/api/admin/vhod', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${klyuch}` }, body: JSON.stringify(telo) });
  return { status: r.status, x: await r.json() };
};
const nov = () => admin({ id, sayt, danni: obrazets });
const plati = (suma = 500, klyuch = crypto.randomUUID()) => v.zapishiKasa(KASIER, { tip: 'plashtane', obekt: '3', suma, myasto: 'kasa' }, klyuch, 0);
const redove = (ime) => g.redove(sayt, ime).map((x) => x.fields);

test('нов вход започва от файла и се записва в своя сайт', async () => {
  expect((await admin({ id, sayt, danni: obrazets }, 'greshen')).status).toBe(404);
  const r = await nov();
  expect(r).toEqual({ status: 200, x: { ok: true, nov: true, chakat: 0 } });
  expect(redove('Обекти').map((x) => x.Title)).toEqual(['Ап. 1', 'Ап. 2', 'Ап. 3']);
  expect(redove('Лица').map((x) => x.Imeyl)).toEqual([UPRAVITEL, KASIER]);
  expect(redove('Начисления')).toMatchObject([{ Obekt: 'Ап. 3', Suma: 15, Plateno: 0 }]);
  expect((await v.koy(KASIER)).kasa).toBe('kasier');
});

test('всяка етажна собственост е в отделен сайт', async () => {
  await nov();
  expect((await admin({ id: `${id}-b`, sayt, danni: obrazets })).status).toBe(422);
  const drug = `primer.sharepoint.com,${crypto.randomUUID()},${crypto.randomUUID()}`;
  g.nov(drug);
  expect((await admin({ id, sayt: drug, danni: obrazets })).status).toBe(422);
  expect(g.redove(drug, 'Вход')).toHaveLength(0);
});

test('грешен файл не записва нищо', async () => {
  const losh = structuredClone(obrazets);
  losh.obekti[0].idealni = '30';
  const r = await admin({ id, sayt, danni: losh });
  expect(r.status).toBe(422);
  expect(r.x.greshka).toContain("90,000%");
  expect(redove('Вход')).toHaveLength(0);
});

test('плащането стига до SharePoint и се вижда след ново зареждане', async () => {
  await nov();
  const { zapis } = await plati();
  expect(redove('Плащания')).toMatchObject([{ Klyuch: String(zapis.nomer), Suma: 5, Poddrazhka: 5, Zapisal: 'Име Примерно Две' }]);
  expect(redove('Начисления')).toMatchObject([{ Suma: 15, Plateno: 5 }]);
  const predi = await v.kasa(KASIER);
  await evictDurableObject(v);
  expect(await v.kasa(KASIER)).toEqual(predi);
});

test('когато SharePoint спре, плащането е прието и се прехвърля после', async () => {
  await nov();
  g.spryan = true;
  const a = await plati(300), b = await plati(200);
  expect([a.zapis.nomer, b.zapis.nomer]).toEqual([1, 2]);
  expect(b.chakat).toBeGreaterThan(0);
  expect(redove('Плащания')).toHaveLength(0);
  await evictDurableObject(v); // рестарт, докато SharePoint не работи
  expect((await v.kasa(KASIER)).status).toBe(503);
  g.spryan = false;
  expect((await v.kasa(KASIER)).dnevnik).toHaveLength(3); // чакащото се вижда и преди прехвърлянето
  expect(await runDurableObjectAlarm(v)).toBe(true);
  expect((await v.kasa(KASIER)).chakat).toBe(0);
  expect(redove('Плащания').map((x) => x.Suma)).toEqual([3, 2]);
  expect(redove('Начисления')).toMatchObject([{ Plateno: 5 }]);
});

test('изгубен отговор не прави втори ред', async () => {
  await nov();
  g.izgubiOtgovor = 1;
  const klyuch = crypto.randomUUID();
  const a = await plati(500, klyuch);
  expect(a.chakat).toBeGreaterThan(0);
  expect((await plati(500, klyuch)).zapis).toEqual(a.zapis);
  await runDurableObjectAlarm(v);
  expect((await v.kasa(KASIER)).chakat).toBe(0);
  expect(redove('Плащания')).toHaveLength(1);
  expect(redove('Дневник на касата')).toHaveLength(2);
});

test('ограничаване от SharePoint се изчаква', async () => {
  await nov();
  g.ogranichi = 2;
  expect((await plati()).chakat).toBe(0);
});

test('отказан ред остава в опашката и се вижда, че чака', async () => {
  await nov();
  g.otkazhiRed = 'Плащания';
  expect((await plati()).chakat).toBeGreaterThan(0);
  g.otkazhiRed = null;
  await runDurableObjectAlarm(v);
  expect((await v.kasa(KASIER)).chakat).toBe(0);
});

test('изтрит ред от дневника спира входа, вместо да смени салдата', async () => {
  await nov();
  await plati(100); await plati(200);
  g.redove(sayt, 'Дневник на касата').splice(1, 1);
  await evictDurableObject(v);
  expect((await v.kasa(KASIER)).greshka).toBeTruthy();
});

test('дълъг текст се скъсява в колоната, но целият е в записа', async () => {
  await nov();
  const dostavchik = 'Д'.repeat(400);
  await v.zapishiKasa(KASIER, { tip: 'razhod', fond: 'poddrazhka', vid: 'II.1', suma: 100, dostavchik, dokument: 'Фактура 1' }, crypto.randomUUID(), 0);
  expect((await v.kasa(KASIER)).chakat).toBe(0);
  await evictDurableObject(v);
  expect((await v.kasa(KASIER)).dnevnik.at(-1).dostavchik).toBe(dostavchik);
});

test('в Cloudflare не остават данни на входа след прехвърлянето', async () => {
  await nov();
  await plati();
  const { runInDurableObject } = await import('cloudflare:test');
  const t = await runInDurableObject(v, (_, st) => JSON.stringify(['klyuchove', 'nastroyki', 'opashka', 'kasa', 'portal'].map((x) => st.storage.sql.exec(`SELECT * FROM ${x}`).toArray())));
  expect(t).not.toContain('Примерно');
});
