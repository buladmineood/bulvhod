// Кого и кога уведомява входът. Тук се решава само какво да се прати; пощата и телефоните са в src/.
// Известие: { klyuch, vid, komu: [номера на хора] | null за външен имейл, imeyl, zaglavie, redove, kam }.
import { deystva, moga } from '../prava.js';
import { posledenIzbor } from '../organi.js';
import { tochno, mig } from './obshto.js';
import { plyusDni, plyusMesetsi } from '../srokove.js';
import { sastoyanieNa } from '../deklaratsii.js';
import { zatvorena, glasoveNa } from './ankety.js';
import { mesetsi } from './naemi.js';

import { pokazhiData, pokazhiPeriod } from '../../../kasa/src/dati.js';
import { format } from '../../../kasa/src/pari.js';

/** Видовете, които човек изключва от профила си. Поканите за събрание остават по имейл винаги. */
export const VIDOVE = { sabraniya: 'Общи събрания', ankety: 'Анкети', signali: 'Сигнали и отговори', sabitiya: 'Събития и спирания', pari: 'Такси и плащания', dokumenti: 'Документи и декларации', upravlenie: 'Работа на управлението' };
export const VINAGI_PO_POSHTA = ['sabraniya'];

export const sDostapSega = (s, dnes) => [...new Set(s.vrazki.filter((v) => v.obekt !== null && !v.spryan && deystva(v, dnes)).map((v) => v.potrebitel))];
const sPravo = (s, pravo, dnes) => s.hora.map((x) => x.id).filter((id) => moga(s, id, pravo, { dnes }));
const vsichki = (s, dnes) => [...new Set([...sDostapSega(s, dnes), ...sPravo(s, 'moduli.vizhda', dnes)])];
const koga = (d, ot) => `${pokazhiData(d)}${ot ? ` от ${ot} ч.` : ''}`;
const red = (...x) => x.filter(Boolean);
const tochki = (x) => x.tochki.map((t, i) => `${i + 1}. ${t.zaglavie}`);

/** Веднага след запис `z`. `m` е състоянието с него. */
export function vednaga(m, z, s, dnes) {
  const d = z.d, izhod = [], vodyat = sPravo(s, 'moduli.vodi', dnes).filter((x) => x !== z.koy), upravlyavat = sPravo(s, 'moduli.upravlyava', dnes).filter((x) => x !== z.koy);
  const n = (vid, komu, zaglavie, redove, kam) => { if (komu.length) izhod.push({ klyuch: `${z.n}|${izhod.length}`, vid, komu, zaglavie, redove, kam }); };
  const signal = () => m.signali.find((x) => x.id === d.id), podatel = (x) => (x.podal !== z.koy && s.hora.some((y) => y.id === x.podal) ? [x.podal] : []);
  switch (z.tip) {
    case 'dekl_napomni': {
      for (const id of d.vrazki) {
        const v = s.vrazki.find((x) => x.id === id), o = s.obekti.find((x) => x.id === v.obekt), srok = plyusDni(v.ot, 15);
        n('dokumenti', [v.potrebitel], `Подайте декларация за ${o.ime}`, [`Срокът по чл. 7, ал. 3 ЗУЕС ${srok < dnes ? 'беше' : 'е'} ${pokazhiData(srok)}`, 'Подава се от „Моите обекти“ или на хартия при домоуправителя.', 'За неподадена декларация законът предвижда глоба от общината (чл. 55, ал. 3).'], 'moite');
      }
      break;
    }
    case 'signal_nov': { const x = m.signali.at(-1); n('signali', vodyat, `Нов сигнал: ${x.zaglavie}`, red(x.kade, x.opisanie, x.gost && `Подаден от стикера от ${x.gost.ime}, ${x.gost.telefon}.`), `signali/${x.id}`); break; }
    case 'signal_vazlozhi': {
      const x = signal(), k = m.kontragenti.find((y) => y.id === d.kontragent);
      n('signali', podatel(x), `Работи се по сигнала: ${x.zaglavie}`, red(k ? `Възложен е на ${k.ime}.` : 'Поема го домоуправителят.', d.srok && `Очаква се до ${pokazhiData(d.srok)}`), `signali/${x.id}`);
      if (d.pismo && k?.imeyl) izhod.push({ klyuch: `${z.n}|k`, vid: 'vanshno', komu: null, imeyl: k.imeyl, zaglavie: `${x.zaglavie}, ${s.es.ime}`, redove: red(s.es.adres, x.kade, x.opisanie, d.srok && `Очакваме ви до ${pokazhiData(d.srok)}`, `Домоуправител: ${z.ime}`), kam: null });
      break;
    }
    case 'signal_otgovor': { const x = signal(); n('signali', x.podal === z.koy ? vodyat : podatel(x), `Отговор по сигнала: ${x.zaglavie}`, [d.tekst], `signali/${x.id}`); break; }
    case 'signal_otvori': { const x = signal(); n('signali', x.podal === z.koy ? vodyat : podatel(x), `Сигналът е отворен пак: ${x.zaglavie}`, [d.tekst], `signali/${x.id}`); break; }
    case 'signal_reshen': { const x = signal(), pokazali = x.iAz.filter((y) => y !== z.koy); n('signali', [...new Set([...podatel(x), ...pokazali])], `Решено: ${x.zaglavie}`, [d.tekst], x.vidim || x.podal !== 'gost' ? `signali/${x.id}` : 'signali'); break; }
    case 'anketa_nova': if (d.pisma.otkrivane) { const x = m.ankety.at(-1); n('ankety', sDostapSega(s, dnes), `Анкета: ${d.vapros}`, red(d.podrobno, d.otgovori.join(', '), `Гласува се до ${koga(d.do.slice(0, 10))} ${d.do.slice(11)} ч.`), `ankety/${x.id}`); } break;
    case 'anketa_rezultat': { const x = m.ankety.find((y) => y.id === d.id); if (x.pisma.kray) n('ankety', sDostapSega(s, dnes), `Резултат от анкетата: ${x.vapros}`, x.otgovori.map((o, i) => `${o}: ${d.rezultat[i]}`), `ankety/${x.id}`); break; }
    case 'sabranie_pokana': { const x = m.sabraniya.find((y) => y.id === d.id); n('sabraniya', vsichki(s, dnes), `Покана за общо събрание на ${pokazhiData(x.data)}`, [`${koga(x.data, x.chas)}, ${x.myasto}`, 'Дневен ред:', ...tochki(x), 'Ако не може да дойдете, упълномощете писмено друг човек. Един човек представлява най-много трима собственици.', `Имейл на управлението: ${x.imeyl}`], `sabraniya/${x.id}`); break; }
    case 'sabranie_otmeni': { const x = m.sabraniya.find((y) => y.id === d.id); if (x.postavena) n('sabraniya', vsichki(s, dnes), `Отменено е събранието на ${pokazhiData(x.data)}`, [d.prichina], `sabraniya/${x.id}`); break; }
    case 'sabranie_protokol': { const x = m.sabraniya.find((y) => y.id === d.id); n('sabraniya', vsichki(s, dnes), `Готов е протоколът от събранието на ${pokazhiData(x.data)}`, red(...x.tochki.map((t, i) => `${i + 1}. ${t.zaglavie}`), x.neprisastveno.length > 0 && `Който не е бил на събранието, гласува до ${pokazhiData(plyusDni(x.data, 7))} по точки ${x.neprisastveno.map((y) => y + 1).join(', ')}.`), `sabraniya/${x.id}`); break; }
    case 'sabitie_novo': case 'sabitie_promeni': if (d.pisma.vednaga) n('sabitiya', d.vizhda === 'vsichki' ? vsichki(s, dnes) : sPravo(s, 'moduli.vizhda', dnes), `${z.tip === 'sabitie_promeni' ? 'Промяна: ' : ''}${d.zaglavie}, ${pokazhiData(d.data)}`, red(`${koga(d.data, d.ot)}${d.do ? ` до ${d.do} ч.` : ''}`, d.podrobno), 'kalendar'); break;
    case 'sabitie_otmeni': { const x = m.sabitiya.find((y) => y.id === d.id); if (x.pisma.vednaga || x.pisma.den) n('sabitiya', x.vizhda === 'vsichki' ? vsichki(s, dnes) : sPravo(s, 'moduli.vizhda', dnes), `Отменено: ${x.zaglavie}`, [koga(x.data, x.ot)], 'kalendar'); break; }
    case 'zaemane_novo': { const x = m.zaemaniya.at(-1); if (x.st === 'chaka') n('upravlenie', upravlyavat, 'Заявка за общото помещение', [`${z.ime}, ${koga(d.data, d.ot)} до ${d.do} ч.`, d.tsel], 'zaemane'); break; }
    case 'zaemane_reshi': { const x = m.zaemaniya.find((y) => y.id === d.id); n('sabitiya', [x.koy].filter((y) => y !== z.koy), d.da ? 'Помещението е Ваше' : 'Помещението не е потвърдено', red(`${koga(x.data, x.ot)} до ${x.do} ч.`, d.prichina, d.da && x.tsena > 0 && `Цена: ${format(x.tsena)}. Плаща се при касиера.`), 'zaemane'); break; }
    case 'dok_iskane': n('upravlenie', vodyat, m.dokumenti.at(-1).otnosno, [`Поискан от ${z.ime}.`], 'dokumenti'); break;
    case 'lipsa_nov': if (d.chovek) n('dokumenti', [d.chovek], z.dok.otnosno, [`Издаден е с номер ${z.dok.nomer}. Сваля се от „Документи“.`], 'dokumenti'); break;
    case 'kontragent_iban': { const x = m.kontragenti.find((y) => y.id === d.id); n('upravlenie', sPravo(s, 'moduli.potvarzhdava', dnes).filter((y) => y !== z.koy), `Нова сметка на ${x.ime}`, ['Проверете я по телефон, който вече имате, а не по писмото с новата сметка. Важи след потвърждение от втори човек.'], 'kontragenti'); break; }
  }
  return izhod;
}

/** Записите в касата, които собственикът вижда само на телефона си: квитанцията и напомнянията се пращат отделно. */
export function otKasata(z, s, dnes) {
  const n = (komu, zaglavie, redove, kam) => (komu.length ? [{ klyuch: `k${z.n}`, vid: 'pari', komu, zaglavie, redove, kam, bezPismo: true }] : []);
  const naObekta = (id) => sDostapSega({ ...s, vrazki: s.vrazki.filter((v) => v.obekt === id) }, dnes);
  if (z.tip === 'plashtane') return n(naObekta(z.obekt), 'Записано е плащане', [`${s.obekti.find((o) => o.id === z.obekt).ime}, квитанция № ${z.nomer}`], 'moite');
  if (z.tip === 'nachislyavane') return n(sDostapSega(s, dnes), `Начислени са таксите за ${pokazhiPeriod(z.period)}`, [`Срок за плащане: ${pokazhiData(z.padezh)}`], 'moite');
  if (z.tip === 'otchet') return n(sDostapSega(s, dnes), `Публикуван е отчетът за ${pokazhiPeriod(z.period)}`, [], 'otcheti');
  return [];
}

const den = (d, chas = '18:00') => `${d}T${chas}`;
/**
 * Напомнянията по час. Връща всички с миг `koga` (българско време), и минали, и бъдещи; викащият праща
 * непратените от последните два дни и се буди за най-близкото бъдещо.
 */
export function poChas(m, kasa, s, tochno_, { avtomatichno = true } = {}) {
  const dnes = tochno_.slice(0, 10), izhod = [], vodyat = sPravo(s, 'moduli.vodi', dnes), upravlyavat = sPravo(s, 'moduli.upravlyava', dnes);
  const n = (klyuch, koga_, vid, komu, zaglavie, redove, kam) => { if (komu.length) izhod.push({ klyuch, koga: koga_, vid, komu, zaglavie, redove, kam }); };
  for (const x of m.sabraniya) if (x.st === 'pokaneno' && !x.otmeneno) n(`sabranie|${x.id}|den`, den(plyusDni(x.data, -1)), 'sabraniya', vsichki(s, dnes), `Утре има общо събрание, ${x.chas} ч.`, [x.myasto, 'Дневен ред:', ...tochki(x)], `sabraniya/${x.id}`);
  for (const x of m.ankety) if (x.pisma.den && !x.zatvorena && !x.rezultat) {
    const negolasuvali = sDostapSega(s, dnes).filter((id) => glasoveNa(x, s, id, dnes).some((za) => !x.glasove.some((g) => g.za === za)));
    n(`anketa|${x.id}|den`, tochno(mig(x.do) - 86_400_000), 'ankety', negolasuvali, `Последен ден за анкетата: ${x.vapros}`, [`Гласува се до ${pokazhiData(x.do.slice(0, 10))} ${x.do.slice(11)} ч.`], `ankety/${x.id}`);
  }
  for (const x of m.sabitiya) if (!x.otmeneno) {
    const komu = x.vizhda === 'vsichki' ? vsichki(s, dnes) : sPravo(s, 'moduli.vizhda', dnes), kade = red(`${koga(x.data, x.ot)}${x.do ? ` до ${x.do} ч.` : ''}`, x.podrobno);
    if (x.pisma.den) n(`sabitie|${x.id}|${x.data}|den`, den(plyusDni(x.data, -1)), 'sabitiya', komu, `Утре: ${x.zaglavie}`, kade, 'kalendar');
    if (x.pisma.chasa && x.ot) n(`sabitie|${x.id}|${x.data}|${x.ot}`, tochno(mig(`${x.data}T${x.ot}`) - 7_200_000), 'sabitiya', komu, `След два часа: ${x.zaglavie}`, kade, 'kalendar');
  }
  if (!avtomatichno) return izhod;
  for (const x of m.saorazheniya) if (!x.spryano) {
    for (const dni of [30, 7]) n(`proverka|${x.id}|${x.sledvashta}|${dni}`, den(plyusDni(x.sledvashta, -dni), '09:00'), 'upravlenie', vodyat, `Предстои проверка: ${x.ime}`, [`Срокът е ${pokazhiData(x.sledvashta)}`], 'poddrazhka');
    n(`proverka|${x.id}|${x.sledvashta}|0`, den(plyusDni(x.sledvashta, 1), '09:00'), 'upravlenie', vodyat, `Минал срок за проверка: ${x.ime}`, [`Срокът беше ${pokazhiData(x.sledvashta)}`], 'poddrazhka');
  }
  for (const x of m.signali) if (x.srok && x.st !== 'reshen') n(`signal|${x.id}|${x.srok}`, den(plyusDni(x.srok, 1), '09:00'), 'upravlenie', vodyat, `Минал срок по сигнал: ${x.zaglavie}`, [`Срокът беше ${pokazhiData(x.srok)}`], `signali/${x.id}`);
  for (const x of m.dokumenti) if (x.srok && !x.priklyuchen && !x.anuliran) n(`dok|${x.nomer}`, den(plyusDni(x.srok, -2), '09:00'), 'upravlenie', vodyat, `Наближава срок: ${x.otnosno}`, [`${x.nomer}, срок ${pokazhiData(x.srok)}`], 'dokumenti');
  for (const x of m.dogovori) if (x.do && !x.prekraten) n(`dogovor|${x.id}|${x.do}`, den(plyusDni(x.do, -60), '09:00'), 'upravlenie', upravlyavat, `Договорът изтича на ${pokazhiData(x.do)}`, [x.predmet], 'kontragenti');
  for (const x of m.naemi) {
    if (x.do && !x.prekraten) n(`naem|${x.id}|${x.do}`, den(plyusDni(x.do, -60), '09:00'), 'upravlenie', upravlyavat, `Договорът за наем изтича на ${pokazhiData(x.do)}`, [x.predmet, x.naematel], `naemi/${x.id}`);
    const kasier = posledenIzbor(s, 'kasier')?.chlenove.map((c) => c.potrebitel).filter(Boolean) ?? [];
    for (const y of mesetsi(x, kasa, dnes)) if (y.plateno < y.suma) n(`naem|${x.id}|${y.period}|dalg`, den(plyusDni(y.padezh, 1), '09:00'), 'upravlenie', [...new Set([...upravlyavat, ...kasier])], `Неплатен наем за ${pokazhiPeriod(y.period)}`, [`${x.predmet}, ${x.naematel}: ${format(y.suma - y.plateno)}`], `naemi/${x.id}`);
  }
  // Декларациите: пет дни преди срока, в деня след него и още два пъти през месец.
  for (const v of s.vrazki) if (v.obekt !== null && !v.spryan && deystva(v, dnes)) {
    const x = sastoyanieNa(v, s.deklaratsii.filter((d) => d.vrazka === v.id), dnes), o = s.obekti.find((y) => y.id === v.obekt);
    if (!x.srok) continue;
    for (const [i, d] of [plyusDni(x.srok, -5), plyusDni(x.srok, 1), plyusMesetsi(x.srok, 1), plyusMesetsi(x.srok, 2)].entries()) n(`deklaratsiya|${v.id}|${i}`, den(d, '10:00'), 'dokumenti', [v.potrebitel], `${i ? 'Липсва декларация' : 'Подайте декларация'} за ${o.ime}`, [`Срокът по чл. 7, ал. 3 ЗУЕС ${i ? 'беше' : 'е'} ${pokazhiData(x.srok)}`, 'Подава се от „Моите обекти“ или на хартия при домоуправителя.'], 'moite');
  }
  return izhod;
}
export const DVA_DNI = 2 * 86_400_000;
/** Кои са за сега и кога е следващото. `prateno(klyuch)` казва дали вече е тръгнало. */
export function razpredeli(spisak, tochno_, prateno) {
  const ot = tochno(mig(tochno_) - DVA_DNI);
  return { sega: spisak.filter((x) => x.koga <= tochno_ && x.koga > ot && !prateno(x.klyuch)), sledvashto: spisak.map((x) => x.koga).filter((k) => k > tochno_).sort()[0] ?? null };
}
/** Анкетите, чийто край е минал, а резултатът още не е записан. И кога свършва следващата. */
export const zaZatvaryane = (m, tochno_) => m.ankety.filter((x) => zatvorena(x, tochno_) && !x.rezultat).map((x) => x.id);
export const krayNaAnketa = (m, tochno_) => m.ankety.filter((x) => !zatvorena(x, tochno_)).map((x) => x.do).sort()[0] ?? null;
