import test from 'node:test';
import assert from 'node:assert/strict';
import { napravi, moiteObekti, upravlenieto, knigata, horaV, roliNa, Greshka } from '../../public/portal/src/portal.js';
import { mandat, nayKasenKray, vpisvane, danniZaObshtinata, predavane, posledenIzbor } from '../../public/portal/src/organi.js';
import { moga } from '../../public/portal/src/prava.js';
import { plyusMesetsi } from '../../public/portal/src/srokove.js';
import { idObekt, idSgrada } from '../../public/portal/src/kais.js';
import { triImena, razdeliIme } from '../../public/portal/src/deklaratsii.js';
import { primer } from '../../public/portal/src/primer.js';

const DNES = '2026-12-24';
const V = 20000;
const kato = (koy, dnes = DNES) => ({ koy, dnes, vnoska: V });
const otkazva = (f, re) => assert.throws(f, (e) => e instanceof Greshka && re.test(e.message), String(re));
const chlen = (ime, oshte = {}) => ({ ime, telefon: '0888 000 000', imeyl: 'nov@example.com', ...oshte });
const SAVET = {
  tip: 'izbor', organ: 'upravlenie', vid: 'savet', sabranie: '2026-12-20', ot: '2026-12-20', do: '2028-12-20', predstaveni: 80, za: 60, protokol: 'Протокол 4',
  chlenove: [chlen('Анна Макетова Образна', { predsedatel: true, potrebitel: 'u5' }), chlen('Нов Член Първи'), chlen('Нов Член Втори')],
};
const DEKL = {
  povod: 'pridobivane', vid: 'chovek', ime: 'Мария Примерова Тестова', plosht: '66,7', prednaznachenie: 'жилище', idealni: '8,12', ot: '2026-12-15', zhivee: true, verno: true,
  domakinstvo: [{ ime: 'Никола Примеров Тестов' }, { ime: '' }],
};

test('месеците изтичат на същото число или в последния ден', () => {
  assert.equal(nayKasenKray('2026-03-10'), '2028-03-10');
  assert.equal(nayKasenKray('2028-02-29'), '2030-02-28');
  assert.equal(plyusMesetsi('2026-01-31', 1), '2026-02-28');
  assert.equal(plyusMesetsi('2026-03-31', -1), '2026-02-28');
});

test('избор: съставът, мандатът и мнозинството са по закона', () => {
  const s = primer();
  const pravi = (promeni) => () => napravi(s, { ...SAVET, ...promeni }, kato('u2'));
  assert.equal(posledenIzbor(pravi({})(), 'upravlenie').do, '2028-12-20');
  otkazva(pravi({ do: '2028-12-21' }), /две години/);
  otkazva(pravi({ chlenove: SAVET.chlenove.slice(0, 2) }), /нечетен/);
  otkazva(pravi({ chlenove: SAVET.chlenove.map((x) => ({ ...x, predsedatel: false })) }), /председател/);
  otkazva(pravi({ za: 50 }), /повече от 50%/);
  otkazva(pravi({ za: 85 }), /представените/);
  otkazva(pravi({ sabranie: '2026-12-25', ot: '2026-12-25' }), /бъдещето/);
  otkazva(pravi({ chlenove: [chlen('Елена Скицова Пробна', { predsedatel: true }), ...SAVET.chlenove.slice(1)] }), /вече е в „Контрол“/);
  const kasier = { ...SAVET, organ: 'kasier', vid: 'kasier', do: '', za: 45, chlenove: [chlen('Нов Касиер Трети')] };
  otkazva(() => napravi(s, kasier, kato('u2')), /роднинска/);
  assert.equal(posledenIzbor(napravi(s, { ...kasier, nesvarzani: true }, kato('u2')), 'kasier').do, null);
});

test('правата следват избора: старият председател ги губи, новият ги получава', () => {
  const s = napravi(primer(), SAVET, kato('u2'));
  assert.ok(moga(s, 'u5', 'organi.zapishi', { dnes: DNES }));
  assert.ok(!moga(s, 'u2', 'organi.zapishi', { dnes: DNES }));
  assert.deepEqual(roliNa(s, 'u2', DNES), ['Собственик']);
});

test('след края на мандата управлението работи до нов избор', () => {
  const s = primer();
  assert.ok(moga(s, 'u2', 'organi.zapishi', { dnes: '2027-06-01' }));
  const i = posledenIzbor(s, 'upravlenie');
  assert.equal(mandat(i, DNES).srok, '2027-02-03');
  assert.equal(mandat(i, '2027-02-10').st, 'skoro');
  assert.equal(mandat(i, '2027-02-11').st, 'iztekal');
});

test('общината: подаване, указание, вписване и промяна след него', () => {
  let s = primer();
  assert.equal(vpisvane(s, V).st, 'vpisano');
  assert.equal(vpisvane(s, V + 1).st, 'promyana'); // и новата вноска за ремонт се заявява
  s = napravi(s, SAVET, kato('u2'));
  assert.equal(vpisvane(s, V).st, 'promyana');
  const stapka = (k) => { s = napravi(s, { tip: 'obshtina', data: DNES, ...k }, kato('u5')); };
  otkazva(() => stapka({ stapka: 'vpisano', nomer: '1' }), /не следва/);
  otkazva(() => stapka({ stapka: 'podadeno' }), /входящия номер/);
  stapka({ stapka: 'podadeno', nomer: '77' });
  assert.equal(vpisvane(s, V).srok, '2027-01-07');
  stapka({ stapka: 'ukazanie', belezhka: 'Липсва протокол.' });
  assert.equal(vpisvane(s, V).st, 'ukazanie');
  stapka({ stapka: 'podadeno', nomer: '78' });
  stapka({ stapka: 'vpisano', nomer: 'К-1' });
  assert.equal(vpisvane(s, V).st, 'vpisano');
  assert.equal(predavane(s), '2027-01-08');
  assert.equal(predavane(primer()), null);
});

test('към общината не отива имейл на контрольора и касиера', () => {
  const [u, k, ks] = danniZaObshtinata(primer(), V).organi;
  assert.ok(u.chlenove.every((c) => c.imeyl));
  assert.ok([...k.chlenove, ...ks.chlenove].every((c) => !('imeyl' in c)));
});

test('собственикът вижда само своите обекти и своите декларации', () => {
  const s = primer();
  assert.deepEqual(moiteObekti(s, 'u1', DNES).map((o) => o.id), ['3', '10']);
  assert.deepEqual(moiteObekti(s, 'u1', DNES)[0].deklaratsii.map((d) => d.podal), ['u1']);
  assert.equal(moiteObekti(s, 'u1', DNES)[1].deklaratsiya.srok, '2026-12-30');
  otkazva(() => napravi(s, { tip: 'deklaratsiya', obekt: '7', danni: DEKL }, kato('u1')), /право/);
  for (const u of ['u1', 'u4', 'u6']) otkazva(() => knigata(s, u, DNES), /чл. 7/); // u6 е касиерът
  for (const u of ['u2', 'u3', 'u5']) assert.equal(knigata(s, u, DNES).length, 7);
});

test('новият собственик не вижда нищо от стария, а старият губи достъп', () => {
  let s = napravi(primer(), { tip: 'kraydostap', vrazka: 'v1', do: '2026-12-23' }, kato('u2'));
  s = napravi(s, { tip: 'dostap', obekt: '3', imeyl: 'Nov@Example.com', ime: 'Нов Собственик', rolya: 'sobstvenik', ot: DNES }, kato('u2'));
  const nov = s.hora.at(-1);
  assert.equal(nov.imeyl, 'nov@example.com');
  assert.deepEqual(moiteObekti(s, nov.id, DNES)[0].deklaratsii, []);
  assert.deepEqual(moiteObekti(s, 'u1', DNES).map((o) => o.id), ['10']);
  assert.deepEqual(horaV(s, '3', null, DNES), { lica: 0, deca: 0, zhivotni: 0 });
});

test('контактите: имейлът на контрольора не се показва без съгласие', () => {
  const s = primer();
  const kontrol = () => upravlenieto(s, 'u1', DNES, V).organi[1].chlenove[0];
  assert.equal(kontrol().imeyl, '');
  assert.ok(!JSON.stringify(upravlenieto(s, 'u1', DNES, V)).includes('elena@'));
  assert.ok(upravlenieto(s, 'u1', DNES, V).organi[0].chlenove.every((c) => c.imeyl && c.telefon));
  otkazva(() => upravlenieto(s, 'няма-такъв', DNES, V), /достъп/);
});

test('декларация: подаване, връщане, ново подаване и вписване', () => {
  let s = primer();
  const podai = (danni) => napravi(s, { tip: 'deklaratsiya', obekt: '10', danni: { ...DEKL, ...danni } }, kato('u1'));
  otkazva(() => podai({ verno: false }), /верни/);
  otkazva(() => podai({ ime: 'Мария' }), /трите имена/);
  otkazva(() => podai({ vid: 'firma', eik: '12' }), /9 или 13/);
  otkazva(() => podai({ zhivotni: [{ vid: 'Куче', broy: '1' }] }), /паспорт/);
  otkazva(() => podai({ zhivee: false }), /обитатели/);
  otkazva(() => podai({ deca: '2' }), /под 6/);
  s = podai({});
  const id = s.deklaratsii.at(-1).id;
  assert.equal(s.deklaratsii.at(-1).danni.idealni, 8120);
  assert.equal(s.deklaratsii.at(-1).danni.domakinstvo.length, 1); // празният ред отпада
  otkazva(() => podai({}), /чака вписване/);
  otkazva(() => napravi(s, { tip: 'vpishi', id }, kato('u3')), /право/); // контрольорът само чете
  const varnata = napravi(s, { tip: 'varni', id, prichina: 'Проверете площта.' }, kato('u2'));
  assert.equal(moiteObekti(varnata, 'u1', DNES)[1].deklaratsiya.st, 'zle');
  s = napravi(s, { tip: 'vpishi', id }, kato('u2'));
  assert.equal(moiteObekti(s, 'u1', DNES)[1].deklaratsiya.st, 'ok');
  assert.deepEqual(horaV(s, '10', null, DNES), { lica: 2, deca: 0, zhivotni: 0 });
  assert.ok(!JSON.stringify(s.dnevnik).includes('Никола'));
});

test('трите имена са отделни полета, а липсата на бащино се отбелязва', () => {
  const x = { sobstveno: ' Иван ', bashtino: 'Петров', familno: 'Пробен' };
  assert.equal(triImena(x, 'Имена.').ime, 'Иван Петров Пробен');
  otkazva(() => triImena({ ...x, bashtino: '' }, 'Имена.'), /няма такова по документ/);
  assert.equal(triImena({ ...x, bashtino: '', bezBashtino: true }, 'Имена.').ime, 'Иван Пробен');
  otkazva(() => triImena({ ...x, familno: '' }, 'Имена.'), /фамилно/);
  assert.deepEqual(razdeliIme({ ime: 'Анна Макетова Образна-Първа' }), { sobstveno: 'Анна', bashtino: 'Макетова', familno: 'Образна-Първа' });
});

test('получена декларация: домоуправителят я въвежда с начина и датата', () => {
  const s = primer(), v = s.vrazki.find((x) => x.potrebitel === 'u1' && x.obekt === '10' && !x.spryan), { verno, ...danni } = DEKL;
  const k = { tip: 'deklaratsiya_za', obekt: '10', vrazka: v.id, nachin: 'hartiya', poluchena: '2026-12-20', danni }, za = (o, koy = 'u2') => napravi(s, { ...k, ...o }, kato(koy));
  const d = za({}).deklaratsii.at(-1);
  assert.deepEqual([d.st, d.vavel, d.podal, d.nachin, d.poluchena, d.data], ['podadena', 'u2', 'u1', 'hartiya', '2026-12-20', '2026-12-20']);
  otkazva(() => za({}, 'u1'), /право/);
  otkazva(() => za({ nachin: 'telefon' }), /как е получена/);
  otkazva(() => za({ poluchena: '2026-12-25' }), /бъдещето/);
  otkazva(() => za({ nachin: 'imeyl', otImeyl: 'chuzhd@example.com' }), /не е в книгата/);
  assert.equal(za({ nachin: 'imeyl', otImeyl: s.hora.find((x) => x.id === 'u1').imeyl }).deklaratsii.at(-1).nachin, 'imeyl');
  assert.equal(za({ nachin: 'drug', otImeyl: 'chuzhd@example.com' }).deklaratsii.at(-1).otImeyl, 'chuzhd@example.com');
});

test('получена декларация от човек извън списъка: влиза в книгата без достъп, имейлът се добавя после', () => {
  const { verno, ...danni } = { ...DEKL, ime: 'Стоил Хартиен Пробен' };
  let s = napravi(primer(), { tip: 'deklaratsiya_za', obekt: '2', rolya: 'sobstvenik', nachin: 'hartiya', poluchena: '2026-12-20', danni }, kato('u2'));
  const p = s.hora.at(-1), d = s.deklaratsii.at(-1);
  assert.deepEqual([p.ime, p.imeyl], ['Стоил Хартиен Пробен', '']);
  s = napravi(s, { tip: 'vpishi', id: d.id }, kato('u2'));
  assert.equal(horaV(s, '2', null, DNES).lica, 2);
  s = napravi(s, { tip: 'dostap', ime: 'Стоил Хартиен Пробен', imeyl: 'stoil@example.com', rolya: 'sobstvenik', obekt: '2', ot: DNES }, kato('u2'));
  assert.equal(s.hora.filter((x) => x.ime === p.ime).length, 1);
  assert.equal(s.hora.find((x) => x.id === p.id).imeyl, 'stoil@example.com');
});

test('бройката за таксата: чакащата декларация се брои само при вписване', () => {
  const s = primer();
  assert.deepEqual(horaV(s, '8', null, DNES), { lica: 0, deca: 0, zhivotni: 0 });
  assert.deepEqual(horaV(s, '8', 2, DNES), { lica: 2, deca: 0, zhivotni: 1 });
  assert.deepEqual(horaV(s, '3', null, DNES), { lica: 3, deca: 1, zhivotni: 0 });
});

test('домакинството на обитателя се брои за таксата', () => {
  const danni = { ...DEKL, povod: 'naem', zhivee: false, domakinstvo: [], deca: '1', obitateli: [{ ime: 'Наемател Първи Пробен', domakinstvo: 'Наемател Втори Пробен, Наемател Трети Пробен', ot: '2026-12-16' }] };
  const s = napravi(primer(), { tip: 'deklaratsiya', obekt: '10', danni }, kato('u1'));
  assert.deepEqual(horaV(s, '10', s.deklaratsii.at(-1).id, DNES), { lica: 3, deca: 1, zhivotni: 0 });
});

test('идентификатори от кадастъра', () => {
  assert.equal(idSgrada(' 00000.1234.567.1 '), '00000.1234.567.1');
  assert.equal(idObekt('00000.1234.567.1.12', '00000.1234.567.1'), '00000.1234.567.1.12');
  otkazva(() => idObekt('00000.1234.567.2.12', '00000.1234.567.1'), /не е в тази сграда/);
  otkazva(() => idObekt('00000.1234.567.1'), /пет числа/);
  otkazva(() => napravi(primer(), { tip: 'obekt', obekt: '12', identifikator: '00000.1234.567.1.1', plosht: '69,8', prednaznachenie: 'жилище' }, kato('u2')), /Друг обект/);
});
