import test from 'node:test';
import assert from 'node:assert/strict';
import { dobaviDni, dobaviMesetsi, krayNaPeriod } from '../../public/abonament/src/srokove.js';
import { sazday, sastoyanie, sastoyanieNa, smetka, zaIzdavane, uvedomleniya, pozvoleno, otvoreno, razhodZaKasata, iban, NACHALNI, Greshka } from '../../public/abonament/src/abonament.js';
import { sazday as sazdayKasa, sastoyanie as sastoyanieKasa } from '../../public/kasa/src/dnevnik.js';
import { primer as primerKasa } from '../../public/kasa/src/primer.js';

// Цените тук са само за проверка на сметките.
const N = { ...NACHALNI, tseni: { mesechen: 150, godishen: 1500 }, dds: 20, iban: 'BG80BNBG96611020345678' };
const otkazva = (f, re) => assert.throws(f, (e) => e instanceof Greshka && re.test(e.message));
function svyat(nastroyki = N, start = '2027-01-01') {
  const w = { d: [], get s() { return sastoyanie(w.d); } };
  w.pravi = (dnes, k, rolya = 'buladmin', vhod = 'a') => { const z = sazday(w.d, k, { rolya, koy: 'Т', vhod, dnes }); w.d = [...w.d, z]; return z; };
  w.plati = (dnes, iskane, oshte = {}) => w.pravi(dnes, { tip: 'plateno', iskane, suma: w.s.iskaniya.get(iskane).smetka.obshto, dataPlashtane: dnes, referentsiya: 'ПН 1', ...oshte });
  w.st = (den) => sastoyanieNa(w.s, 'a', den).st;
  if (nastroyki) w.pravi(start, { tip: 'nastroyki', nastroyki });
  w.pravi(start, { tip: 'vhod', vhod: 'a', ime: 'Вход А', obekti: 13, plan: 'mesechen' });
  return w;
}

test('месеци: краят на месеца и високосна година', () => {
  assert.equal(dobaviMesetsi('2027-01-31', 1), '2027-02-28');
  assert.equal(dobaviMesetsi('2028-02-29', 12), '2029-02-28');
  assert.equal(dobaviMesetsi('2027-12-15', 1), '2028-01-15');
  assert.equal(krayNaPeriod('2027-01-31', 1, 31), '2027-02-27');
  assert.equal(krayNaPeriod('2027-01-01', 12, 1), '2027-12-31');
});

test('поредните месечни периоди нямат дупки и застъпване и пазят деня', () => {
  const w = svyat({ ...N, probniDni: 30 }, '2027-01-01'); // пробният е до 30 януари, първият период тръгва на 31
  let predi = '2027-01-30';
  const nachala = [];
  for (let n = 1; n <= 14; n++) {
    const i = w.pravi(predi, { tip: 'iskane', vhod: 'a' });
    assert.equal(i.ot, dobaviDni(predi, 1));
    w.plati(predi, i.nomer);
    nachala.push(i.ot.slice(5));
    predi = i.do;
  }
  assert.deepEqual(nachala.slice(0, 4), ['01-31', '02-28', '03-31', '04-30']);
  assert.equal(nachala[12], '01-31');
});

test('сметка: на обект, на вход, с ДДС и без', () => {
  assert.deepEqual(smetka(N, 'mesechen', 13), { tsena: 150, edinitsa: 'obekt', obekti: 13, osnova: 1950, stavka: 20, danak: 390, obshto: 2340 });
  assert.equal(smetka({ ...N, edinitsa: 'vhod', dds: 0 }, 'godishen', 13).obshto, 1500);
  assert.equal(smetka({ ...N, dds: null }, 'mesechen', 13), null);
});

test('без цена, ДДС и сметка не излиза искане', () => {
  const w = svyat(null);
  otkazva(() => w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }), /цена за месечен абонамент, дали БУЛАДМИН начислява ДДС, банкова сметка/);
  otkazva(() => w.pravi('2027-01-20', { tip: 'nastroyki', nastroyki: { ...N, iban: 'BG81BNBG96611020345678' } }), /IBAN/);
});

test('IBAN', () => {
  assert.equal(iban('bg80 BNBG 9661 1020 3456 78'), 'BG80BNBG96611020345678');
  for (const x of ['', 'BG80BNBG96611020345679', 'BG80BNBG9661102034567', '<b>']) assert.equal(iban(x), null);
});

test('пробен, активен, гратисен, ограничен', () => {
  const w = svyat();
  assert.deepEqual(['2027-01-01', '2027-01-30', '2027-01-31', '2027-02-13', '2027-02-14'].map(w.st), ['proben', 'proben', 'gratisen', 'gratisen', 'ogranichen']);
  const i = w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  assert.deepEqual([i.ot, i.do, i.padezh], ['2027-01-31', '2027-02-27', '2027-01-30']);
  w.plati('2027-01-25', i.nomer);
  assert.deepEqual(['2027-01-30', '2027-01-31', '2027-02-27', '2027-02-28'].map(w.st), ['proben', 'aktiven', 'aktiven', 'gratisen']);
});

test('плащане в гратисните дни не мести периода, след ограничаване тръгва от плащането', () => {
  const a = svyat(); a.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  assert.equal(a.plati('2027-02-13', 1).ot, '2027-01-31');
  const b = svyat(); b.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  const p = b.plati('2027-03-10', 1);
  assert.deepEqual([p.ot, p.do], ['2027-03-10', '2027-04-09']);
  assert.equal(b.st('2027-03-10'), 'aktiven');
  b.pravi('2027-03-11', { tip: 'storno', iskane: 1, prichina: 'грешен вход' });
  assert.equal(b.st('2027-03-11'), 'ogranichen');
  assert.equal(b.s.iskaniya.get(1).ot, '2027-01-31');
});

test('искане след ограничаване: периодът пак тръгва от плащането', () => {
  const w = svyat();
  assert.equal(w.pravi('2027-03-01', { tip: 'iskane', vhod: 'a' }).ot, '2027-03-01');
  assert.equal(w.plati('2027-03-05', 1).ot, '2027-03-05');
});

test('ограничен вход чете, сваля и подава декларации, но не записва', () => {
  for (const [st, zapis] of [['proben', true], ['aktiven', true], ['gratisen', true], ['ogranichen', false], ['prekraten', false]]) {
    assert.equal(pozvoleno({ st }, 'zapis'), zapis, st);
    for (const x of ['pregled', 'svalyane', 'deklaratsiya']) assert.equal(pozvoleno({ st }, x), true);
  }
});

test('смяна на план: чакащото искане без фактура отпада, с фактура спира смяната', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  w.pravi('2027-01-21', { tip: 'plan', vhod: 'a', plan: 'godishen' }, 'domoupravitel');
  assert.equal(otvoreno(w.s, 'a'), null);
  const i = w.pravi('2027-01-21', { tip: 'iskane', vhod: 'a' });
  assert.deepEqual([i.ot, i.do, i.smetka.osnova], ['2027-01-31', '2028-01-30', 19500]);
  w.pravi('2027-01-21', { tip: 'faktura', iskane: i.nomer, nomer: '0000000001', dataFaktura: '2027-01-21' });
  otkazva(() => w.pravi('2027-01-22', { tip: 'plan', vhod: 'a', plan: 'mesechen' }), /вече има фактура/);
});

test('новата цена не променя вече издадено искане', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  w.pravi('2027-01-21', { tip: 'nastroyki', nastroyki: { ...N, tseni: { mesechen: 900, godishen: 9000 } } });
  assert.equal(w.s.iskaniya.get(1).smetka.obshto, 2340);
});

test('прекратяване: достъпът остава до края на платеното', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }); w.plati('2027-01-25', 1);
  w.pravi('2027-02-05', { tip: 'prekrati', vhod: 'a' }, 'domoupravitel');
  assert.deepEqual(['2027-02-27', '2027-02-28'].map(w.st), ['aktiven', 'prekraten']);
  assert.deepEqual(zaIzdavane(w.s, '2027-02-20'), []);
  w.pravi('2027-02-20', { tip: 'vazobnovi', vhod: 'a' }, 'domoupravitel');
  assert.deepEqual(zaIzdavane(w.s, '2027-02-20'), ['a']);
});

test('права: домоуправителят пипа само своя вход и не отбелязва плащания', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  otkazva(() => w.pravi('2027-01-21', { tip: 'plan', vhod: 'a', plan: 'godishen' }, 'domoupravitel', 'b'), /Вашия вход/);
  otkazva(() => w.pravi('2027-01-21', { tip: 'plateno', iskane: 1, suma: 2340, dataPlashtane: '2027-01-21', referentsiya: 'x' }, 'domoupravitel'), /само БУЛАДМИН/);
});

test('плащане: точна сума, веднъж; без второ искане; номер на фактура', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  otkazva(() => w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }), /неплатено искане/);
  otkazva(() => w.plati('2027-01-21', 1, { suma: 2000 }), /точно тази сума/);
  otkazva(() => w.pravi('2027-01-21', { tip: 'faktura', iskane: 1, nomer: '12', dataFaktura: '2027-01-21' }), /10 цифри/);
  w.plati('2027-01-21', 1);
  otkazva(() => w.plati('2027-01-21', 1), /вече е платено/);
  otkazva(() => w.pravi('2027-01-20', { tip: 'prekrati', vhod: 'a' }), /По-ранна дата/);
});

test('искания и уведомления: всяко се полага веднъж', () => {
  const w = svyat();
  assert.deepEqual([zaIzdavane(w.s, '2027-01-15'), zaIzdavane(w.s, '2027-01-16')], [[], ['a']]);
  w.pravi('2027-01-16', { tip: 'iskane', vhod: 'a' });
  const vsichki = [];
  for (let d = '2027-01-16'; d < '2027-04-01'; d = dobaviDni(d, 1)) vsichki.push(...uvedomleniya(w.s, d).map((u) => [d, u.vid]));
  assert.deepEqual(vsichki, [['2027-01-16', 'iskane'], ['2027-01-27', 'napomnyane'], ['2027-01-31', 'prosrochen'], ['2027-02-14', 'ogranichen']]);
});

test('фактурата влиза в касата като разход за одобрение, веднъж', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  otkazva(() => razhodZaKasata(w.s.iskaniya.get(1)), /фактура/);
  w.pravi('2027-01-20', { tip: 'faktura', iskane: 1, nomer: '0000000007', dataFaktura: '2027-01-20' });
  const k = razhodZaKasata(w.s.iskaniya.get(1));
  const kontekst = { rolya: 'domoupravitel', koy: 'Д', sega: new Date('2027-01-20T10:00:00Z') };
  const d = primerKasa();
  const z = sazdayKasa(d, k, kontekst);
  const r = sastoyanieKasa([...d, z]).razhodi.get(z.id);
  assert.deepEqual([r.st, r.suma, r.fond], ['chaka', 2340, 'poddrazhka']);
  assert.throws(() => sazdayKasa([...d, z], k, kontekst), /вече е въведен/);
});

test('чужди имена на полета не минават за план, действие или единица', () => {
  const w = svyat();
  otkazva(() => w.pravi('2027-01-02', { tip: 'constructor' }), /Непознато/);
  otkazva(() => w.pravi('2027-01-02', { tip: 'plan', vhod: 'a', plan: 'constructor' }), /план/);
  otkazva(() => w.pravi('2027-01-02', { tip: 'nastroyki', nastroyki: { ...N, edinitsa: 'toString' } }), /цената/);
});
