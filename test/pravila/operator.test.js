import test from 'node:test';
import assert from 'node:assert/strict';
import { sazday, sastoyanie, NACHALNI } from '../../public/abonament/src/abonament.js';
import { poGrupi, poMesetsi, prevarnati, zaFakturi, chaka, redoveZaSchetovodstvo, csv } from '../../public/operator/src/danni.js';
import { danniZaPrevod } from '../../public/obshto/faktura.js';

const FIRMA = { ime: 'Проба ЕООД', eik: '209083825', mol: 'Проба', adres: 'гр. Проба', imeyl: 'f@example.com', telefon: '', dds: 20, ddsNomer: 'BG209083825', osnovanie: '', smetki: [{ banka: 'Банка', iban: 'BG80 BNBG 9661 1020 3456 78', bic: 'BNBGBGSD', titulyar: 'Проба ЕООД' }], glavna: 0, parviNomer: '0000000001', sastavitel: 'Проба' };
const ES = [{ id: 'a', ime: 'Вход А', st: 'aktivna', podal: 'a@example.com', sayt: true }, { id: 'b', ime: 'Вход Б', st: 'spryana', podal: 'b@example.com', sayt: true }];
const P = { es: ES, prateni: [], sastoyaniya: {} };
function svyat() {
  let d = [];
  const w = { get s() { return sastoyanie(d); }, pravi: (dnes, k) => { const z = sazday(d, k, { rolya: 'buladmin', koy: 'Т', dnes }); d = [...d, z]; return z; } };
  const { dds, iban, ...n } = NACHALNI;
  w.pravi('2027-01-01', { tip: 'nastroyki', nastroyki: { ...n, tseni: { osnoven: { mesechen: 100, godishen: 1000 }, razshiren: { mesechen: 100, godishen: 1000 }, profesionalen: { mesechen: 100, godishen: 1000 } }, minimum: {} } });
  w.pravi('2027-01-01', { tip: 'firma', firma: FIRMA });
  for (const e of ES) w.pravi('2027-01-01', { tip: 'vhod', vhod: e.id, ime: e.ime, eik: '209083825', adres: 'гр. Проба', mol: 'Проба', obekti: 10, plan: 'mesechen', nivo: 'osnoven' });
  return w;
}

test('спреният вход се брои отделно и не се предлага за фактура', () => {
  const { s } = svyat();
  assert.deepEqual([poGrupi(s, ES, '2027-01-02').proben, poGrupi(s, ES, '2027-01-02').spryana], [1, 1]);
  assert.deepEqual(zaFakturi(s, ES, '2027-01-25').map((x) => x.id), ['a']);
});

test('панелът казва какво чака: липсващи данни, непратена и просрочена фактура', () => {
  assert.match(chaka(P, sastoyanie([]), '2027-01-01')[0].tekst, /Фактури не се издават/);
  const w = svyat();
  const f = w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }).faktura.nomer;
  assert.match(chaka(P, w.s, '2027-01-20').map((x) => x.tekst).join(), new RegExp(`Документ ${f} е издаден, но писмото`));
  assert.match(chaka({ ...P, prateni: [f] }, w.s, '2027-03-01')[0].tekst, /просрочена с \d+ дни/);
});

test('приходите по месеци и файлът за счетоводството следват фактурите', () => {
  const w = svyat(), i = w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  w.pravi('2027-01-21', { tip: 'plateno', iskane: i.nomer, suma: 1200, dataPlashtane: '2027-01-21', referentsiya: 'x' });
  const m = poMesetsi(w.s, '2027-01-31');
  assert.deepEqual([m.length, m[0].period, m.at(-1)], [6, '2026-08', { period: '2027-01', a: 1200 }]);
  assert.deepEqual(prevarnati(w.s, ES, '2027-01-31'), { ot: 2, platili: 1 });
  w.pravi('2027-02-01', { tip: 'kreditno', iskane: i.nomer, prichina: 'Грешка' });
  const r = redoveZaSchetovodstvo(w.s, '2027-01-01', '2027-02-28');
  assert.deepEqual(r.slice(1).map((x) => [x[0], x[1], x[9]]), [['Фактура', '0000000001', '12,00'], ['Кредитно известие', '0000000002', '-12,00']]);
  assert.equal(redoveZaSchetovodstvo(w.s, '2027-02-01', '2027-02-28').length, 2);
});

test('текст, въведен от хора, не става формула в Excel', () => {
  assert.equal(csv([['=1+1', '-12,00', 'а"б']]), '\ufeff"\'=1+1";"-12,00";"а""б"\r\n');
});

test('QR кодът носи данните за превода по EPC069-12', () => {
  const r = danniZaPrevod({ titulyar: 'Проба ЕООД', iban: 'BG80BNBG96611020345678', bic: 'BNBGBGSD' }, 1205, '0000000001').split('\n');
  assert.deepEqual(r, ['BCD', '002', '1', 'SCT', 'BNBGBGSD', 'Проба ЕООД', 'BG80BNBG96611020345678', 'EUR12.05', '', '', 'Фактура 0000000001']);
});
