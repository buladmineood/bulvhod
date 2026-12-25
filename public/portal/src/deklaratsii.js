// Декларацията за книгата на етажната собственост по чл. 7, ал. 3 ЗУЕС.
// Полетата са тези от образеца, утвърден със Заповед № РД-02-14-1294 от 1 декември 2023 г. на МРРБ.
// Единственото извън него е броят деца под 6 години: нужен е за таксата (чл. 51, ал. 2).
import { iska, tekst, imeyl } from './greshka.js';
import { plyusDni } from './srokove.js';
import { validnaData, pokazhiData } from '../../kasa/src/dati.js';

export const SROK_DNI = 15; // чл. 7, ал. 3
export const POVODI = {
  pridobivane: 'Придобих собственост или право на ползване',
  naem: 'Отдадох обекта под наем или в него живее друг човек',
  promyana: 'Промяна в отсъствията или обитателите',
};

const tseloChislo = (x, kakvo) => { const n = Number(x || 0); iska(Number.isInteger(n) && n >= 0 && n <= 99, kakvo); return n; };
const data = (x, kakvo) => { iska(validnaData(x), kakvo); return x; };
const popalneni = (redove) => (redove ?? []).filter((r) => r && Object.entries(r).some(([k, x]) => k !== 'bezBashtino' && String(x ?? '').trim() !== ''));
const imena = (x, kakvo) => { const t = tekst(x, kakvo); iska(t.includes(' '), `Напишете трите имена, а не само „${t}“.`); return t; };
/** Собствено, бащино и фамилно име поотделно, както ги иска чл. 7. Старите записи са с едно поле `ime`. */
export function triImena(r, kakvo) {
  if (r.sobstveno === undefined && r.familno === undefined) return { ime: imena(r.ime, kakvo) };
  const sobstveno = tekst(r.sobstveno, `${kakvo} Липсва собствено име.`), familno = tekst(r.familno, `${kakvo} Липсва фамилно име на ${r.sobstveno}.`), bashtino = String(r.bashtino ?? '').trim().replace(/\s+/g, ' ');
  iska(bashtino || r.bezBashtino, `Въведете бащиното име на ${sobstveno} ${familno} или отбележете, че няма такова по документ.`);
  return { ime: [sobstveno, bashtino, familno].filter(Boolean).join(' '), sobstveno, bashtino, familno };
}
/** „Иван Петров Иванов“ → трите полета; за старите записи и за имената от профила. */
export function razdeliIme(r) {
  if (r?.sobstveno !== undefined) return { sobstveno: r.sobstveno, bashtino: r.bashtino, familno: r.familno, bezBashtino: !r.bashtino };
  const x = String(r?.ime ?? '').trim().split(/\s+/).filter(Boolean);
  return x.length > 2 ? { sobstveno: x[0], bashtino: x[1], familno: x.slice(2).join(' ') } : { sobstveno: x[0] ?? '', bashtino: '', familno: x[1] ?? '' };
}
const chovekIliFirma = (r, kakvo) => (String(r.firma ?? '').trim() ? { ime: tekst(r.firma, kakvo), firma: true } : triImena(r, kakvo));
/** Имена, разделени със запетая. */
const imenata = (x) => String(x ?? '').split(',').map((t) => t.trim()).filter(Boolean);
/** „4,215“ → 4215 хилядни от процента, както в касата. */
export function idealni(x) {
  const m = /^(\d{1,3})(?:[.,](\d{1,3}))?$/.exec(String(x ?? '').replace(/[\s%]/g, ''));
  const n = m ? Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0')) : 0;
  iska(n > 0 && n <= 100_000, 'Въведете идеалните части в проценти, например 4,215.');
  return n;
}
function litse(vid, x, kakvo) {
  if (vid !== 'firma') return { vid: 'chovek', ...triImena(x, kakvo), eik: '' };
  const eik = String(x.eik ?? '').replace(/\s/g, '');
  iska(/^(\d{9}|\d{13})$/.test(eik), 'ЕИК или БУЛСТАТ е от 9 или 13 цифри.');
  return { vid: 'firma', ime: tekst(x.ime, 'Въведете наименованието на фирмата.'), eik };
}

/** Проверява и подрежда попълненото. `rolya` е от членството: sobstvenik или polzvatel. */
export function proveri(f, rolya) {
  iska(POVODI[f.povod], 'Изберете защо подавате декларацията.');
  const plosht = Number(String(f.plosht ?? '').replace(',', '.'));
  iska(plosht > 0 && plosht < 100_000, 'Въведете застроената площ в квадратни метри, например 64,20.');
  const d = {
    povod: f.povod, rolya, plosht, prednaznachenie: tekst(f.prednaznachenie, 'Въведете предназначението, например „жилище“.'),
    idealni: idealni(f.idealni),
    podatel: litse(f.vid, f, 'Въведете трите си имена.'),
    ot: data(f.ot, 'Въведете от коя дата ползвате обекта.'),
    imeyl: imeyl(f.imeyl, false),
    zhivee: f.vid !== 'firma' && Boolean(f.zhivee),
    sasobstvenitsi: popalneni(f.sasobstvenitsi).map((r) => chovekIliFirma(r, 'Въведете трите имена на съсобственика.')),
    domakinstvo: popalneni(f.domakinstvo).map((r) => triImena(r, 'Въведете трите имена на всеки член на домакинството.')),
    otsastvie: popalneni(f.otsastvie).map((r) => {
      const x = { koy: tekst(r.koy, 'Напишете кой отсъства.'), ot: data(r.ot, 'Въведете начало на отсъствието.'), do: data(r.do, 'Въведете край на отсъствието.') };
      iska(x.do >= x.ot, 'Краят на отсъствието е преди началото.');
      return x;
    }),
    prava: rolya === 'polzvatel' ? String(f.prava ?? '').trim() : '',
    obitateli: popalneni(f.obitateli).map((r) => {
      const x = { ...chovekIliFirma(r, 'Въведете трите имена на всеки обитател.'), domakinstvo: imenata(r.domakinstvo).map((t) => imena(t, '')).join(', '), ot: data(r.ot, 'Въведете от коя дата живее обитателят.'), do: r.do ? data(r.do, 'Проверете крайната дата на обитателя.') : null };
      iska(!x.do || x.do >= x.ot, 'Обитателят не може да се отпише преди да е вписан.');
      return x;
    }),
    zhivotni: popalneni(f.zhivotni).map((r) => {
      const x = { vid: tekst(r.vid, 'Напишете вида на животното.'), broy: tseloChislo(r.broy, 'Проверете броя на животните.'), pasport: String(r.pasport ?? '').trim() };
      iska(x.broy > 0, 'Въведете броя на животните.');
      iska(!/куче/i.test(x.vid) || x.pasport, 'За куче се вписва номерът на ветеринарния паспорт (чл. 7, ал. 6).');
      return x;
    }),
    deca: tseloChislo(f.deca, 'Проверете броя на децата.'),
  };
  iska(d.domakinstvo.length === 0 || d.zhivee, 'Членовете на домакинството са хората, които живеят с Вас в обекта. Ако не живеете там, впишете живеещите като обитатели.');
  iska(d.deca <= d.domakinstvo.length + d.obitateli.reduce((s, x) => s + 1 + imenata(x.domakinstvo).length, 0), 'Децата под 6 години са повече от вписаните хора.');
  iska(f.verno, 'Потвърдете, че данните са верни.');
  return d;
}

/** Колко души и животни идват от една декларация към дадена дата. */
export function broy(d, dnes) {
  return {
    lica: (d.zhivee ? 1 + d.domakinstvo.length : 0) + d.obitateli.filter((x) => x.ot <= dnes && (!x.do || x.do >= dnes)).reduce((s, x) => s + 1 + imenata(x.domakinstvo).length, 0),
    deca: d.deca,
    zhivotni: d.zhivotni.reduce((s, x) => s + x.broy, 0),
  };
}

/** Как е стигнала декларацията до домоуправителя, когато не е подадена през платформата. */
export const NACHINI = { hartiya: 'На хартия, с подпис', imeyl: 'По имейл от адрес в книгата', drug: 'По имейл от друг адрес, с електронен подпис' };
/** Въведената от управлението декларация пази как и кога е получена. */
export function poluchena(k, imeylVKnigata, dnes) {
  const nachin = k.nachin;
  iska(NACHINI[nachin], 'Изберете как е получена декларацията.');
  const x = { nachin, poluchena: data(k.poluchena, 'Въведете кога е получена.') };
  iska(x.poluchena <= dnes, 'Датата на получаване е в бъдещето.');
  if (nachin === 'hartiya') return x;
  x.otImeyl = imeyl(k.otImeyl, true, 'Въведете имейла, от който е дошла.');
  // Подписът отпада само когато адресът вече е вписан в книгата.
  iska(nachin !== 'imeyl' || imeylVKnigata.includes(x.otImeyl), 'Този адрес не е в книгата. Изберете „от друг адрес“, за което трябва електронен подпис.');
  return x;
}

/** Докъде е декларацията на един човек за един обект. */
export function sastoyanieNa(vrazka, negovi, dnes) {
  const p = negovi.at(-1);
  if (p?.st === 'podadena') return { st: 'chaka', tekst: `Подадена на ${pokazhiData(p.data)} Домоуправителят трябва да я впише.` };
  if (p?.st === 'varnata') return { st: 'zle', tekst: `Върната за поправка: ${p.prichina}` };
  if (p?.st === 'vpisana') return { st: 'ok', tekst: `Вписана в книгата на ${pokazhiData(p.vpisanaNa)}` };
  const srok = plyusDni(vrazka.ot, SROK_DNI);
  return srok < dnes
    ? { st: 'zle', srok, tekst: 'Няма подадена декларация, а 15-дневният срок е минал.' }
    : { st: 'chaka', srok, tekst: `Подайте декларация до ${pokazhiData(srok)}` };
}
