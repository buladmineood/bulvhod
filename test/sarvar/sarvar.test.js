// Какво пуска и какво спира сървърът. Работи в истинската среда на Workers, с примерния вход.
import { exports } from 'cloudflare:workers';
import { beforeEach, expect, test, vi } from 'vitest';
import { obekt } from '../../src/obekti.js';
import { sastoyanie } from '../../public/kasa/src/dnevnik.js';

const URL_ = 'https://bulvhod.test';
const MARIA = 'maria@example.com', IVAN = 'ivan@example.com', ELENA = 'elena@example.com', PETAR = 'petar@example.com', ANNA = 'anna@example.com', GEORGI = 'georgi@example.com';

async function api(pat, { telo, sesiya, headers = {} } = {}) {
  const r = await exports.default.fetch(`${URL_}/api/${pat}`, {
    method: telo === undefined ? 'GET' : 'POST',
    headers: { ...(telo !== undefined && { 'Content-Type': 'application/json' }), ...(sesiya && { Cookie: `sesiya=${sesiya}` }), ...headers },
    body: telo === undefined ? undefined : JSON.stringify(telo),
  });
  return { status: r.status, x: await r.json(), biskvitka: r.headers.get('Set-Cookie') };
}
async function vlez(imeyl) {
  const { x } = await api('vrazka', { telo: { imeyl } });
  const r = await api('aktivirai', { telo: { t: x.t } });
  expect(r.status).toBe(200);
  return /sesiya=(\w+)/.exec(r.biskvitka)[1];
}
const zapishi = (sesiya, kakvo, komanda, klyuch = crypto.randomUUID()) => api(`v/primer/${kakvo}`, { sesiya, telo: { komanda, klyuch, ot: 0 } });
const plashtane = { tip: 'plashtane', obekt: '7', suma: 1000, myasto: 'smetka_poddrazhka' };

// Едно пълнене на примера и по една сесия на човек; връзките са ограничени на час.
const sesii = {};
const kato = async (m) => (sesii[m] ??= await vlez(m));
beforeEach(async () => { await api('v/primer/otnachalo', { sesiya: await kato(IVAN), telo: {} }); });

test('без сесия няма данни', async () => {
  for (const p of ['az', 'v/primer/portal', 'v/primer/kasa']) expect((await api(p)).status).toBe(401);
  expect((await api('az', { sesiya: 'a'.repeat(64) })).status).toBe(401);
});

test('връзката важи веднъж, а поглеждането не я изразходва', async () => {
  const { x } = await api('vrazka', { telo: { imeyl: 'nyakoy@example.com' } });
  for (let i = 0; i < 2; i++) expect((await api('vizhvrazka', { telo: { t: x.t } })).x).toMatchObject({ imeyl: 'nyakoy@example.com', vid: 'aktivirane', vazhi: true, imaParola: false });
  const { biskvitka } = await api('aktivirai', { telo: { t: x.t } });
  for (const t of ['HttpOnly', 'Secure', 'SameSite=Lax']) expect(biskvitka).toContain(t);
  expect((await api('aktivirai', { telo: { t: x.t } })).status).toBe(410);
  expect((await api('vizhvrazka', { telo: { t: x.t } })).x).toEqual({ nyama: true });
  const sesiya = /sesiya=(\w+)/.exec(biskvitka)[1];
  expect((await api('az', { sesiya })).x).toMatchObject({ vhodove: [], operator: false });
  expect((await api('v/primer/portal', { sesiya })).status).toBe(403);
});

test('връзките за един имейл са най-много пет на час', async () => {
  const r = obekt(exports, 'Registar', 'granitsa'), k = [];
  for (let i = 0; i < 6; i++) k.push(await r.novaVrazka('a@example.com'));
  expect(k.map(Boolean)).toEqual([true, true, true, true, true, false]);
});

test('след използване спират и по-старите писма, а паролата се слага направо', async () => {
  const imeyl = 'parola@example.com', t = [];
  for (let i = 0; i < 2; i++) t.push((await api('vrazka', { telo: { imeyl } })).x.t);
  expect((await api('aktivirai', { telo: { t: t[1], parola: 'къса' } })).status).toBe(422); // връзката остава
  expect((await api('aktivirai', { telo: { t: t[1], parola: 'дълга парола 12' } })).status).toBe(200);
  expect((await api('aktivirai', { telo: { t: t[0] } })).status).toBe(410);
  expect((await api('parola', { telo: { imeyl, parola: 'дълга парола 12' } })).status).toBe(200);
}, 30_000);

test('чужд сайт не може да записва', async () => {
  const sesiya = await kato(GEORGI);
  const telo = { komanda: plashtane, klyuch: crypto.randomUUID() };
  expect((await api('v/primer/kasa', { sesiya, telo, headers: { Origin: 'https://drug.example' } })).status).toBe(403);
  expect((await api('v/primer/kasa', { sesiya, telo, headers: { 'Content-Type': 'text/plain' } })).status).toBe(403);
});

test('собственикът получава само своите обекти и декларации', async () => {
  const { x } = await api('v/primer/portal', { sesiya: await kato(MARIA) });
  expect(x.s.vrazki.every((v) => v.potrebitel === 'u1')).toBe(true);
  expect(x.s.deklaratsii.map((d) => d.podal)).toEqual(['u1']);
  expect(x.s.hora.map((p) => p.id)).toEqual(['u1']);
  expect(x.s.obekti.filter((o) => o.ime).map((o) => o.id)).toEqual(['3', '10']);
  expect(Object.keys(x.dalgove)).toEqual(['3', '10']);
  const t = JSON.stringify(x);
  expect(t).not.toContain('Чернова'); // домакинството на съседа
  expect(t).not.toContain(ELENA); // контрольорът не е съгласен имейлът да се вижда
  expect((await api('v/primer/kasa', { sesiya: await kato(MARIA) })).status).toBe(403);
});

test('живущият вижда разходите и публикуваните отчети, но не и чакащите и чуждите задължения', async () => {
  const sesiya = await kato(MARIA), { pari, vKasata } = (await api('v/primer/portal', { sesiya })).x;
  expect(vKasata).toBe(null);
  expect(Object.keys(pari.zadalzheniya)).toEqual(['3', '10']);
  const { dnevnik } = (await api('v/primer/kasa', { sesiya: await kato(IVAN) })).x, s = sastoyanie(dnevnik);
  expect([...s.razhodi.values()].some((r) => r.st === 'chaka')).toBe(true);
  expect(pari.razhodi.map((r) => r.id).sort((a, b) => a - b)).toEqual([...s.razhodi.values()].filter((r) => ['odobren', 'platen'].includes(r.st)).map((r) => r.id));
  expect(pari.razhodi.every((r) => !('koy' in r) && !('reshil' in r))).toBe(true);
  const [o] = pari.otcheti;
  const { x } = await api(`v/primer/otchet?period=${o.period}`, { sesiya });
  expect(x.otchet.obshtoRazhodi).toBe(Object.values(x.otchet.razhodi).reduce((a, b) => a + b, 0));
  expect(x.otchet.plateni).toBeUndefined();
  expect((await api('v/primer/otchet?period=2026-12', { sesiya })).status).toBe(404);
  expect((await api(`v/primer/otchet?period=${o.period}`, { sesiya: await vlez('strannik@example.com') })).status).toBe(403);
});

test('касиерът вижда касата, но не и книгата', async () => {
  const sesiya = await kato(GEORGI);
  expect((await api('v/primer/kasa', { sesiya })).x.rolya).toBe('kasier');
  const { x } = await api('v/primer/portal', { sesiya });
  expect(x.s.deklaratsii.every((d) => d.podal === 'u6')).toBe(true);
});

test('ролите в касата се налагат от сървъра', async () => {
  const razhod = { tip: 'reshenie_razhod', razhod: 1, odobren: true };
  for (const [koy, k] of [[IVAN, plashtane], [ELENA, plashtane], [GEORGI, razhod], [GEORGI, { tip: 'constructor' }]]) {
    expect((await zapishi(await kato(koy), 'kasa', k)).status).toBe(422);
  }
  expect((await zapishi(await kato(MARIA), 'kasa', plashtane)).status).toBe(422);
});

test('повторена заявка не прави второ плащане, а двама наведнъж не вземат един номер', async () => {
  const sesiya = await kato(GEORGI), klyuch = crypto.randomUUID();
  const a = await zapishi(sesiya, 'kasa', plashtane, klyuch), b = await zapishi(sesiya, 'kasa', plashtane, klyuch);
  expect(b.x.zapis).toEqual(a.x.zapis);
  expect(b.x.novi.filter((z) => z.nomer === a.x.zapis.nomer)).toHaveLength(1);
  const r = await Promise.all(Array.from({ length: 5 }, () => zapishi(sesiya, 'kasa', plashtane)));
  expect(new Set(r.map((x) => x.x.zapis.nomer)).size).toBe(5);
});

test('вписаната декларация обновява и броя хора в касата', async () => {
  const ivan = await kato(IVAN);
  expect((await zapishi(await kato(MARIA), 'portal', { tip: 'vpishi', id: 2, lica: 2, deca: 0, zhivotni: 1 })).status).toBe(422);
  // Невъзможен брой спира и вписването.
  expect((await zapishi(ivan, 'portal', { tip: 'vpishi', id: 2, lica: 1, deca: 5, zhivotni: 0 })).status).toBe(422);
  expect((await api('v/primer/portal', { sesiya: ivan })).x.s.deklaratsii.find((d) => d.id === 2).st).toBe('podadena');
  const r = await zapishi(ivan, 'portal', { tip: 'vpishi', id: 2, lica: 2, deca: 0, zhivotni: 1 });
  expect(r.status).toBe(200);
  expect(r.x.broy['8']).toEqual({ lica: 2, deca: 0, zhivotni: 1 });
  const { x } = await api('v/primer/kasa', { sesiya: ivan });
  expect(x.dnevnik.at(-1)).toMatchObject({ tip: 'obitateli', obekt: '8', lica: 2 });
});

test('спрян достъп важи веднага, без да се чака краят на сесията', async () => {
  const petar = await kato(PETAR), ivan = await kato(IVAN);
  expect((await api('v/primer/portal', { sesiya: petar })).status).toBe(200);
  await zapishi(ivan, 'portal', { tip: 'kraydostap', vrazka: 'v5', do: '2026-12-13' });
  expect((await api('v/primer/portal', { sesiya: petar })).status).toBe(403);
});

test('новият касиер влиза с имейла от избора, а старият губи касата', async () => {
  const komanda = { tip: 'izbor', organ: 'kasier', vid: 'kasier', sabranie: '2026-12-20', ot: '2026-12-20', do: '', protokol: 'Протокол 9', predstaveni: 70, za: 60, nesvarzani: true,
    chlenove: [{ ime: 'Нова Касиерка Примерна', telefon: '+359 00 000 0009', imeyl: 'Nova@example.com', potrebitel: 'u1' }] };
  expect((await zapishi(await kato(IVAN), 'portal', komanda)).status).toBe(200);
  const nova = await vlez('nova@example.com');
  expect((await api('v/primer/kasa', { sesiya: nova })).x.rolya).toBe('kasier');
  expect((await api('v/primer/kasa', { sesiya: await kato(GEORGI) })).status).toBe(403);
  expect((await api('v/primer/kasa', { sesiya: await kato(MARIA) })).status).toBe(403); // подаденият от браузъра номер не важи
});

// Последен: преместеният часовник изтрива сесиите на останалите.
test('новият профил има 24 часа, старият един, а изтеклата връзка сама иска нова', async () => {
  const chas = 3_600_000, imeyl = 'srok@example.com', sega = Date.now();
  const a = (await api('vrazka', { telo: { imeyl } })).x.t;
  expect((await api('vizhvrazka', { telo: { t: a } })).x.do - sega).toBeGreaterThan(24 * chas - 1000);
  vi.setSystemTime(sega + 24 * chas + 60_000);
  try {
    expect((await api('vizhvrazka', { telo: { t: a } })).x).toMatchObject({ vazhi: false, imeyl });
    expect((await api('aktivirai', { telo: { t: a } })).status).toBe(410);
    const n = (await api('novavrazka', { telo: { t: a } })).x;
    expect(n.imeyl).toBe(imeyl);
    expect((await api('aktivirai', { telo: { t: n.t } })).status).toBe(200);
    const v = (await api('vizhvrazka', { telo: { t: (await api('vrazka', { telo: { imeyl } })).x.t } })).x;
    expect([v.vid, v.do - sega < 26 * chas]).toEqual(['vlizane', true]);
  } finally { vi.useRealTimers(); }
});
