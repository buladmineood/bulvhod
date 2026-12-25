// Банковото извлечение и сметките, които не записват нищо.
import test from 'node:test';
import assert from 'node:assert/strict';
import { primer } from '../../public/kasa/src/primer.js';
import { sastoyanie, dalzhi } from '../../public/kasa/src/dnevnik.js';
import { sbor } from '../../public/kasa/src/pari.js';
import { dekodiray, razcheti, poznayKoloni, namiraGlava, chetiData, chetiSuma, prochetiPrevodi, sashtoto, obektiV, razpoznay } from '../../public/kasa/src/prevodi.js';
import { sreshtuByudzheta, sravniNachini, zaTsel, proveriRazhod } from '../../public/kasa/src/izchisleniya.js';

const s = () => sastoyanie(primer()), dalg = (x, id) => sbor(dalzhi(x, id), (y) => y.ostatak);
const cheti = (t) => { const r = razcheti(t); return prochetiPrevodi(r, namiraGlava(r)); };
const prevod = (o) => ({ id: `t${o.suma}`, data: '2027-01-03', ime: '', osnovanie: '', ...o });

test('файлът: кодировка, кавички, разделител и ред със заглавия', () => {
  assert.equal(dekodiray(new Uint8Array([0xc4, 0xe0, 0xf2, 0xe0])), 'Дата');
  assert.equal(dekodiray(new TextEncoder().encode('\uFEFFДата')), 'Дата');
  assert.deepEqual(razcheti('a;"b;""c""";d\r\n\r\n1;2;3'), [['a', 'b;"c"', 'd'], ['1', '2', '3']]);
  assert.deepEqual(namiraGlava([['Извлечение'], ['Дата', 'Сума', 'Основание', 'Още пояснения']]), { i: 1, k: { data: 0, suma: 1, osnovanie: [2, 3] } });
  assert.equal(namiraGlava([['Име', 'Град']]), null);
  assert.equal(poznayKoloni(['Вальор', 'Дт/Кт', 'Сума']).posoka, 1);
});

test('сумите и датите се четат в двата записа', () => {
  for (const [t, x] of [['1 234,56', 123456], ['1,234.56', 123456], ['1.234', 123400], ['+52.94', 5294], ['-7,5', -750], ['30 EUR', 3000], ['', null], ['12 броя', null]]) assert.equal(chetiSuma(t), x, t);
  assert.equal(chetiData('3.1.2027 10:22'), '2027-01-03');
  assert.equal(chetiData('2027-01-03T10:00'), '2027-01-03');
  assert.equal(chetiData('31.02.2027'), null);
});

test('входящите преводи имат траен номер, изходящите и чуждата валута отпадат', () => {
  const t = 'Дата;Дебит;Кредит;Валута;Наредител;Основание\n03.01.2027;;27,28;EUR;MARIYA TESTOVA;ap 3\n03.01.2027;;27,28;EUR;MARIYA TESTOVA;ap 3\n04.01.2027;10,00;;EUR;Банка;такса\n04.01.2027;;5,00;USD;Друг;x\nОбщо;;59,56;;;';
  const a = cheti(t), b = cheti(t);
  assert.equal(a.prevodi.length, 2);
  assert.notEqual(a.prevodi[0].id, a.prevodi[1].id, 'два еднакви превода са два');
  assert.deepEqual(a, b);
  assert.deepEqual([a.izhodyashti, a.drugaValuta, a.neyasni], [1, 1, 1]);
  assert.equal(cheti('Дата;Дт/Кт;Сума\n03.01.2027;Дт;9,00\n03.01.2027;Кт;8,00').prevodi[0].suma, 800);
});

test('името и обектът се познават и на латиница', () => {
  assert.ok(sashtoto('Георги Шаблонов Примерен', 'GEORGI SHABLONOV'));
  assert.ok(!sashtoto('Георги Шаблонов', 'Георги Петров'));
  const o = s().obekti, imena = (t) => obektiV(t, o).map((x) => x.ime);
  assert.deepEqual(imena('такса ап 3 и 10 за декември'), ['Ап. 3', 'Ап. 10']);
  assert.deepEqual(imena('ap.7'), ['Ап. 7']);
  assert.deepEqual(imena('маг. 1'), ['Маг. 1']);
  assert.deepEqual(imena('фактура 1204'), []);
});

test('разпознаване: сигурно само когато сумата излиза', () => {
  const x = s(), hora = [{ ime: 'Мария Примерова Тестова', obekti: ['3', '10'] }];
  const edno = (p) => razpoznay([prevod(p)], x, { hora })[0];
  assert.deepEqual(edno({ suma: dalg(x, '3'), osnovanie: 'ап. 3' }), { ...prevod({ suma: dalg(x, '3'), osnovanie: 'ап. 3' }), st: 'sigurno', redove: [{ obekt: '3', suma: dalg(x, '3') }] });
  const dva = edno({ suma: dalg(x, '3') + dalg(x, '10'), ime: 'MARIYA TESTOVA' });
  assert.equal(dva.st, 'sigurno');
  assert.deepEqual(dva.redove.map((r) => r.obekt), ['3', '10']);
  assert.equal(edno({ suma: 100, osnovanie: 'ап. 3' }).st, 'proveri');
  const chuzhd = edno({ suma: dalg(x, '7') });
  assert.deepEqual([chuzhd.st, chuzhd.redove.length, chuzhd.podskazka], ['nepoznat', 0, '7']);
  // Два еднакви превода за едно задължение: вторият вече не е сигурен.
  assert.deepEqual(razpoznay([prevod({ id: 'a', suma: dalg(x, '3'), osnovanie: 'ап 3' }), prevod({ id: 'b', suma: dalg(x, '3'), osnovanie: 'ап 3' })], x, { hora }).map((r) => r.st), ['sigurno', 'proveri']);
});

test('разпознаване: наемът и вече записаният превод', () => {
  const x = s(), naemi = [{ id: 1, naematel: 'Реклама Пример АД', mesetsi: [{ period: '2026-12', suma: 6000, plateno: 0, st: 'zle' }] }];
  assert.deepEqual(razpoznay([prevod({ suma: 6000, ime: 'Реклама Пример АД' })], x, { naemi })[0].redove, [{ naem: 1, period: '2026-12', suma: 6000 }]);
  x.plashtaniya = [...x.plashtaniya, { obekt: '3', prevod: 't100#1' }];
  assert.equal(razpoznay([prevod({ suma: 100 })], x)[0].st, 'zapisan');
});

test('сметките: бюджет, три начина на делене и цел', () => {
  const x = s(), b = sreshtuByudzheta(x, '2026', '2027-01-04');
  assert.equal(b.plateno, sbor(b.redove, (r) => r.plateno));
  assert.ok(b.redove.every((r) => Number.isSafeInteger(r.byudzhet)));
  const sr = sravniNachini(x.obekti, x.nastroyki, '2026-12', 30001);
  for (const k of ['hora', 'idealni', 'obekt']) if (k in sr[0]) assert.equal(sbor(sr, (r) => r[k]), 30001, k);
  assert.equal(sr[0].koy.ime, x.obekti[0].ime, 'обектът не се затрива от начина „на обект“');
  const t = zaTsel(x.obekti, 100000, 300000, 12);
  assert.deepEqual([t.ostava, t.naMesets, sbor(t.redove, (r) => r.suma)], [200000, 16667, 16667]);
  assert.deepEqual(zaTsel(x.obekti, 5, 5, 3).redove, []);
});

test('необичайният разход се посочва, преди да тръгне', () => {
  const x = s(), r = [...x.razhodi.values()].find((y) => y.st === 'platen' && /Лифт/.test(y.dostavchik)), k = { dostavchik: r.dostavchik, vid: r.vid, fond: r.fond, suma: r.suma, dokument: 'Фактура 99999', data: '2027-01-04' };
  assert.deepEqual(proveriRazhod(x, k), []);
  assert.match(proveriRazhod(x, { ...k, dokument: r.dokument })[0], /Прилича на разход/);
  assert.ok(proveriRazhod(x, { ...k, suma: r.suma * 2 }).some((y) => /100% над средната/.test(y)));
  assert.ok(proveriRazhod(x, { ...k, suma: r.suma + 1 }, [{ ime: r.dostavchik, mesechno: r.suma }]).some((y) => /По договор/.test(y)));
  assert.ok(proveriRazhod(x, { ...k, suma: 99999999 }).some((y) => /няма да стигнат/.test(y)));
});
