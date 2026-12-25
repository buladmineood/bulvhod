import test from 'node:test';
import assert from 'node:assert/strict';
import { primer } from '../../public/portal/src/primer.js';
import { primer as primerKasa } from '../../public/kasa/src/primer.js';
import { sastoyanie as sastoyanieKasa, sazday as sazdayKasa } from '../../public/kasa/src/dnevnik.js';
import { primer as primerModuli } from '../../public/portal/src/moduli/primer.js';
import { sastoyanie } from '../../public/portal/src/moduli/dnevnik.js';
import { vModulite, vKasata } from '../../public/portal/src/zapis.js';
import { izgledModuli, vizhdaFayl } from '../../public/portal/src/moduli/izgled.js';
import { rezultat, kvorumNa, srokProtokol, golyamSobstvenik } from '../../public/portal/src/moduli/sabraniya.js';
import { broyGlasove } from '../../public/portal/src/moduli/ankety.js';
import { mesetsi } from '../../public/portal/src/moduli/naemi.js';
import { povtaryashtiZa, dyalNa } from '../../public/portal/src/moduli/kontragenti.js';
import { sabitiyaMezhdu, ics } from '../../public/portal/src/moduli/kalendar.js';
import { vednaga, poChas, razpredeli } from '../../public/portal/src/moduli/izvestiya.js';
import { chakaOtgovor, sastoyanieDok } from '../../public/portal/src/moduli/delo.js';
import { mig, praznik, pochiven, tochno, velikden } from '../../public/portal/src/moduli/obshto.js';

/** Вход, в който часовникът се мести: `v.pravi('u2', { tip }, '2027-01-04T10:00')`. */
function vhod({ prazen = false, nivo = 'profesionalen' } = {}) {
  const portal = primer(), kasa = primerKasa(), x = prazen ? { moduli: [], tayni: {} } : primerModuli(portal, kasa);
  const v = { portal, kasa, ...x, nivo, koga: '2027-01-04T10:00' };
  const okolo = (koy) => [{ id: koy, ime: portal.hora.find((h) => h.id === koy)?.ime ?? koy }, v.koga.slice(0, 10), new Date(mig(v.koga))];
  v.pravi = (koy, k, koga = v.koga, oshte = {}) => {
    v.koga = koga;
    const r = vModulite(v, k, ...okolo(koy), { nivo: v.nivo, tayni: v.tayni, ...oshte });
    v.moduli = [...v.moduli, r.zapis];
    if (r.taen) { const t = (v.tayni[r.taen.anketa] ??= []); t[r.taen.otgovor] = (t[r.taen.otgovor] ?? 0) + 1; }
    return r.zapis;
  };
  v.m = () => sastoyanie(v.moduli);
  v.izgled = (koy) => { const [p, dnes, sega] = okolo(koy); return izgledModuli(v.m(), { portal, kasa: sastoyanieKasa(v.kasa), p, dnes, sega, nivo: v.nivo, tayni: v.tayni }); };
  v.vKasa = (koy, k) => { const z = vKasata(v, k, ...okolo(koy)); v.kasa = [...v.kasa, z]; return z; };
  return v;
}
const otkazva = (f, re) => assert.throws(f, (e) => e.constructor.name === 'Greshka' && re.test(e.message), String(re));

test('празници, почивни дни и българско време', () => {
  assert.equal(velikden(2027), '2027-05-02');
  assert.equal(praznik('2027-04-30'), 'Разпети петък');
  assert.equal(praznik('2027-05-04'), null);
  assert.equal(pochiven('2027-01-04'), false);
  assert.equal(pochiven('2028-01-03'), true, '1 януари 2028 г. е събота');
  for (const t of ['2027-01-04T10:30', '2027-07-01T00:00']) assert.equal(tochno(mig(t)), t);
});

test('деловодство: номерата вървят по посока и година, издаденото не се трие', () => {
  const v = vhod({ prazen: true }), dok = (o = {}) => ({ tip: 'dok_nov', posoka: 'vh', otnosno: 'Писмо', ot: 'Община', ...o });
  assert.equal(v.pravi('u2', dok(), '2026-12-30T10:00').dok.nomer, 'ВХ-2026-001');
  assert.equal(v.pravi('u2', dok()).dok.nomer, 'ВХ-2026-002');
  assert.equal(v.pravi('u2', dok({ posoka: 'iz' })).dok.nomer, 'ИЗ-2026-001');
  assert.equal(v.pravi('u2', dok(), '2027-01-04T10:00').dok.nomer, 'ВХ-2027-001');
  v.pravi('u2', { tip: 'dok_anuliray', nomer: 'ВХ-2027-001', prichina: 'Двоен запис' });
  assert.equal(v.pravi('u2', dok()).dok.nomer, 'ВХ-2027-002');
  assert.equal(v.m().dokumenti.find((x) => x.nomer === 'ВХ-2027-001').anuliran, 'Двоен запис');
  otkazva(() => v.pravi('u2', { tip: 'dok_priklyuchi', nomer: 'ВХ-2027-001' }), /анулиран/);
  otkazva(() => v.pravi('u1', dok()), /Нямате право/);
  otkazva(() => v.pravi('u2', { tip: 'dok_avto', posoka: 'vh' }), /Непознато/);
  v.nivo = 'osnoven';
  otkazva(() => v.pravi('u2', dok({ srok: '2027-02-01' })), /Разширен/);
});

test('документ за задълженията: сумите са от касата, искането се приключва', () => {
  const v = vhod();
  otkazva(() => v.pravi('u1', { tip: 'dok_iskane', obekt: '10' }), /Вече сте поискали/);
  otkazva(() => v.pravi('u1', { tip: 'dok_iskane', obekt: '7' }), /свой обект/);
  assert.equal(v.izgled('u2').iskaniya.length, 1);
  const z = v.pravi('u2', { tip: 'lipsa_nov', obekt: '10', chovek: 'u1' });
  assert.match(z.dok.otnosno, z.d.redove.length ? /задълженията/ : /липса/);
  assert.equal(z.d.kod.length, 12);
  assert.equal(v.izgled('u2').iskaniya.length, 0);
  assert.equal(v.izgled('u1').spravki.length, 1);
  assert.equal(v.izgled('u3').spravki.length, 0);
});

test('общо събрание: покана, срок, кворум, гласове и протокол', () => {
  const v = vhod({ prazen: true });
  const k = { tip: 'sabranie_novo', data: '2027-01-14', chas: '19:00', myasto: 'Партер', imeyl: 'u@example.com', tochki: [{ vid: 'remont', zaglavie: 'Покрив' }, { vid: 'obiknoveno', zaglavie: 'Бюджет' }] };
  otkazva(() => v.pravi('u1', k), /Нямате право/);
  otkazva(() => v.pravi('u2', { ...k, data: '2027-03-03' }), /Освобождението/);
  otkazva(() => v.pravi('u2', { ...k, tochki: [] }), /дневния ред/);
  v.pravi('u2', k);
  assert.equal(v.izgled('u1').sabraniya.length, 0, 'черновата не се вижда');
  otkazva(() => v.pravi('u2', { tip: 'sabranie_pokana', id: 1, data: '2027-01-07', chas: '09:00', svidetel: 'Анна' }, '2027-01-07T10:00'), /най-ранният ден/);
  v.pravi('u2', { tip: 'sabranie_pokana', id: 1, data: '2027-01-06', chas: '09:00', svidetel: 'Анна' }, '2027-01-06T10:00');
  assert.equal(v.izgled('u1').sabraniya.length, 1);
  const vsichki = v.portal.obekti.map((o) => o.id), pris = (n, chrez = '') => Object.fromEntries(vsichki.slice(0, n).map((o) => [o, { ime: 'Име', chrez }]));
  const glas = (n, g) => Object.fromEntries(vsichki.slice(0, n).map((o) => [o, g]));
  const prot = { tip: 'sabranie_protokol', id: 1, kvorum: 'chas', predsedatel: 'Иван', protokolchik: 'Анна', prisastvie: pris(9), glasove: [glas(9, 'za'), glas(4, 'za')] };
  otkazva(() => v.pravi('u2', prot), /не е започнало/);
  v.koga = '2027-01-14T20:30';
  otkazva(() => v.pravi('u2', { ...prot, prisastvie: pris(3), glasove: [glas(3, 'za')] }), /Няма кворум/);
  otkazva(() => v.pravi('u2', { ...prot, prisastvie: pris(9, 'Един Човек') }), /трима/);
  otkazva(() => v.pravi('u2', { ...prot, neprisastveno: [1] }), /не допуска/);
  assert.equal(v.pravi('u2', { ...prot, neprisastveno: [0] }).dok.nomer, 'ПР-2027-001');
  const x = v.m().sabraniya[0];
  assert.equal(rezultat(x, 0, v.portal.obekti).prieto, true);
  assert.equal(rezultat(x, 1, v.portal.obekti).prieto, false, 'под половината от представените');
  assert.equal(srokProtokol(x), '2027-01-28', '7 дни след края на неприсъственото гласуване');
  otkazva(() => v.pravi('u2', { tip: 'sabranie_neprisastveno', id: 1, obekt: vsichki[0], ime: 'А', poluchena: '2027-01-16', nachin: 'hartiya', glasove: { 0: 'za' } }, '2027-01-16T10:00'), /не е бил/);
  const pred = rezultat(x, 0, v.portal.obekti).za;
  v.pravi('u2', { tip: 'sabranie_neprisastveno', id: 1, obekt: vsichki[10], ime: 'А', poluchena: '2027-01-16', nachin: 'hartiya', glasove: { 0: 'za' } });
  assert.ok(rezultat(v.m().sabraniya[0], 0, v.portal.obekti).za > pred);
  otkazva(() => v.pravi('u2', { tip: 'sabranie_neprisastveno', id: 1, obekt: vsichki[11], ime: 'А', poluchena: '2027-01-22', nachin: 'hartiya', glasove: { 0: 'za' } }, '2027-01-22T10:00'), /Срокът/);
  const vizhda = JSON.stringify(v.izgled('u1').sabraniya);
  assert.ok(!vizhda.includes('"ime":"Име"'), 'имената на присъствалите не излизат към всички');
});

test('кворумът пада след час и при един голям собственик става 75%', () => {
  const o = [{ id: 'a', idealni: 60_000 }, { id: 'b', idealni: 40_000 }], ot = '2020-01-01';
  assert.equal(kvorumNa({}, o, { b: {} }, 'chas').st, false);
  assert.equal(kvorumNa({}, o, { b: {} }, 'sled_chas').st, true);
  assert.equal(kvorumNa({}, o, { a: {} }, 'chas', true).st, false);
  assert.equal(golyamSobstvenik({ obekti: o, vrazki: [{ potrebitel: 'x', rolya: 'sobstvenik', obekt: 'a', ot, do: null }] }, '2027-01-01'), true);
});

test('анкети: един глас, резултат след края, тайният избор не е в дневника', () => {
  const v = vhod({ prazen: true }), nova = (o = {}) => ({ tip: 'anketa_nova', vapros: 'Цвят?', otgovori: ['Сиво', 'Крем'], pravo: 'obekt', data: '2027-01-10', chas: '20:00', vizhda: 'kray', ...o });
  v.pravi('u2', nova());
  v.pravi('u2', nova({ tayna: true, vapros: 'Тайна?' }));
  v.pravi('u1', { tip: 'anketa_glas', id: 1, za: '3', otgovor: 0 });
  otkazva(() => v.pravi('u1', { tip: 'anketa_glas', id: 1, za: '3', otgovor: 1 }), /Вече е гласувано/);
  otkazva(() => v.pravi('u1', { tip: 'anketa_glas', id: 1, za: '7', otgovor: 1 }), /за кой обект/);
  v.pravi('u1', { tip: 'anketa_glas', id: 2, za: '10', otgovor: 1 });
  assert.ok(!('otgovor' in v.moduli.at(-1).d));
  assert.ok(!JSON.stringify(v.moduli.at(-1)).includes('taen'));
  assert.equal(v.izgled('u1').ankety[0].broy, null, 'междинният резултат не се вижда');
  otkazva(() => v.pravi('u3', { tip: 'anketa_glas', id: 1, za: '1', otgovor: 1 }, '2027-01-10T20:00'), /приключило/);
  assert.deepEqual(v.izgled('u1').ankety[1].broy, [0, 1]);
  v.pravi('sistema', { tip: 'anketa_rezultat', id: 2 }, undefined, { sistema: true });
  assert.deepEqual(broyGlasove(v.m().ankety[1], {}), [0, 1], 'резултатът остава и без отделната сметка');
  v.nivo = 'osnoven';
  v.pravi('u2', nova({ data: '2027-02-01' }));
  otkazva(() => v.pravi('u2', nova({ data: '2027-02-01' })), /границата/);
});

test('сигнали: кой какво вижда и кой решава', () => {
  const v = vhod();
  const u1 = v.izgled('u1').signali, u3 = v.izgled('u3').signali, u2 = v.izgled('u2').signali;
  assert.equal(u2.length, 3);
  assert.equal(u3.some((x) => x.vid === 'oplakvane'), false, 'оплакването е само за управлението');
  const chuzhd = u1.find((x) => !x.moy);
  assert.ok(chuzhd && !('podalIme' in chuzhd) && chuzhd.hod.length === 0);
  otkazva(() => v.pravi('u1', { tip: 'signal_reshen', id: 2, tekst: 'Готово' }), /Нямате право/);
  otkazva(() => v.pravi('u1', { tip: 'signal_otgovor', id: 2, tekst: 'И аз' }), /подателят/);
  v.pravi('u2', { tip: 'signal_reshen', id: 2, tekst: 'Сменен е датчикът.' });
  v.pravi('u3', { tip: 'signal_otvori', id: 2, tekst: 'Пак спря.' });
  assert.equal(v.m().signali[1].st, 'raboti');
  const gost = { id: 'gost', ime: 'Гост' };
  const g = vModulite(v, { tip: 'signal_nov', opisanie: 'Не свети', myasto: 1, gost: { ime: 'Пощальон', telefon: '088' } }, gost, '2027-01-04', new Date(mig(v.koga)), { gost: true });
  assert.equal(g.zapis.d.gost.ime, 'Пощальон');
  otkazva(() => vModulite(v, { tip: 'dok_nov' }, gost, '2027-01-04', new Date(), { gost: true }), /Влезте/);
});

test('контрагенти: границата е по план, новата сметка иска втори човек', () => {
  const v = vhod({ nivo: 'osnoven' });
  v.pravi('u2', { tip: 'kontragent_nov', ime: 'Пети', deynost: 'ВиК' });
  otkazva(() => v.pravi('u2', { tip: 'kontragent_nov', ime: 'Шести', deynost: 'ВиК' }), /границата/);
  otkazva(() => v.pravi('u2', { tip: 'kontragent_iban', id: 1, iban: 'BG00' }), /IBAN/);
  v.pravi('u2', { tip: 'kontragent_iban', id: 1, iban: 'BG80 BNBG 9661 1020 3456 78' });
  assert.equal(v.m().kontragenti[0].iban, '');
  otkazva(() => v.pravi('u2', { tip: 'kontragent_potvardi', id: 1, da: true }), /втори човек/);
  v.pravi('u6', { tip: 'kontragent_potvardi', id: 1, da: true });
  assert.equal(v.m().kontragenti[0].iban, 'BG80BNBG96611020345678');
  assert.equal(v.izgled('u1').kontragenti.length, 0);
  assert.equal(v.izgled('u1').dogovori.length, 0);
  const p = povtaryashtiZa(vhod().m(), sastoyanieKasa(v.kasa), '2026-12');
  assert.ok(p.every((x) => x.vaveden), 'трите разхода за декември са въведени');
  assert.equal(povtaryashtiZa(vhod().m(), sastoyanieKasa(v.kasa), '2027-01').filter((x) => x.vaveden).length, 0);
  assert.equal(v.portal.obekti.reduce((s, o) => s + dyalNa(684000, o, v.portal.obekti), 0) - 684000 < 13, true);
});

test('наеми: месеците, плащането през касата, анексът и преотдаването', () => {
  const v = vhod(), n = () => v.m().naemi, k = () => sastoyanieKasa(v.kasa);
  assert.deepEqual(mesetsi(n()[0], k(), '2027-01-04').map((x) => [x.period, x.st]), [['2026-11', 'ok'], ['2026-12', 'zle'], ['2027-01', 'chaka']]);
  const prihod = (o = {}) => ({ tip: 'prihod', vid: 'IV', fond: 'poddrazhka', myasto: 'smetka_poddrazhka', suma: 6000, ot: 'Реклама Пример АД', dokument: 'Наем', vrazka: { vid: 'naem', id: 1, period: '2026-12' }, prevod: 'ref-1', ...o });
  v.vKasa('u6', prihod());
  assert.equal(mesetsi(n()[0], k(), '2027-01-04')[1].st, 'ok');
  otkazva(() => v.vKasa('u6', prihod({ prevod: 'ref-2' })), /вече са записани/);
  otkazva(() => v.vKasa('u6', prihod({ vrazka: { vid: 'naem', id: 1, period: '2027-01' } })), /превод вече е записан/);
  otkazva(() => v.vKasa('u6', prihod({ prevod: undefined, vrazka: { vid: 'naem', id: 2, period: '2026-12' } })), /платен преди/);
  v.pravi('u2', { tip: 'naem_aneks', id: 1, ot: '2027-02-01', naem: 7000 });
  assert.deepEqual(mesetsi(n()[0], k(), '2027-02-10').map((x) => x.suma), [6000, 6000, 6000, 7000]);
  otkazva(() => v.pravi('u2', { tip: 'naem_preotdaden', id: 1, koy: 'Друг', chast: 'Половината', ot: '2027-01-01' }), /не може да се преотдава/);
  otkazva(() => v.pravi('u2', { tip: 'naem_preotdaden', id: 2, koy: 'Друг', tsyaloto: true, ot: '2027-01-01' }), /съгласие/);
  v.pravi('u2', { tip: 'naem_prekrati', id: 1, data: '2027-01-31', prichina: 'По взаимно съгласие' });
  assert.equal(mesetsi(n()[0], k(), '2027-06-01').length, 3, 'след края не се начислява');
  assert.ok(!JSON.stringify(v.izgled('u1').naemi).includes('Наемов'));
});

test('заемане по час: часовете не се застъпват, чуждите се виждат без име', () => {
  const v = vhod(), k = { tip: 'zaemane_novo', zala: 1, data: '2027-01-10', ot: '15:00', do: '18:00', tsel: 'Рожден ден' };
  assert.equal(v.pravi('u1', k).d.tsena, 900);
  otkazva(() => v.pravi('u3', { ...k, ot: '17:30', do: '19:00' }), /зает/);
  otkazva(() => v.pravi('u3', { ...k, ot: '20:00', do: '23:00' }), /отворено/);
  const chuzhdo = v.izgled('u4').zaemaniya[0];
  assert.ok(!('ime' in chuzhdo) && !('tsel' in chuzhdo));
  v.pravi('u2', { tip: 'zaemane_reshi', id: 1, da: true });
  v.pravi('u3', { ...k, ot: '18:00', do: '19:00' });
  otkazva(() => v.pravi('u3', { tip: 'zaemane_otkazhi', id: 1 }), /само своя/);
  v.nivo = 'osnoven';
  otkazva(() => v.pravi('u3', { ...k, data: '2027-01-11' }), /план/);
});

test('календар: събира датите от модулите и ги дава като файл', () => {
  const v = vhod(), za = (u) => sabitiyaMezhdu(v.izgled(u), '2027-01-01', '2027-01-31', { padezhDen: 15 });
  const imena = za('u1').map((x) => x.tekst);
  for (const x of ['Нова година', 'Спиране на топлата вода', 'Падеж на таксите', 'Край на анкета']) assert.ok(imena.includes(x), x);
  assert.ok(!imena.includes('Общо събрание'), 'черновата не е в календара');
  v.pravi('u2', { tip: 'sabranie_pokana', id: 1, data: '2027-01-04', chas: '09:00', svidetel: 'Анна' });
  assert.ok(za('u1').some((x) => x.tekst === 'Общо събрание'));
  const f = ics(za('u1'), 'Вход');
  assert.match(f, /DTSTART:20270108T070000Z/);
  assert.equal(f.split('BEGIN:VEVENT').length - 1, za('u1').length);
});

test('поддръжка: следващата проверка се смята, Основният план има три съоръжения', () => {
  const v = vhod({ nivo: 'osnoven' });
  assert.equal(v.m().saorazheniya[2].sledvashta, '2027-05-14');
  otkazva(() => v.pravi('u2', { tip: 'saorazhenie_novo', ime: 'Хидрофор', naMesetsi: 6, sledvashta: '2027-02-01' }), /границата/);
  otkazva(() => v.pravi('u2', { tip: 'proverka_zapishi', id: 2, data: '2027-01-05' }), /бъдещето/);
});

test('помощникът води сигнали, но не и договори; касата е недостъпна за чужд превод в брой', () => {
  const v = vhod();
  v.portal.vrazki.push({ id: 'v99', potrebitel: 'u4', rolya: 'pomoshtnik', obekt: null, prava: ['moduli'], ot: '2026-12-01', do: null });
  v.pravi('u4', { tip: 'signal_vazlozhi', id: 3 });
  otkazva(() => v.pravi('u4', { tip: 'dogovor_nov', kontragent: 1 }), /Нямате право/);
  assert.ok(!('iban' in v.izgled('u4').kontragenti[0]));
  assert.throws(() => sazdayKasa(v.kasa, { tip: 'plashtane', obekt: '1', myasto: 'kasa', suma: 100, prevod: 'x' }, { rolya: 'kasier', koy: 'К', sega: new Date(mig(v.koga)) }), /не влиза в касата/);
});

test('файл се отваря само ако записът му се вижда', () => {
  const v = vhod(), id = 'abcdefgh12345678';
  v.pravi('u1', { tip: 'signal_nov', vid: 'oplakvane', opisanie: 'Боклук', faylove: [{ id, ime: 'снимка.jpg' }] });
  assert.equal(vizhdaFayl(v.izgled('u1'), id), true);
  assert.equal(vizhdaFayl(v.izgled('u2'), id), true);
  assert.equal(vizhdaFayl(v.izgled('u3'), id), false);
});

test('известия: кого уведомява всеки запис и кога са напомнянията', () => {
  const v = vhod(), z = v.pravi('u1', { tip: 'signal_nov', opisanie: 'Теч в мазето' }), s = v.portal, d = '2027-01-04';
  assert.deepEqual(vednaga(v.m(), z, s, d).map((x) => x.komu), [['u2']]);
  const o = v.pravi('u2', { tip: 'signal_vazlozhi', id: 4, kontragent: 1, pismo: true });
  assert.deepEqual(vednaga(v.m(), o, s, d).map((x) => x.komu ?? x.imeyl), [['u1'], 'lift@example.com']);
  const r = () => razpredeli(poChas(v.m(), sastoyanieKasa(v.kasa), s, v.koga), v.koga, () => false);
  const klyuchove = poChas(v.m(), sastoyanieKasa(v.kasa), s, v.koga).map((x) => x.klyuch);
  for (const x of ['anketa|2|den', 'sabitie|1|2027-01-08|den', 'proverka|1|2027-01-20|7', 'naem|1|2026-12|dalg']) assert.ok(klyuchove.includes(x), x);
  assert.equal(klyuchove.some((x) => x.startsWith('sabranie')), false, 'черновата не се напомня');
  assert.ok(r().sledvashto > v.koga);
  v.koga = '2027-01-07T18:05';
  assert.ok(r().sega.some((x) => x.klyuch === 'sabitie|1|2027-01-08|den'));
  assert.equal(poChas(v.m(), sastoyanieKasa(v.kasa), s, v.koga, { avtomatichno: false }).some((x) => /^(naem|dogovor|proverka|deklaratsiya)/.test(x.klyuch)), false);
  const a = poChas(v.m(), sastoyanieKasa(v.kasa), s, v.koga).find((x) => x.klyuch === 'anketa|2|den');
  assert.ok(!a.komu.includes('u6') && a.komu.includes('u1'), 'гласувалият не получава напомняне');
});

test('напомняне за декларация: до един човек най-много веднъж на ден', () => {
  const v = vhod(), bez = v.portal.vrazki.filter((x) => x.obekt !== null && !x.spryan && v.portal.hora.find((h) => h.id === x.potrebitel).imeyl && !v.portal.deklaratsii.some((d) => d.vrazka === x.id)), k = { tip: 'dekl_napomni', vrazki: bez.map((x) => x.id) };
  assert.ok(bez.length > 1);
  otkazva(() => v.pravi('u1', k), /право/);
  const z = v.pravi('u2', k, '2027-01-04T10:00');
  assert.equal(z.d.vrazki.length, bez.length);
  assert.ok(vednaga(v.m(), z, v.portal, '2027-01-04').length > 0);
  otkazva(() => v.pravi('u2', k), /вече е писано днес/);
  v.pravi('u2', k, '2027-01-05T10:00');
});

test('деловодство: отговор чакат писмата и исканията, не сигналите и проверките', () => {
  const v = vhod(), dnes = '2027-01-04', chakat = v.m().dokumenti.filter(chakaOtgovor).map((x) => x.tip);
  assert.ok(chakat.length && chakat.every((x) => ['dok_nov', 'dok_iskane'].includes(x)));
  for (const x of v.m().dokumenti.filter((y) => y.posoka === 'vh' && !chakaOtgovor(y))) assert.equal(sastoyanieDok(x, dnes)[0], 'ok', x.nomer);
});
