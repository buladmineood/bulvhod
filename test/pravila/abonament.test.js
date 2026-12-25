import test from 'node:test';
import assert from 'node:assert/strict';
import { dobaviDni, dobaviMesetsi, krayNaPeriod } from '../../public/abonament/src/srokove.js';
import { sazday, sastoyanie, sastoyanieNa, nivoNa, smetka, zaIzdavane, uvedomleniya, pozvoleno, otvoreno, razhodZaKasata, prechki, sledvasht, sledvashtNomer, pokritDo, NACHALNI, Greshka } from '../../public/abonament/src/abonament.js';
import { NIVA, granitsa, nayMalak } from '../../public/abonament/src/niva.js';
import { iban, eik } from '../../public/abonament/src/firma.js';
import { sazday as sazdayKasa, sastoyanie as sastoyanieKasa } from '../../public/kasa/src/dnevnik.js';
import { primer as primerKasa } from '../../public/kasa/src/primer.js';

// Цените тук са само за проверка на сметките.
const naVsichki = (x) => Object.fromEntries(Object.keys(NIVA).map((k) => [k, x]));
const N = { ...NACHALNI, tseni: naVsichki({ mesechen: 150, godishen: 1500 }), minimum: naVsichki({ mesechen: 0, godishen: 0 }), dds: 20 };
const FIRMA = { ime: 'Проба ЕООД', eik: '000000000', mol: 'Проба', adres: 'гр. Проба', imeyl: 'f@example.com', telefon: '', dds: 20, ddsNomer: 'BG000000000', osnovanie: '', smetki: [{ banka: 'Банка', iban: 'BG80 BNBG 9661 1020 3456 78', bic: 'BNBGBGSD', titulyar: 'Проба ЕООД' }], glavna: 0, parviNomer: '0000000124', sastavitel: 'Проба' };
const EIK = '209083825';
const otkazva = (f, re) => assert.throws(f, (e) => e instanceof Greshka && re.test(e.message));
function svyat(nastroyki = N, start = '2027-01-01') {
  const w = { d: [], get s() { return sastoyanie(w.d); } };
  w.pravi = (dnes, k, rolya = 'buladmin', vhod = 'a') => { const z = sazday(w.d, k, { rolya, koy: 'Т', vhod, dnes }); w.d = [...w.d, z]; return z; };
  w.plati = (dnes, iskane, oshte = {}) => w.pravi(dnes, { tip: 'plateno', iskane, suma: w.s.iskaniya.get(iskane).smetka.obshto, dataPlashtane: dnes, referentsiya: 'ПН 1', ...oshte });
  w.st = (den) => sastoyanieNa(w.s, 'a', den).st;
  if (nastroyki) { w.pravi(start, { tip: 'nastroyki', nastroyki }); w.pravi(start, { tip: 'firma', firma: { ...FIRMA, dds: nastroyki.dds } }); }
  w.pravi(start, { tip: 'vhod', vhod: 'a', ime: 'Вход А', eik: EIK, adres: 'гр. Проба', mol: 'Проба', obekti: 13, plan: 'mesechen', nivo: 'razshiren' });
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
  assert.deepEqual(smetka(N, 'razshiren', 'mesechen', 13), { tsena: 150, edinitsa: 'obekt', obekti: 13, osnova: 1950, stavka: 20, danak: 390, obshto: 2340 });
  assert.equal(smetka({ ...N, edinitsa: 'vhod', dds: 0 }, 'razshiren', 'godishen', 13).obshto, 1500);
  assert.equal(smetka({ ...N, dds: null }, 'razshiren', 'mesechen', 13), null);
});

test('без цена, ДДС и сметка не излиза искане', () => {
  const w = svyat(null);
  otkazva(() => w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }), /данните на фирмата и банковата сметка\./);
  otkazva(() => w.pravi('2027-01-20', { tip: 'firma', firma: { ...FIRMA, smetki: [{ ...FIRMA.smetki[0], iban: 'BG81BNBG96611020345678' }] } }), /IBAN/);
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

test('смяна на план: неплатената фактура я спира, след сторно важи новият план', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  otkazva(() => w.pravi('2027-01-21', { tip: 'plan', vhod: 'a', plan: 'godishen' }, 'domoupravitel'), /0000000124 е по сегашния план/);
  w.pravi('2027-01-21', { tip: 'kreditno', iskane: 1, prichina: 'смяна на план' });
  w.pravi('2027-01-21', { tip: 'plan', vhod: 'a', plan: 'godishen' }, 'domoupravitel');
  assert.equal(otvoreno(w.s, 'a'), null);
  const i = w.pravi('2027-01-21', { tip: 'iskane', vhod: 'a' });
  assert.deepEqual([i.ot, i.do, i.smetka.osnova], ['2027-01-31', '2028-01-30', 19500]);
  assert.equal(i.faktura.nomer, '0000000126');
});

test('новата цена не променя вече издадено искане', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  w.pravi('2027-01-21', { tip: 'nastroyki', nastroyki: { ...N, tseni: naVsichki({ mesechen: 900, godishen: 9000 }) } });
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

test('плащане: точна сума, веднъж; без втора фактура', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  otkazva(() => w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }), /още не е платена/);
  otkazva(() => w.plati('2027-01-21', 1, { suma: 2000 }), /точно тази сума/);
  w.plati('2027-01-21', 1);
  otkazva(() => w.plati('2027-01-21', 1), /вече е платена/);
  otkazva(() => w.pravi('2027-01-20', { tip: 'prekrati', vhod: 'a' }), /По-ранна дата/);
});

test('искания и уведомления: всяко се полага веднъж', () => {
  const w = svyat();
  assert.deepEqual([zaIzdavane(w.s, '2027-01-15'), zaIzdavane(w.s, '2027-01-16')], [[], ['a']]);
  w.pravi('2027-01-16', { tip: 'iskane', vhod: 'a' });
  const vsichki = [];
  for (let d = '2027-01-16'; d < '2027-04-01'; d = dobaviDni(d, 1)) vsichki.push(...uvedomleniya(w.s, d).map((u) => [d, u.vid]));
  assert.deepEqual(vsichki, [['2027-01-27', 'napomnyane'], ['2027-01-31', 'prosrochen'], ['2027-02-14', 'ogranichen']]);
});

test('фактурата влиза в касата като разход за одобрение, веднъж', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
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
  otkazva(() => w.pravi('2027-01-02', { tip: 'plan', vhod: 'a', plan: 'constructor' }), /месечно или годишно/);
  otkazva(() => w.pravi('2027-01-02', { tip: 'nastroyki', nastroyki: { ...N, edinitsa: 'toString' } }), /цената/);
});

test('фактури: поредни номера без пропуски, общи с кредитните известия', () => {
  const w = svyat();
  for (const vhod of ['b', 'c']) w.pravi('2027-01-01', { tip: 'vhod', vhod, ime: vhod, eik: EIK, adres: 'x', mol: 'x', obekti: 2, plan: 'mesechen', nivo: 'razshiren' });
  const f = w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' });
  assert.deepEqual([f.faktura.nomer, f.faktura.prodavach.eik, f.faktura.smetka.iban, f.faktura.kupuvach.eik], ['0000000124', '000000000', 'BG80BNBG96611020345678', EIK]);
  assert.equal(w.pravi('2027-01-20', { tip: 'iskane', vhod: 'b' }).faktura.nomer, '0000000125');
  assert.equal(w.pravi('2027-01-20', { tip: 'kreditno', iskane: 1, prichina: 'грешен брой обекти' }).nomer, '0000000126');
  assert.equal(sledvashtNomer(w.s), '0000000127');
  otkazva(() => w.pravi('2027-01-20', { tip: 'kreditno', iskane: 1, prichina: 'x' }), /вече е сторнирана с 0000000126/);
  assert.equal(w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }).faktura.nomer, '0000000127');
  w.pravi('2027-01-20', { tip: 'firma', firma: { ...FIRMA, ime: 'Ново име ЕООД', parviNomer: '0000000001' } });
  assert.equal(w.s.iskaniya.get(1).faktura.prodavach.ime, 'Проба ЕООД');
  assert.equal(w.pravi('2027-01-20', { tip: 'iskane', vhod: 'c' }).faktura.nomer, '0000000128');
});

test('без данни на получателя фактура не излиза, а без ЕИК трябва изрично', () => {
  const w = svyat();
  w.pravi('2027-01-01', { tip: 'vhod', vhod: 'b', ime: 'Вход Б', eik: '123456789', obekti: 2, plan: 'mesechen', nivo: 'razshiren' });
  assert.deepEqual(prechki(w.s, 'b'), ['ЕИК на етажната собственост', 'адрес на получателя', 'МОЛ на получателя']);
  otkazva(() => w.pravi('2027-01-20', { tip: 'iskane', vhod: 'b' }), /ЕИК на етажната собственост/);
  otkazva(() => w.pravi('2027-01-20', { tip: 'kupuvach', vhod: 'b', kupuvach: { ime: 'Б', eik: '123456789', adres: 'x', mol: 'x' } }), /ЕИК/);
  w.pravi('2027-01-20', { tip: 'kupuvach', vhod: 'b', kupuvach: { ime: 'Б', bezEik: true, adres: 'x', mol: 'x' } }, 'domoupravitel', 'b');
  assert.equal(w.pravi('2027-01-20', { tip: 'iskane', vhod: 'b' }).faktura.kupuvach.bezEik, true);
});

test('фирма: без ДДС трябва основание, с ДДС трябва номер', () => {
  const w = svyat(), f = (x) => w.pravi('2027-01-02', { tip: 'firma', firma: { ...FIRMA, ...x } });
  otkazva(() => f({ dds: 0, ddsNomer: '' }), /основанието/);
  otkazva(() => f({ ddsNomer: '' }), /ДДС номерът/);
  otkazva(() => f({ smetki: [] }), /банкова сметка/);
  otkazva(() => f({ eik: '209083826' }), /ЕИК/);
  f({ dds: 0, osnovanie: 'основание' });
  assert.deepEqual([w.s.nastroyki.dds, w.s.firma.ddsNomer], [0, '']);
  assert.deepEqual([eik('209083825'), eik('209083824'), eik('20908382')], ['209083825', null, null]);
});

test('пробният период се удължава само напред и докато няма фактура', () => {
  const w = svyat();
  otkazva(() => w.pravi('2027-01-10', { tip: 'proben', vhod: 'a', do: '2027-01-30', prichina: 'x' }), /след 30\.01\.2027/);
  otkazva(() => w.pravi('2027-01-10', { tip: 'proben', vhod: 'a', do: '2027-03-01' }), /причина/);
  w.pravi('2027-03-10', { tip: 'proben', vhod: 'a', do: '2027-04-10', prichina: 'събрание' }); // и след като е спрял
  assert.deepEqual([w.st('2027-04-10'), w.st('2027-04-11')], ['proben', 'gratisen']);
  assert.deepEqual([zaIzdavane(w.s, '2027-03-26'), zaIzdavane(w.s, '2027-03-27')], [[], ['a']]);
  w.pravi('2027-03-27', { tip: 'iskane', vhod: 'a' });
  otkazva(() => w.pravi('2027-03-27', { tip: 'proben', vhod: 'a', do: '2027-05-10', prichina: 'x' }), /още не е платена/);
  w.plati('2027-03-28', 1);
  otkazva(() => w.pravi('2027-03-28', { tip: 'proben', vhod: 'a', do: '2027-08-10', prichina: 'x' }), /подарете месеци/);
  otkazva(() => w.pravi('2027-03-28', { tip: 'proben', vhod: 'a', do: '2027-08-10', prichina: 'x' }, 'domoupravitel'), /само БУЛАДМИН/);
});

test('подарените месеци продължават платеното и следващата фактура е след тях', () => {
  const w = svyat();
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }); w.plati('2027-01-20', 1); // платен 31.01 до 27.02
  const p = w.pravi('2027-02-01', { tip: 'podarak', vhod: 'a', meseci: 2, prichina: 'за препоръка' });
  assert.deepEqual([p.ot, p.do, pokritDo(w.s, 'a')], ['2027-02-28', '2027-04-29', '2027-04-29']);
  assert.equal(sastoyanieNa(w.s, 'a', '2027-04-01').podaren, true);
  assert.equal(sledvasht(w.s, 'a', '2027-02-01').ot, '2027-04-30');
  const b = svyat(); // спрял вход: подаръкът тръгва от днес
  assert.deepEqual([b.pravi('2027-03-10', { tip: 'podarak', vhod: 'a', meseci: 1, prichina: 'x' }).do, b.st('2027-04-09')], ['2027-04-09', 'aktiven']);
});

test('отстъпка и своя цена важат до крайната си дата', () => {
  const w = svyat(), u = (uslovie) => w.pravi('2027-01-02', { tip: 'uslovie', vhod: 'a', uslovie, prichina: 'договорка' });
  u({ vid: 'otstapka', protsent: 10, do: null });
  assert.deepEqual(sledvasht(w.s, 'a', '2027-01-02').smetka, { tsena: 150, edinitsa: 'obekt', obekti: 13, redovno: 1950, protsent: 10, otstapka: 195, osnova: 1755, stavka: 20, danak: 351, obshto: 2106 });
  u({ vid: 'tsena', tseni: { mesechen: 100 }, do: '2027-01-30' });
  assert.equal(sledvasht(w.s, 'a', '2027-01-02').smetka.osnova, 1950); // периодът започва на 31.01
  u({ vid: 'tsena', tseni: { mesechen: 100 }, do: '2027-01-31' });
  assert.equal(sledvasht(w.s, 'a', '2027-01-02').smetka.osnova, 1300);
  u(null);
  assert.equal(sledvasht(w.s, 'a', '2027-01-02').smetka.osnova, 1950);
  otkazva(() => u({ vid: 'otstapka', protsent: 100 }), /от 1 до 90/);
});

test('плановете: най-малка сума, пробният отключва всичко, смяната важи от следващия период', () => {
  const m = { ...N, tseni: NACHALNI.tseni, minimum: NACHALNI.minimum };
  assert.deepEqual([smetka(m, 'osnoven', 'mesechen', 5).osnova, smetka(m, 'osnoven', 'mesechen', 5).minimum], [500, 500]);
  assert.deepEqual([smetka(m, 'razshiren', 'mesechen', 24).osnova, smetka(m, 'profesionalen', 'godishen', 24).osnova], [1800, 25200]);
  const w = svyat(m), nivo = (den) => nivoNa(w.s, 'a', den);
  assert.equal(nivo('2027-01-30'), 'profesionalen');
  assert.equal(nivo('2027-01-31'), 'razshiren');
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }); w.plati('2027-01-25', 1);
  w.pravi('2027-02-01', { tip: 'nivo', vhod: 'a', nivo: 'osnoven' }, 'domoupravitel');
  assert.deepEqual([nivo('2027-02-01'), nivo('2027-02-28')], ['razshiren', 'osnoven']);
  w.pravi('2027-02-02', { tip: 'nivo', vhod: 'a', nivo: 'profesionalen', vednaga: true }, 'domoupravitel'); // „веднага“ го може само операторът
  assert.equal(nivo('2027-02-02'), 'razshiren');
  w.pravi('2027-02-02', { tip: 'nivo', vhod: 'a', nivo: 'profesionalen', vednaga: true });
  assert.equal(nivo('2027-02-02'), 'profesionalen');
  assert.deepEqual([granitsa('osnoven', 'prenaem'), granitsa('razshiren', 'kontragenti'), nayMalak('mnogo'), nayMalak('kontragenti', 6)], [0, 20, 'profesionalen', 'razshiren']);
});

test('годишните абонаменти се изключват: нов не може, платеният остава, следващият е месечен', () => {
  const w = svyat();
  w.pravi('2027-01-10', { tip: 'plan', vhod: 'a', plan: 'godishen' }, 'domoupravitel');
  w.pravi('2027-01-20', { tip: 'iskane', vhod: 'a' }); w.plati('2027-01-20', 1);
  w.pravi('2027-01-21', { tip: 'nastroyki', nastroyki: { ...N, godishni: false } });
  assert.equal(w.st('2028-01-30'), 'aktiven');
  assert.equal(w.pravi('2028-01-20', { tip: 'iskane', vhod: 'a' }).plan, 'mesechen');
  otkazva(() => w.pravi('2028-01-20', { tip: 'vhod', vhod: 'b', ime: 'Б', eik: EIK, obekti: 2, plan: 'godishen', nivo: 'osnoven' }), /Годишните абонаменти/);
});

test('цените отпреди плановете се четат като една цена за всички', () => {
  const s = sastoyanie([{ n: 1, data: '2027-01-01', tip: 'nastroyki', nastroyki: { tseni: { mesechen: 100, godishen: null }, dds: 0 } }]);
  assert.equal(smetka(s.nastroyki, 'osnoven', 'mesechen', 2).osnova, 200);
});
