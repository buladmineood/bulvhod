// Абонаментът на входовете за БулВход. Приход е на БУЛАДМИН ЕООД и няма общо с парите във фондовете на входа.
// Записите само се добавят, състоянието се смята от тях, както в касата.
import { format } from '../../kasa/src/pari.js';
import { validnaData, pokazhiData } from '../../kasa/src/dati.js';
import { dobaviDni, dniMezhdu, krayNaPeriod } from './srokove.js';

export class Greshka extends Error {}
const iska = (uslovie, tekst) => { if (!uslovie) throw new Greshka(tekst); };
const tekst = (x, kakvo) => { iska(typeof x === 'string' && x.trim() !== '', kakvo); return x.trim(); };

export const DOSTAVCHIK = 'БУЛАДМИН ЕООД';
export const PLANOVE = {
  mesechen: { ime: 'Месечен', meseci: 1, na: 'на месец' },
  godishen: { ime: 'Годишен', meseci: 12, na: 'на година' },
};
export const EDINITSI = { obekt: 'за всеки обект', vhod: 'за целия вход' };
export const ROLI = { buladmin: 'БУЛАДМИН', domoupravitel: 'Домоуправител' };
export const PRAVA = {
  nastroyki: ['buladmin'],
  vhod: ['buladmin'],
  iskane: ['buladmin'],
  faktura: ['buladmin'],
  plateno: ['buladmin'],
  storno: ['buladmin'],
  otkazhi_iskane: ['buladmin'],
  obekti: ['buladmin'],
  plan: ['domoupravitel', 'buladmin'],
  prekrati: ['domoupravitel', 'buladmin'],
  vazobnovi: ['domoupravitel', 'buladmin'],
};

/** Цените и данъкът нарочно са празни: определя ги БУЛАДМИН. Дните са предложение и се сменят от екрана. */
export const NACHALNI = {
  tseni: { mesechen: null, godishen: null }, edinitsa: 'obekt', dds: null, iban: '',
  probniDni: 30, dniPredi: 14, gratisniDni: 14,
};

/** Какво може входът. Другите модули питат само `pozvoleno`. */
const VINAGI = ['pregled', 'svalyane', 'deklaratsiya', 'abonament'];
const PALEN = ['proben', 'aktiven', 'gratisen'];
export const pozvoleno = (sastoyanieNaVhoda, deystvie) => VINAGI.includes(deystvie) || PALEN.includes(sastoyanieNaVhoda.st);

export function sastoyanie(dnevnik) {
  const s = { nastroyki: NACHALNI, vhodove: new Map(), iskaniya: new Map(), posledna: '' };
  for (const z of dnevnik) {
    if (z.data > s.posledna) s.posledna = z.data;
    const v = s.vhodove.get(z.vhod);
    const i = s.iskaniya.get(z.iskane);
    switch (z.tip) {
      case 'nastroyki': s.nastroyki = z.nastroyki; break;
      case 'vhod': s.vhodove.set(z.vhod, { id: z.vhod, ime: z.ime, eik: z.eik, obekti: z.obekti, plan: z.plan, ot: z.data, probenDo: z.probenDo, prekraten: null }); break;
      case 'obekti': v.obekti = z.obekti; break;
      case 'plan': v.plan = z.plan; bezFaktura(s, v.id); break;
      case 'prekrati': v.prekraten = z.data; bezFaktura(s, v.id); break;
      case 'vazobnovi': v.prekraten = null; break;
      case 'iskane': s.iskaniya.set(z.nomer, { ...z, st: 'chaka', faktura: null, plateno: null }); break;
      case 'faktura': i.faktura = { nomer: z.nomer, data: z.dataFaktura }; break;
      case 'plateno': Object.assign(i, { st: 'plateno', plateno: { data: z.dataPlashtane, referentsiya: z.referentsiya }, predi: { ot: i.ot, do: i.do, den: i.den }, ot: z.ot, do: z.do, den: z.den }); break;
      case 'storno': Object.assign(i, { st: 'chaka', plateno: null, ...i.predi }); break;
      case 'otkazhi_iskane': i.st = 'otkazano'; break;
      default: throw new Error(`Непознат запис ${z.tip}`);
    }
  }
  return s;
}

const naVhoda = (s, vhod) => [...s.iskaniya.values()].filter((i) => i.vhod === vhod);
export const otvoreno = (s, vhod) => naVhoda(s, vhod).find((i) => i.st === 'chaka') ?? null;
// Смяна на план и прекратяване отказват чакащото искане, ако за него още няма фактура.
function bezFaktura(s, vhod) { const i = otvoreno(s, vhod); if (i && !i.faktura) i.st = 'otkazano'; }
const poslednoPlateno = (s, vhod) => naVhoda(s, vhod).filter((i) => i.st === 'plateno').at(-1) ?? null;

/** До кой ден е покрит входът: платеният период или пробният, което е по-късно. */
export const pokritDo = (s, vhod) => {
  const p = poslednoPlateno(s, vhod);
  const proben = s.vhodove.get(vhod).probenDo;
  return p && p.do > proben ? p.do : proben;
};

/** Състоянието на входа в деня `den`: proben, aktiven, gratisen, ogranichen или prekraten. */
export function sastoyanieNa(s, vhod, den) {
  const v = s.vhodove.get(vhod);
  const kray = pokritDo(s, vhod);
  const gratisDo = dobaviDni(kray, s.nastroyki.gratisniDni);
  const st = den <= kray ? (den > v.probenDo ? 'aktiven' : 'proben')
    : v.prekraten ? 'prekraten' : den <= gratisDo ? 'gratisen' : 'ogranichen';
  return { st, kray, gratisDo, prekraten: v.prekraten };
}

/** Сумата за един период: без данък, данък и общо. */
export function smetka(nastroyki, plan, obekti) {
  const tsena = nastroyki.tseni[plan];
  if (tsena === null || nastroyki.dds === null) return null;
  const osnova = nastroyki.edinitsa === 'obekt' ? tsena * obekti : tsena;
  const danak = Math.round((osnova * nastroyki.dds) / 100);
  return { tsena, edinitsa: nastroyki.edinitsa, obekti, osnova, stavka: nastroyki.dds, danak, obshto: osnova + danak };
}

/** Какво липсва, за да се издаде искане за плащане. */
export function lipsva(nastroyki, plan) {
  const l = [];
  if (nastroyki.tseni[plan] === null) l.push(`цена за ${PLANOVE[plan].ime.toLowerCase()} абонамент`);
  if (nastroyki.dds === null) l.push('дали БУЛАДМИН начислява ДДС');
  if (!nastroyki.iban) l.push('банкова сметка');
  return l;
}

/** Входовете, на които в деня `den` трябва да се издаде искане за следващия период. */
export const zaIzdavane = (s, den) => [...s.vhodove.values()].filter((v) => !v.prekraten && !otvoreno(s, v.id)
  && dniMezhdu(den, pokritDo(s, v.id)) <= s.nastroyki.dniPredi).map((v) => v.id);

/**
 * Уведомленията, които се полагат точно в деня `den`. Модулът не праща нищо:
 * имейл системата вика функцията веднъж на ден и по `klyuch` познава вече пратените.
 */
export function uvedomleniya(s, den) {
  const u = [];
  for (const v of s.vhodove.values()) {
    const { st, kray, gratisDo } = sastoyanieNa(s, v.id, den);
    const i = otvoreno(s, v.id);
    const dobavi = (vid, danni) => u.push({ vid, vhod: v.id, iskane: i?.nomer ?? null, klyuch: `${v.id}|${vid}|${i?.nomer ?? kray}`, ...danni });
    if (v.prekraten) { if (den === kray) dobavi('kray_na_abonamenta', { do: kray }); continue; }
    if (i && i.data === den) dobavi('iskane', { suma: i.smetka.obshto, padezh: i.padezh });
    if (i && dobaviDni(i.padezh, -3) === den && i.data !== den) dobavi('napomnyane', { suma: i.smetka.obshto, padezh: i.padezh });
    if (st === 'gratisen' && dobaviDni(kray, 1) === den) dobavi('prosrochen', { ogranichavaneSled: gratisDo });
    if (st === 'ogranichen' && dobaviDni(gratisDo, 1) === den) dobavi('ogranichen', {});
  }
  return u;
}

/** Готовият разход за касата на входа. Минава през одобрение от домоуправителя като всеки друг. */
export function razhodZaKasata(i) {
  iska(i.faktura, 'Първо трябва да има издадена фактура.');
  return { tip: 'razhod', fond: 'poddrazhka', vid: 'V', suma: i.smetka.obshto, dostavchik: DOSTAVCHIK, dokument: `Фактура ${i.faktura.nomer} от ${pokazhiData(i.faktura.data)}` };
}

/** IBAN без интервали, ако контролното число излиза; иначе null. */
export function iban(t) {
  const x = String(t ?? '').replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(x) || (x.startsWith('BG') && x.length !== 22)) return null;
  const cifri = (x.slice(4) + x.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  return BigInt(cifri) % 97n === 1n ? x : null;
}

const imaPlan = (p) => Object.hasOwn(PLANOVE, String(p));
function proveriNastroyki(n) {
  iska(n?.tseni && typeof n.iban === 'string', 'Попълнете цените и сроковете.');
  for (const p of Object.keys(PLANOVE)) iska(n.tseni[p] === null || (Number.isSafeInteger(n.tseni[p]) && n.tseni[p] > 0), 'Цената трябва да е по-голяма от нула. Оставете полето празно, ако още не е решена.');
  iska(Object.hasOwn(EDINITSI, String(n.edinitsa)), 'Изберете за какво е цената.');
  iska([null, 0, 20].includes(n.dds), 'Изберете дали се начислява ДДС.');
  iska(n.iban === '' || iban(n.iban) === n.iban, 'Проверете IBAN: контролното число не излиза.');
  for (const [k, ime, max] of [['probniDni', 'Пробните дни', 365], ['dniPredi', 'Дните за искане преди края', 28], ['gratisniDni', 'Дните след края', 90]]) iska(Number.isInteger(n[k]) && n[k] >= 0 && n[k] <= max, `${ime} трябва да са между 0 и ${max}.`);
}

/** Проверява командата и връща новия запис. Не променя подадения дневник. */
export function sazday(dnevnik, k, { rolya, koy, vhod = null, dnes }) {
  const s = sastoyanie(dnevnik);
  const z = { n: dnevnik.length + 1, data: dnes, koy, rolya, tip: k.tip };
  iska(Object.hasOwn(PRAVA, String(k.tip)), 'Непознато действие.');
  iska(PRAVA[k.tip].includes(rolya), `Това може да направи само ${PRAVA[k.tip].map((r) => ROLI[r]).join(' или ')}.`);
  iska(validnaData(dnes), 'Въведете дата.');
  iska(dnes >= s.posledna, `Последният запис е от ${pokazhiData(s.posledna || dnes)} По-ранна дата не може.`);

  const i = 'iskane' in k ? s.iskaniya.get(k.iskane) : null;
  if ('iskane' in k) iska(i, 'Няма такова искане за плащане.');
  const idVhod = i ? i.vhod : k.vhod;
  const v = s.vhodove.get(idVhod);
  if (!['nastroyki', 'vhod'].includes(k.tip)) iska(v, 'Няма такъв вход.');
  if (rolya === 'domoupravitel') iska(idVhod === vhod, 'Може да променяте само абонамента на Вашия вход.');

  switch (k.tip) {
    case 'nastroyki': proveriNastroyki(k.nastroyki); return { ...z, nastroyki: k.nastroyki };
    case 'vhod':
      iska(!v, 'Този вход вече има абонамент.');
      iska(imaPlan(k.plan), 'Изберете план.');
      iska(Number.isInteger(k.obekti) && k.obekti > 0, 'Въведете колко обекта има входът.');
      return { ...z, vhod: tekst(k.vhod, 'Въведете вход.'), ime: tekst(k.ime, 'Въведете име на входа.'), eik: (k.eik ?? '').trim(), obekti: k.obekti, plan: k.plan, probenDo: dobaviDni(dnes, s.nastroyki.probniDni - 1) };
    case 'plan': {
      iska(imaPlan(k.plan) && k.plan !== v.plan, 'Това е сегашният план.');
      const o = otvoreno(s, v.id);
      iska(!o?.faktura, `За искане № ${o?.nomer} вече има фактура по сегашния план. Платете я или поискайте от БУЛАДМИН да я анулира.`);
      return { ...z, vhod: v.id, plan: k.plan };
    }
    case 'obekti': iska(Number.isInteger(k.obekti) && k.obekti > 0, 'Въведете колко обекта има входът.'); return { ...z, vhod: v.id, obekti: k.obekti };
    case 'prekrati': iska(!v.prekraten, 'Абонаментът вече е прекратен.'); return { ...z, vhod: v.id };
    case 'vazobnovi': iska(v.prekraten, 'Абонаментът не е прекратен.'); return { ...z, vhod: v.id };
    case 'iskane': break;
    case 'faktura': {
      iska(i.st !== 'otkazano', 'Искането е отказано.');
      iska(!i.faktura, 'Фактурата вече е записана.');
      const nomer = String(k.nomer ?? '').trim();
      iska(/^\d{10}$/.test(nomer), 'Номерът на фактурата е от 10 цифри, например 0000000123.');
      iska(![...s.iskaniya.values()].some((x) => x.faktura?.nomer === nomer), 'Фактура с този номер вече е записана.');
      iska(validnaData(k.dataFaktura) && k.dataFaktura <= dnes, 'Датата на фактурата не може да е в бъдещето.');
      return { ...z, iskane: i.nomer, nomer, dataFaktura: k.dataFaktura };
    }
    case 'plateno': {
      iska(i.st === 'chaka', i.st === 'plateno' ? 'Искането вече е платено.' : 'Искането е отказано.');
      iska(k.suma === i.smetka.obshto, `Искането е за ${format(i.smetka.obshto)}. Отбележете го, когато е получена точно тази сума.`);
      iska(validnaData(k.dataPlashtane) && k.dataPlashtane <= dnes, 'Датата на плащането не може да е в бъдещето.');
      iska(k.dataPlashtane >= i.data, 'Плащането не може да е преди искането.');
      // Платено след ограничаването: периодът тръгва от плащането, за да не се плаща за дни без достъп.
      const kasno = k.dataPlashtane > i.ot && sastoyanieNa(s, i.vhod, k.dataPlashtane).st === 'ogranichen';
      const period = kasno
        ? { ot: k.dataPlashtane, do: krayNaPeriod(k.dataPlashtane, PLANOVE[i.plan].meseci), den: Number(k.dataPlashtane.slice(8)) }
        : { ot: i.ot, do: i.do, den: i.den };
      return { ...z, iskane: i.nomer, dataPlashtane: k.dataPlashtane, referentsiya: tekst(k.referentsiya, 'Въведете номер или основание на превода от извлечението.'), ...period };
    }
    case 'storno': {
      iska(i.st === 'plateno', 'Искането не е платено.');
      iska(naVhoda(s, i.vhod).filter((x) => x.st !== 'otkazano').at(-1) === i, 'Има по-ново искане за този вход. Първо откажете него.');
      return { ...z, iskane: i.nomer, prichina: tekst(k.prichina, 'Напишете причина.') };
    }
    case 'otkazhi_iskane':
      iska(i.st === 'chaka', 'Може да се откаже само неплатено искане.');
      return { ...z, iskane: i.nomer, prichina: tekst(k.prichina, i.faktura ? 'За искането има фактура. Напишете номера на кредитното известие.' : 'Напишете причина.') };
    default: throw new Error(k.tip);
  }

  // Искане за плащане за следващия период.
  iska(!v.prekraten, 'Абонаментът е прекратен.');
  iska(!otvoreno(s, v.id), 'Вече има неплатено искане за този вход.');
  const l = lipsva(s.nastroyki, v.plan);
  iska(l.length === 0, `Първо въведете: ${l.join(', ')}.`);
  const { st, kray, gratisDo } = sastoyanieNa(s, v.id, dnes);
  const posl = poslednoPlateno(s, v.id);
  // Без прекъсване периодът продължава от последния покрит ден. След ограничаване тръгва наново.
  const prekasnat = st === 'ogranichen';
  const ot = prekasnat ? dnes : dobaviDni(kray, 1);
  const den = !prekasnat && posl?.do === kray ? posl.den : Number(ot.slice(8));
  const padezh = prekasnat ? dobaviDni(dnes, s.nastroyki.gratisniDni) : dnes <= kray ? kray : gratisDo;
  return { ...z, vhod: v.id, nomer: s.iskaniya.size + 1, plan: v.plan, den, ot, do: krayNaPeriod(ot, PLANOVE[v.plan].meseci, den), padezh, smetka: smetka(s.nastroyki, v.plan, v.obekti) };
}
