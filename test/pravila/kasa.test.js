import test from 'node:test';
import assert from 'node:assert/strict';
import { razdeli, procheti, format, sbor } from '../../public/kasa/src/pari.js';
import { smetniTaksi, dushi } from '../../public/kasa/src/taksi.js';
import { minimumRemont } from '../../public/kasa/src/zues.js';
import { sazday, sastoyanie, saldo, dalzhi, avans, predlozhi, Greshka } from '../../public/kasa/src/dnevnik.js';
import { otchet, csv } from '../../public/kasa/src/otcheti.js';
import { dnesVSofia, sledvasht, posledenDen } from '../../public/kasa/src/dati.js';
import { primer, OBEKTI, NASTROYKI } from '../../public/kasa/src/primer.js';

const kasier = (den = '2026-12-24') => ({ rolya: 'kasier', koy: 'К', sega: new Date(`${den}T10:00:00Z`) });
const domo = (den = '2026-12-24') => ({ ...kasier(den), rolya: 'domoupravitel', koy: 'Д' });
const otkazva = (f, re) => assert.throws(f, (e) => e instanceof Greshka && re.test(e.message));
const s$ = (s) => s.replace(/\u00a0/g, ' ');

test('суми: четене и показване', () => {
  assert.equal(procheti('32,43'), 3243);
  assert.equal(procheti('1 250.5 €'), 125050);
  for (const x of ['', '-5', '1,234', '1.234,50', 'abc', '1e3']) assert.equal(procheti(x), null, x);
  assert.equal(s$(format(123456789)), '1 234 567,89 €');
  assert.equal(s$(format(-5)), '−0,05 €');
});

test('деленето е точно до цент при всякакви дялове', () => {
  let x = 7;
  const rnd = (n) => (x = (x * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) {
    const d = Array.from({ length: 1 + rnd(60) }, () => BigInt(1 + rnd(9000)));
    const t = rnd(1_000_000), vs = d.reduce((a, b) => a + b, 0n), r = razdeli(t, d);
    assert.equal(sbor(r), t);
    r.forEach((c, j) => assert.ok(Math.abs(c - Number(BigInt(t) * d[j]) / Number(vs)) < 1.0001));
  }
});

test('нова ЕС: първо начисляване за този или следващия месец, а липсваща заплата се казва', () => {
  const nachalo = primer()[0], zaplati = NASTROYKI.zaplati.filter((z) => z.ot < '2027');
  const d = [{ ...nachalo, nastroyki: { ...nachalo.nastroyki, zaplati } }];
  assert.equal(sazday(d, { tip: 'nachislyavane', period: '2026-12' }, domo()).period, '2026-12');
  otkazva(() => sazday(d, { tip: 'nachislyavane', period: '2027-01' }, domo()), /минималната работна заплата за 2027/);
  const n = { ...nachalo.nastroyki, zaplati: NASTROYKI.zaplati };
  assert.equal(sazday(d, { tip: 'nastroyki', nastroyki: n }, domo()).tip, 'nastroyki'); // заплатата не иска решение
  otkazva(() => sazday(d, { tip: 'nastroyki', nastroyki: { ...n, remont: n.remont + 1 } }, domo()), /решението на общото събрание/);
});

test('примерът от гайда: 24,00 + 8,43 = 32,43 €', () => {
  const o = (id, idealni, lica, deca = 0) => ({ id, ime: id, idealni, lica, deca, zhivotni: 0, deynost: 0 });
  const t = smetniTaksi([o('a', 4215, 3, 1), o('b', 95785, 18)], { ...NASTROYKI, byudzhet: [{ vid: 'II.1', suma: 24000, zhivotni: true }] }, '2027-01');
  assert.deepEqual([t[0].poddrazhka, t[0].remont], [2400, 843]);
});

test('чл. 51: деца, животни, дейност, необитаван обект', () => {
  const o = { lica: 3, deca: 1, zhivotni: 1, deynost: 0 };
  const n = (x) => { const { bez, sas } = dushi(x, 3); return [bez, sas]; };
  assert.deepEqual(n(o), [2, 3]);
  assert.deepEqual(n({ ...o, lica: 0, deca: 0 }), [1, 1]);
  assert.deepEqual(n({ ...o, do30dni: true }), [1, 1]);
  assert.deepEqual(n({ lica: 2, deca: 0, zhivotni: 0, deynost: 1 }), [4, 4]);
});

test('таксите: поддържането е равно на бюджета, ремонтът не пада под минимума', () => {
  for (const nachin of ['litsa', 'idealni', 'obekt']) {
    const t = smetniTaksi(OBEKTI, { ...NASTROYKI, nachin }, '2027-01');
    assert.equal(sbor(t, (x) => x.poddrazhka), 24000);
    assert.ok(t.every((x) => x.remont >= 660));
  }
  assert.equal(minimumRemont(NASTROYKI.zaplati, '2026-12'), 620);
  assert.equal(minimumRemont(NASTROYKI.zaplati, '2027-01'), 660);
  assert.throws(() => minimumRemont(NASTROYKI.zaplati, '2028-01'), /2028/);
  assert.throws(() => smetniTaksi(OBEKTI.slice(1), NASTROYKI, '2027-01'), /100%/);
});

test('дати: българско време и край на месеца', () => {
  assert.equal(dnesVSofia(new Date('2026-12-31T22:30:00Z')), '2027-01-01');
  assert.equal(sledvasht('2026-12'), '2027-01');
  assert.equal(posledenDen('2028-02'), '2028-02-29');
});

const d = primer();

/** Начислено минус платено е равно на дължимо минус предплатено, за всеки обект и фонд. */
function izliza(dnevnik) {
  const s = sastoyanie(dnevnik);
  for (const o of s.obekti) for (const fond of ['poddrazhka', 'remont']) {
    const n = s.nachisleniya.filter((x) => x.obekt === o.id && x.fond === fond);
    const pl = sbor(s.plashtaniya.filter((p) => p.obekt === o.id && !p.storno).flatMap((p) => p.redove).filter((r) => r.fond === fond), (r) => r.suma);
    assert.equal(sbor(n, (x) => x.suma) - pl, sbor(n, (x) => x.ostatak) - avans(s, o.id, fond), `${o.ime} ${fond}`);
    assert.ok(n.every((x) => x.ostatak >= 0 && x.plateno >= 0));
  }
  for (const fond of ['poddrazhka', 'remont']) for (const m of ['kasa', 'smetka_poddrazhka', 'smetka_remont']) assert.ok(saldo(s, { fond, myasto: m }) >= 0);
  return s;
}

test('примерният вход излиза и месеците се връзват', () => {
  izliza(d);
  const [okt, noe, dek, vs] = [otchet(d, '2026-10'), otchet(d, '2026-11'), otchet(d, '2026-12'), otchet(d, '2026-10', '2026-12')];
  for (const f of ['poddrazhka', 'remont']) {
    assert.equal(okt.fondove[f].kray, noe.fondove[f].nachalo);
    assert.equal(noe.fondove[f].kray, dek.fondove[f].nachalo);
    assert.equal(vs.fondove[f].kray, dek.fondove[f].kray);
  }
  assert.equal(vs.obshtoPrihodi, okt.obshtoPrihodi + noe.obshtoPrihodi + dek.obshtoPrihodi);
  assert.equal(vs.obshtoRazhodi, okt.obshtoRazhodi + noe.obshtoRazhodi + dek.obshtoRazhodi);
});

test('номерата на квитанциите са поредни, без дупки', () => {
  const n = d.filter((z) => z.nomer).map((z) => z.nomer);
  assert.deepEqual(n, n.map((_, i) => i + 1));
});

test('плащането покрива първо най-старото, а платецът може да посочи друго', () => {
  const s = sastoyanie(d), stari = dalzhi(s, '6');
  assert.equal(stari[0].period, null);
  assert.equal(predlozhi(s, '6', 1000)[0].nachislenie, stari[0].id);
  const izbran = stari.at(-1);
  const d2 = [...d, sazday(d, { tip: 'plashtane', obekt: '6', myasto: 'kasa', suma: izbran.ostatak, izbrani: [izbran.id] }, kasier())];
  const s2 = izliza(d2);
  assert.ok(!dalzhi(s2, '6').some((x) => x.id === izbran.id));
  assert.equal(dalzhi(s2, '6')[0].id, stari[0].id);
  assert.equal(predlozhi(s, '6', izbran.ostatak + 100, [izbran.id])[1].nachislenie, stari[0].id);
});

test('предплатеното се дели между фондовете и покрива следващия месец само', () => {
  const s = sastoyanie(d);
  const t = smetniTaksi(OBEKTI, NASTROYKI, '2027-01').find((x) => x.obekt === '1');
  const suma = sbor(dalzhi(s, '1'), (x) => x.ostatak) + t.poddrazhka + t.remont;
  let d2 = [...d, sazday(d, { tip: 'plashtane', obekt: '1', myasto: 'kasa', suma }, kasier())];
  d2 = [...d2, sazday(d2, { tip: 'nachislyavane', period: '2027-01' }, domo())];
  const s2 = izliza(d2);
  assert.equal(dalzhi(s2, '1').length, 0);
  assert.equal(avans(s2, '1', 'poddrazhka') + avans(s2, '1', 'remont'), 0);
  otkazva(() => sazday(d2, { tip: 'nachislyavane', period: '2027-01' }, domo()), /вече са начислени/);
});

test('сторно: връща задължението, пази първия запис, не може два пъти', () => {
  const p = sazday(d, { tip: 'plashtane', obekt: '9', myasto: 'kasa', suma: 1500 }, kasier());
  let d2 = [...d, p];
  d2 = [...d2, sazday(d2, { tip: 'storno', kam: p.nomer, prichina: 'Грешен обект' }, kasier())];
  const s = izliza(d2);
  assert.equal(sbor(dalzhi(s, '9'), (x) => x.ostatak), sbor(dalzhi(sastoyanie(d), '9'), (x) => x.ostatak));
  assert.equal(saldo(s, { myasto: 'kasa' }), saldo(sastoyanie(d), { myasto: 'kasa' }));
  otkazva(() => sazday(d2, { tip: 'storno', kam: p.nomer, prichina: 'пак' }, kasier()), /вече е сторниран/);
});

test('внесени в банката пари не излизат от касата при сторно', () => {
  const p = d.find((z) => z.tip === 'plashtane' && z.data === '2026-12-09' && z.obekt === '4');
  otkazva(() => sazday(d, { tip: 'storno', kam: p.nomer, prichina: 'x' }, kasier()), /връщане от сметките/);
  izliza([...d, sazday(d, { tip: 'storno', kam: p.nomer, prichina: 'x', otSmetkite: true }, kasier())]);
});

test('поправката на платено начисление става предплащане', () => {
  const x = sastoyanie(d).nachisleniya.find((r) => r.id === '1|2026-12|poddrazhka');
  const s = izliza([...d, sazday(d, { tip: 'korektsiya', nachislenie: x.id, suma: -300, prichina: 'Един човек по-малко' }, domo())]);
  assert.equal(avans(s, '1', 'poddrazhka'), 300);
});

test('правата: всеки прави само своето', () => {
  otkazva(() => sazday(d, { tip: 'nachislyavane', period: '2027-01' }, kasier()), /само/);
  otkazva(() => sazday(d, { tip: 'reshenie_razhod', razhod: 1, odobren: true }, kasier()), /само/);
  otkazva(() => sazday(d, { tip: 'plashtane', obekt: '1', myasto: 'kasa', suma: 100 }, domo()), /само/);
  otkazva(() => sazday(d, { tip: 'plashtane', obekt: '1', myasto: 'kasa', suma: 100 }, { ...kasier(), rolya: 'kontrolyor' }), /само/);
});

test('разход: одобрение, основание, само от сметката за ремонт, без двойна фактура', () => {
  const r = [...sastoyanie(d).razhodi.values()].find((x) => x.st === 'chaka' && x.fond === 'remont');
  otkazva(() => sazday(d, { tip: 'plati_razhod', razhod: r.id, myasto: 'smetka_remont' }, kasier()), /след одобрение/);
  const d2 = [...d, sazday(d, { tip: 'reshenie_razhod', razhod: r.id, odobren: true }, domo())];
  otkazva(() => sazday(d2, { tip: 'plati_razhod', razhod: r.id, myasto: 'kasa' }, kasier()), /къде са парите/);
  const d3 = [...d2, sazday(d2, { tip: 'plati_razhod', razhod: r.id, myasto: 'smetka_remont' }, kasier())];
  izliza([...d3, sazday(d3, { tip: 'storno_razhod', razhod: r.id, prichina: 'Върнат превод' }, kasier())]);
  const nov = { tip: 'razhod', fond: 'remont', vid: 'III.1', suma: 100, dostavchik: 'А', dokument: 'Ф 1' };
  otkazva(() => sazday(d, nov, kasier()), /основание/);
  otkazva(() => sazday(d, { ...nov, fond: 'poddrazhka', dostavchik: 'вик пример еоод', dokument: 'фактура 98' }, kasier()), /вече е въведен/);
});

test('не се плаща с пари, които ги няма, дори с минала дата', () => {
  const nov = sazday(d, { tip: 'razhod', fond: 'poddrazhka', vid: 'II.7', suma: 500000, dostavchik: 'А', dokument: 'Ф 1' }, kasier());
  let d2 = [...d, nov];
  d2 = [...d2, sazday(d2, { tip: 'reshenie_razhod', razhod: nov.id, odobren: true }, domo())];
  otkazva(() => sazday(d2, { tip: 'plati_razhod', razhod: nov.id, myasto: 'smetka_poddrazhka' }, kasier()), /Няма достатъчно/);
  const kasa = saldo(sastoyanie(d), { myasto: 'kasa', fond: 'poddrazhka' });
  otkazva(() => sazday(d, { tip: 'prehvarlyane', data: '2026-12-20', fond: 'poddrazhka', ot: 'kasa', suma: kasa, dokument: '1' }, kasier()), /Няма достатъчно/);
});

test('приключване: разликата иска обяснение и денят се заключва', () => {
  const ima = saldo(sastoyanie(d), { myasto: 'kasa' });
  otkazva(() => sazday(d, { tip: 'priklyuchvane', broeno: ima - 1 }, kasier()), /Разликата/);
  const d2 = [...d, sazday(d, { tip: 'priklyuchvane', broeno: ima }, kasier())];
  otkazva(() => sazday(d2, { tip: 'plashtane', obekt: '9', myasto: 'kasa', suma: 100 }, kasier()), /приключена/);
  sazday(d2, { tip: 'plashtane', obekt: '9', myasto: 'smetka_poddrazhka', suma: 100 }, kasier());
});

test('публикуваният отчет не се променя от по-късни записи', () => {
  const predi = JSON.stringify(otchet(d, '2026-11'));
  otkazva(() => sazday(d, { tip: 'plashtane', data: '2026-11-20', obekt: '9', myasto: 'smetka_poddrazhka', suma: 100 }, kasier()), /заключен/);
  const p = d.find((z) => z.tip === 'plashtane' && z.data === '2026-11-07' && z.obekt === '1');
  let d2 = [...d, sazday(d, { tip: 'storno', kam: p.nomer, prichina: 'x', otSmetkite: true }, kasier())];
  const r = d.find((z) => z.tip === 'plati_razhod' && z.data === '2026-11-24');
  d2 = [...d2, sazday(d2, { tip: 'storno_razhod', razhod: r.razhod, prichina: 'x' }, kasier())];
  assert.equal(JSON.stringify(otchet(d2, '2026-11')), predi);
  izliza(d2); otchet(d2, '2026-12');
});

test('отчетът се публикува само ако банката съвпада до цент', () => {
  const sega = '2027-01-04', s = sastoyanie(d);
  const banka = (x) => ({ smetka_poddrazhka: saldo(s, { myasto: 'smetka_poddrazhka' }) + x, smetka_remont: saldo(s, { myasto: 'smetka_remont' }) });
  otkazva(() => sazday(d, { tip: 'otchet', period: '2026-12', izvlecheniya: banka(0) }, domo(sega)), /не е приключил/);
  const d2 = [...d, sazday(d, { tip: 'priklyuchvane', data: '2026-12-31', broeno: saldo(s, { myasto: 'kasa' }) }, kasier(sega))];
  otkazva(() => sazday(d2, { tip: 'otchet', period: '2026-12', izvlecheniya: banka(1) }, domo(sega)), /по банка/);
  sazday(d2, { tip: 'otchet', period: '2026-12', izvlecheniya: banka(0) }, domo(sega));
});

test('CSV: формули не се изпълняват, числата остават числа', () => {
  assert.equal(csv([['=1+1', -5, 'а;б']]), "\ufeff'=1+1;-5;\"а;б\"");
});

test('случайни действия: салдата винаги излизат', () => {
  let x = 11;
  const rnd = (n) => (x = (x * 48271) % 2147483647) % n;
  let dn = d, prieti = 0;
  for (let i = 0; i < 250; i++) {
    const s = sastoyanie(dn), o = OBEKTI[rnd(OBEKTI.length)].id;
    const k = [
      () => ({ tip: 'plashtane', obekt: o, myasto: ['kasa', 'smetka_poddrazhka', 'smetka_remont'][rnd(3)], suma: 1 + rnd(9000) }),
      () => ({ tip: 'storno', kam: 1 + rnd(s.nomer), prichina: 'x', otSmetkite: rnd(2) === 1 }),
      () => ({ tip: 'prehvarlyane', fond: ['poddrazhka', 'remont'][rnd(2)], ot: ['kasa', 'smetka_poddrazhka', 'smetka_remont'][rnd(3)], suma: 1 + rnd(5000), dokument: '1' }),
      () => ({ tip: 'korektsiya', nachislenie: s.nachisleniya[rnd(s.nachisleniya.length)].id, suma: rnd(2000) - 1000, prichina: 'x' }),
    ][rnd(4)]();
    try { dn = [...dn, sazday(dn, k, k.tip === 'korektsiya' ? domo() : kasier())]; prieti++; } catch (e) { if (!(e instanceof Greshka)) throw e; }
  }
  assert.ok(prieti > 100, String(prieti));
  izliza(dn); otchet(dn, '2026-12'); otchet(dn, '2026-10', '2026-12');
});

test('вписана декларация променя броя хора само за следващите такси', () => {
  const d = primer();
  const predi = sastoyanie(d);
  const z = sazday(d, { tip: 'obitateli', obekt: '8', lica: 2, deca: 0, zhivotni: 1 }, domo());
  const s = sastoyanie([...d, z]);
  assert.deepEqual([s.obekti.find((o) => o.id === '8').lica, s.obekti.find((o) => o.id === '8').zhivotni], [2, 1]);
  assert.deepEqual(s.nachisleniya, predi.nachisleniya);
  otkazva(() => sazday(d, { tip: 'obitateli', obekt: '8', lica: 1, deca: 1, zhivotni: 0 }, domo()), /децата/);
  otkazva(() => sazday(d, { tip: 'obitateli', obekt: '8', lica: 2, deca: 0, zhivotni: 0 }, kasier()), /само/);
});
