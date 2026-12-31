// Сградите от кадастъра: внасяне, търсене и достъп.
import { env, exports } from 'cloudflare:workers';
import { expect, test } from 'vitest';
import { obekt } from '../../src/obekti.js';
import worker from '../../src/index.js';

async function api(pat, { telo, sesiya, klyuch } = {}) {
  const r = await worker.fetch(new Request(`https://bulvhod.test/api/${pat}`, { method: telo ? 'POST' : 'GET', headers: { ...(telo && { 'Content-Type': 'application/json' }), ...(klyuch && { Authorization: `Bearer ${klyuch}` }), Cookie: `sesiya=${sesiya}` }, body: telo && JSON.stringify(telo) }), { ...env, PRIMER: '' }, { exports, waitUntil() {} });
  return { status: r.status, x: await r.json() };
}
const vnesi = (telo) => api('admin/kadastar', { klyuch: 'test-admin', telo: { ekatte: '00001', ...telo } });
const sgr = (n, x = {}) => ({ id: `00001.1.${n}.1`, adres: `гр. Примерград, ул. Примерна № ${n}`, tarsene: ` ул примерна ${n} 00001 1 ${n} 1 `, vhodove: ['А', 'Б'], etazhi: 3, vid: 'Жилищна сграда', lat: 42 + n / 1000, lng: 25, kontur: [[[42, 25], [42, 25.1], [42.1, 25]]], obekti: [[1, 'Ап. 1', 1, 50, 'жилище', 'А', 0], [2, 'Ап. 2', 1, 50, 'жилище', 'Б', 0]], ...x });
const kray = { ime: 'гр. Примерград', obshtina: 'Примерна', kam: '2026-12-12', lat: 42, lng: 25 };

test('кадастърът се внася наведнъж, търси се и се вижда само след влизане', async () => {
  const registar = obekt(exports, 'Registar', 'registar'), { token: sesiya } = await registar.sesiya('kad@example.com', 'vrazka');
  await registar.priemi('kad@example.com', ['usloviya']);
  expect((await api('admin/kadastar', { klyuch: 'greshen', telo: { ekatte: '00001', seans: 'seans-0001', partida: 0, redove: [] } })).status).toBe(404);
  await vnesi({ seans: 'seans-0001', partida: 0, redove: [sgr(8)] });
  expect((await api('kadastar/00001?q=8', { sesiya })).status).toBe(404); // още не е завършено
  await vnesi({ seans: 'seans-0001', partida: 1, redove: [sgr(18), sgr(80)] });
  await vnesi({ seans: 'seans-0001', partida: 1, redove: [sgr(18), sgr(80)] }); // изгубен отговор, същата партида пак
  expect((await vnesi({ seans: 'seans-0001', broy: 4, ...kray })).status).toBe(409);
  expect((await vnesi({ seans: 'seans-0001', broy: 3, ...kray })).x).toEqual({ ok: true, broy: 3 });

  expect((await vnesi({ seans: 'seans-0001', q: '00001.1.8.1' })).x.sgradi).toHaveLength(1);
  expect((await api('kadastar')).status).toBe(401);
  expect((await api('kadastar', { sesiya })).x.naseleni).toMatchObject([{ ekatte: '00001', broy: 3 }]);
  const tarsi = async (q) => (await api(`kadastar/00001?q=${encodeURIComponent(q)}`, { sesiya })).x.sgradi.map((s) => s.id);
  expect(await tarsi('ул. „Прим“ 8, вх. Б')).toEqual(['00001.1.8.1']);
  expect(await tarsi('Примерна')).toHaveLength(3);
  expect(await tarsi('00001.1.18')).toEqual(['00001.1.18.1']);
  expect(await tarsi('%')).toEqual([]);
  expect(await tarsi('Примерна 1')).toEqual([]); // 1 е само в идентификатора
  expect((await api('kadastar/00001?karta=42.01,24.9,42.05,25.1', { sesiya })).x.sgradi.map((s) => s.id)).toEqual(['00001.1.18.1']);
  expect((await api('kadastar/00001/00001.1.8.1', { sesiya })).x.obekti).toHaveLength(2);
  expect((await api('kadastar/00001/00001.1.9.1', { sesiya })).status).toBe(404);
  expect((await api('kadastar/99999?q=8', { sesiya })).status).toBe(404);

  await vnesi({ ekatte: '00002', seans: 'seans-0009', partida: 0, redove: [sgr(1, { adres: 'а', tarsene: ' район витоша бл 1 ул мир 2 ' }), sgr(2, { adres: 'б', tarsene: ' бул витоша 1 ' }), sgr(3, { adres: 'в', tarsene: ' жк младост1 бл 5 ' })] });
  await vnesi({ ekatte: '00002', seans: 'seans-0009', broy: 3, ...kray });
  const drugade = async (q) => (await api(`kadastar/00002?q=${encodeURIComponent(q)}`, { sesiya })).x.sgradi.map((s) => s.adres);
  expect(await drugade('бул. Витоша 1')).toEqual(['б', 'а']);
  expect(await drugade('ж.к. „Младост-1“, бл.5')).toEqual(['в']);

  // Много сгради в изгледа: вместо част от тях, броят на всички.
  await vnesi({ ekatte: '00003', seans: 'seans-0010', partida: 0, redove: Array.from({ length: 400 }, (_, i) => sgr(i + 1, { lat: 42 + (i % 20) / 100, lng: 25 + Math.floor(i / 20) / 100 })) });
  await vnesi({ ekatte: '00003', seans: 'seans-0010', broy: 400, ...kray });
  const kv = async (k) => (await api(`kadastar/00003?karta=${k}`, { sesiya })).x, tsyal = await kv('41.9,24.9,42.3,25.3');
  expect([tsyal.sgradi, tsyal.grupi.reduce((a, g) => a + g[2], 0)]).toEqual([[], 400]);
  expect(await kv('41.995,24.995,42.015,25.015')).toMatchObject({ sgradi: { length: 4 } });

  // Нова версия заменя старата; прекъснато внасяне не я разваля.
  await vnesi({ seans: 'seans-0002', partida: 0, redove: [sgr(9)] });
  expect(await tarsi('Примерна')).toHaveLength(3);
  await vnesi({ seans: 'seans-0003', partida: 0, redove: [sgr(10)] });
  expect((await vnesi({ seans: 'seans-0002', broy: 1, ...kray })).status).toBe(409);
  await vnesi({ seans: 'seans-0003', broy: 1, ...kray });
  expect(await tarsi('Примерна')).toEqual(['00001.1.10.1']);
});
