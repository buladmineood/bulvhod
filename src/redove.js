// Състоянието на входа като редове в списъците на SharePoint и обратно.
// Източникът е в колоната „Запис“; останалите колони са за четене от хора и за предаване на входа.
import { sastoyanie } from '../public/kasa/src/dnevnik.js';
import { FONDOVE, MESTA, VID_RAZHOD } from '../public/kasa/src/zues.js';
import { sbor } from '../public/kasa/src/pari.js';
import { ROLI } from '../public/portal/src/prava.js';
import { STAPKI, imeOrgan } from '../public/portal/src/organi.js';

const PARCHE = 60_000; // под границата за текст в една колона
const evro = (c) => c / 100;
const kratko = (x) => { const t = String(x ?? ''); return t.length > 255 ? `${t.slice(0, 254)}…` : t; };
const DEKLARATSIYA = { podadena: 'Чака вписване', varnata: 'Върната', vpisana: 'Вписана' };
const RAZHOD = { chaka: 'Чака одобрение', odobren: 'Одобрен', platen: 'Платен', otkazan: 'Отказан', storniran: 'Сторниран' };
export const KASA = {
  nachalo: 'Начало', nastroyki: 'Настройки', obitateli: 'Брой хора', napomnyaniya: 'Напомняния по имейл', nachislyavane: 'Начисляване', korektsiya: 'Поправка', plashtane: 'Плащане', storno: 'Сторно',
  prihod: 'Приход', prehvarlyane: 'Прехвърляне', razhod: 'Разход', reshenie_razhod: 'Решение за разход', plati_razhod: 'Платен разход', storno_razhod: 'Сторно на разход', priklyuchvane: 'Приключване', otchet: 'Отчет', tsel: 'Цел на фонда',
};

function zapis(x) {
  const t = JSON.stringify(x);
  if (t.length > 3 * PARCHE) throw new Error('Записът е по-дълъг от трите колони в SharePoint.');
  return { Zapis: t.slice(0, PARCHE), Zapis2: t.slice(PARCHE, 2 * PARCHE), Zapis3: t.slice(2 * PARCHE) };
}
export const otZapis = (f) => JSON.parse(`${f.Zapis}${f.Zapis2 ?? ''}${f.Zapis3 ?? ''}`);

/** Map „списък|ключ“ → { spisak, klyuch, poleta }. */
export function naRedove({ portal: p, kasa, moduli = [] }) {
  const vsichki = new Map();
  const dobavi = (spisak, klyuch, zaglavie, poleta, iztochnik, red) => {
    const chisti = Object.fromEntries(Object.entries(poleta).map(([k, x]) => [k, typeof x === 'number' ? x : kratko(x)]));
    vsichki.set(`${spisak}|${klyuch}`, { spisak, klyuch, poleta: { Title: kratko(zaglavie), Klyuch: klyuch, ...chisti, ...(iztochnik !== undefined && { ...zapis(iztochnik), Red: red }) } });
  };
  const s = sastoyanie(kasa);
  const ime = (id) => p.obekti.find((o) => o.id === id)?.ime ?? id ?? '';
  const chovek = (id) => (id?.startsWith('op:') ? `БУЛАДМИН, ${id.slice(3)}` : p.hora.find((x) => x.id === id)?.ime ?? '');

  dobavi('vhod', 'vhod', p.es.ime, { Adres: p.es.adres, Identifikator: p.es.identifikator }, p.es, 0);
  p.obekti.forEach((o, i) => {
    const b = s.obekti.find((x) => x.id === o.id);
    dobavi('obekti', o.id, o.ime, { Etazh: o.etazh, Plosht: o.plosht, Prednaznachenie: o.prednaznachenie, Idealni: o.idealni / 1000, Zhiveyat: b.lica, Deca: b.deca, Zhivotni: b.zhivotni }, o, i);
  });
  p.hora.forEach((x, i) => dobavi('litsa', x.id, x.ime, { Imeyl: x.imeyl }, x, i));
  p.vrazki.forEach((x, i) => dobavi('dostap', x.id, chovek(x.potrebitel), { Obekt: ime(x.obekt), Rolya: ROLI[x.rolya], OtData: x.ot, DoData: x.do }, x, i));
  p.izbori.forEach((x, i) => dobavi('izbori', x.id, imeOrgan(x), { Sabranie: x.sabranie, OtData: x.ot, DoData: x.do, Protokol: x.protokol, Izbrani: x.chlenove.map((c) => c.ime).join(', ') }, x, i));
  p.obshtina.forEach((x, i) => dobavi('obshtina', `${i + 1}`, STAPKI[x.stapka], { Data: x.data, Nomer: x.nomer }, x, i));
  p.deklaratsii.forEach((x, i) => dobavi('deklaratsii', `${x.id}`, `Декларация ${x.id}`, { Obekt: ime(x.obekt), Podal: chovek(x.podal), Data: x.data, Sastoyanie: DEKLARATSIYA[x.st], VpisanaNa: x.vpisanaNa }, x, i));
  p.dnevnik.forEach((x, i) => dobavi('dnevnik', `${i + 1}`, x.tip, { Data: x.data, Koy: chovek(x.koy), Obekt: ime(x.obekt) }, x, i));

  kasa.forEach((z) => dobavi('kasa', `${z.n}`, z.nomer ? `№ ${z.nomer}` : KASA[z.tip], { Data: z.data, Vid: KASA[z.tip], Zapisal: z.koy }, z, z.n));
  moduli.forEach((z) => dobavi('moduli', `${z.n}`, z.dok?.nomer ?? z.tip, { Data: z.den, Vid: z.tip, Nomer: z.dok?.nomer ?? '', Otnosno: z.dok?.otnosno ?? '', Zapisal: z.ime }, z, z.n));
  for (const x of s.nachisleniya) dobavi('nachisleniya', x.id, `${ime(x.obekt)}, ${x.period ?? 'старо задължение'}`, { Obekt: ime(x.obekt), Period: x.period, Fond: FONDOVE[x.fond], Suma: evro(x.suma), Plateno: evro(x.plateno), Padezh: x.padezh, Osnovanie: x.osnovanie });
  for (const x of s.plashtaniya) {
    const fond = (f) => evro(sbor(x.redove.filter((r) => r.fond === f), (r) => r.suma));
    dobavi('plashtaniya', `${x.nomer}`, `Квитанция № ${x.nomer}`, { Obekt: ime(x.obekt), Data: x.data, Suma: evro(x.suma), Poddrazhka: fond('poddrazhka'), Remont: fond('remont'), Nachin: MESTA[x.myasto], Zapisal: x.koy, Storno: x.storno ? `№ ${x.storno.nomer}: ${x.storno.prichina}` : '' });
  }
  for (const x of s.razhodi.values()) dobavi('razhodi', `${x.id}`, x.dostavchik, { Fond: FONDOVE[x.fond], Vid: VID_RAZHOD[x.vid], Dokument: x.dokument, Suma: evro(x.suma), Data: x.data, Sastoyanie: RAZHOD[x.st], Reshil: x.reshil, Reshenie: x.reshenie });
  return vsichki;
}

/** Само новите и променените редове. Нищо не се трие. */
export function razlika(pred, sled) {
  const stari = pred ? naRedove(pred) : new Map();
  return [...naRedove(sled)].filter(([k, r]) => JSON.stringify(r) !== JSON.stringify(stari.get(k))).map(([k, r]) => ({ ...r, nov: !stari.has(k) }));
}

export const IZTOCHNITSI = ['vhod', 'obekti', 'litsa', 'dostap', 'izbori', 'obshtina', 'deklaratsii', 'dnevnik', 'kasa', 'moduli'];
/** poleta: { списък: [полета на ред] } → състояние, или null за празен сайт. */
export function otRedove(poleta) {
  const vzemi = (k) => poleta[k].slice().sort((a, b) => a.Red - b.Red).map(otZapis);
  const [es] = vzemi('vhod');
  if (!es) return null;
  const kasa = vzemi('kasa'), moduli = vzemi('moduli');
  // Липсващ запис би променил салдата мълчаливо, затова входът не се отваря.
  if (kasa.some((z, i) => z.n !== i + 1)) throw new Error('В „Дневник на касата“ липсва или се повтаря запис.');
  if (moduli.some((z, i) => z.n !== i + 1)) throw new Error('В „Дневник на модулите“ липсва или се повтаря запис.');
  return { portal: { es, obekti: vzemi('obekti'), hora: vzemi('litsa'), vrazki: vzemi('dostap'), izbori: vzemi('izbori'), obshtina: vzemi('obshtina'), deklaratsii: vzemi('deklaratsii'), dnevnik: vzemi('dnevnik') }, kasa, moduli };
}
