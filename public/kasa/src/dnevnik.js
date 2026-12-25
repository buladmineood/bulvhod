// Дневникът е единственият източник: записи само се добавят, салдата се смятат от тях.
// Всеки запис: { n, data, koga, koy, rolya, tip, ... }.
import { format, sbor } from './pari.js';
import { posledenDen, periodNa, sledvasht, validenPeriod, validnaData, pokazhiData, pokazhiPeriod, dnesVSofia } from './dati.js';
import { FONDOVE, MESTA, SMETKA_NA, NACHINI, VID_RAZHOD, DRUGI_PRIHODI, OSNOVANIYA_REMONT } from './zues.js';
import { smetniTaksi, proveriObekti } from './taksi.js';

export class Greshka extends Error {}
const iska = (uslovie, tekst) => { if (!uslovie) throw new Greshka(tekst); };
const suma = (x, ime = 'Сумата') => iska(Number.isSafeInteger(x) && x > 0, `${ime} трябва да е по-голяма от нула, например 24,00.`);
const tekst = (x, kakvo) => iska(typeof x === 'string' && x.trim() !== '', kakvo);

export const PRAVA = {
  nachalo: ['domoupravitel'],
  nastroyki: ['domoupravitel'],
  obitateli: ['domoupravitel'],
  nachislyavane: ['domoupravitel'],
  korektsiya: ['domoupravitel'],
  plashtane: ['kasier'],
  storno: ['kasier'],
  prihod: ['kasier'],
  prehvarlyane: ['kasier'],
  razhod: ['kasier', 'domoupravitel', 'pomoshtnik'],
  reshenie_razhod: ['domoupravitel'],
  plati_razhod: ['kasier'],
  storno_razhod: ['kasier'],
  priklyuchvane: ['kasier'],
  otchet: ['domoupravitel', 'pomoshtnik'],
  tsel: ['domoupravitel'],
  napomnyaniya: ['domoupravitel'],
};
export const ROLI = { kasier: 'Касиер', domoupravitel: 'Домоуправител', kontrolyor: 'Контрольор', pomoshtnik: 'Помощник на домоуправителя' };

/** Състоянието към края на деня `kam` (по подразбиране: всички записи). */
export function sastoyanie(dnevnik, kam = '9999-12-31') {
  const s = {
    es: null, obekti: [], nastroyki: null, nachisleniya: [], plashtaniya: [], prihodi: [], razhodi: new Map(),
    dvizheniya: [], priklyuchvaniya: [], otcheti: new Map(), tsel: null, napomnyaniya: false, nomer: 1, nomerRazhod: 1,
  };
  const mrdni = (z, fond, myasto, x, vid) => x && s.dvizheniya.push({ n: z.n, data: z.data, fond, myasto, suma: x, vid });
  const purvi = new Map();
  for (const z of dnevnik) {
    if (z.nomer) s.nomer = Math.max(s.nomer, z.nomer + 1);
    if (z.tip === 'razhod') s.nomerRazhod = Math.max(s.nomerRazhod, z.id + 1);
    if (z.data > kam) continue;
    switch (z.tip) {
      case 'nachalo':
        s.es = z.es; s.obekti = z.obekti; s.nastroyki = z.nastroyki;
        for (const x of z.salda) mrdni(z, x.fond, x.myasto, x.suma, 'nachalo');
        for (const x of z.zadalzheniya) s.nachisleniya.push({ ...x, data: z.data });
        break;
      case 'nastroyki': s.nastroyki = z.nastroyki; break;
      case 'tsel': s.tsel = z.suma ? { ime: z.ime, suma: z.suma } : null; break;
      case 'napomnyaniya': s.napomnyaniya = z.vkl; break;
      case 'obitateli': s.obekti = s.obekti.map((o) => (o.id === z.obekt ? { ...o, lica: z.lica, deca: z.deca, zhivotni: z.zhivotni } : o)); break;
      case 'nachislyavane': for (const x of z.redove) s.nachisleniya.push({ ...x, period: z.period, padezh: z.padezh, data: z.data }); break;
      case 'korektsiya': {
        const x = s.nachisleniya.find((r) => r.id === z.nachislenie);
        if (x) { x.suma += z.suma; x.korektsii = [...(x.korektsii ?? []), { suma: z.suma, prichina: z.prichina, data: z.data }]; }
        break;
      }
      case 'plashtane': {
        const p = { ...z, storno: null };
        s.plashtaniya.push(p); purvi.set(z.nomer, p);
        for (const r of z.redove) mrdni(z, r.fond, z.myasto, r.suma, 'vnoska');
        break;
      }
      case 'prihod': {
        const p = { ...z, storno: null };
        s.prihodi.push(p); purvi.set(z.nomer, p);
        mrdni(z, z.fond, z.myasto, z.suma, 'prihod');
        break;
      }
      case 'storno': {
        const p = purvi.get(z.kam);
        if (p) p.storno = { nomer: z.nomer, data: z.data, prichina: z.prichina };
        for (const r of z.redove) mrdni(z, r.fond, r.myasto, -r.suma, 'storno');
        break;
      }
      case 'prehvarlyane': mrdni(z, z.fond, z.ot, -z.suma, 'prehvarlyane'); mrdni(z, z.fond, z.kam, z.suma, 'prehvarlyane'); break;
      case 'razhod': s.razhodi.set(z.id, { ...z, st: 'chaka' }); break;
      case 'reshenie_razhod': Object.assign(s.razhodi.get(z.razhod), { st: z.odobren ? 'odobren' : 'otkazan', reshil: z.koy, reshenData: z.data, prichina: z.prichina }); break;
      case 'plati_razhod': {
        const r = s.razhodi.get(z.razhod);
        Object.assign(r, { st: 'platen', platenData: z.data, myasto: z.myasto });
        mrdni(z, r.fond, z.myasto, -r.suma, 'razhod');
        break;
      }
      case 'storno_razhod': {
        const r = s.razhodi.get(z.razhod);
        Object.assign(r, { st: 'storniran', stornoData: z.data, prichina: z.prichina });
        mrdni(z, r.fond, r.myasto, r.suma, 'storno_razhod');
        break;
      }
      case 'priklyuchvane': s.priklyuchvaniya.push(z); break;
      case 'otchet': s.otcheti.set(z.period, z); break;
      default: throw new Error(`Непознат запис ${z.tip}`);
    }
  }
  pokriy(s);
  return s;
}

/** Кое плащане кое начисление покрива. Надвзетото покрива най-старото непокрито от същия фонд. */
function pokriy(s) {
  const po = new Map();
  s.avansi = new Map(); // „обект|фонд“ → центове
  for (const x of s.nachisleniya) { x.plateno = 0; po.set(x.id, x); }
  for (const p of s.plashtaniya) {
    if (p.storno) continue;
    for (const r of p.redove) {
      const x = po.get(r.nachislenie);
      const v = x ? Math.max(0, Math.min(r.suma, x.suma - x.plateno)) : 0;
      if (x) x.plateno += v;
      const k = `${p.obekt}|${r.fond}`;
      s.avansi.set(k, (s.avansi.get(k) ?? 0) + r.suma - v);
    }
  }
  for (const x of podredeni(s.nachisleniya)) {
    const k = `${x.obekt}|${x.fond}`;
    const v = Math.min(s.avansi.get(k) ?? 0, x.suma - x.plateno);
    if (v > 0) { x.plateno += v; s.avansi.set(k, s.avansi.get(k) - v); }
    x.ostatak = x.suma - x.plateno;
  }
}
// Най-старото първо; в един месец поддържането е преди ремонта.
const podredeni = (spisak) => [...spisak].sort((a, b) => a.padezh.localeCompare(b.padezh) || a.fond.localeCompare(b.fond) || a.id.localeCompare(b.id));

export const saldo = (s, { fond, myasto, kam = '9999-12-31' } = {}) =>
  sbor(s.dvizheniya.filter((d) => (!fond || d.fond === fond) && (!myasto || d.myasto === myasto) && d.data <= kam), (d) => d.suma);
export const dalzhi = (s, obekt) => podredeni(s.nachisleniya.filter((x) => x.obekt === obekt && x.ostatak > 0));
export const avans = (s, obekt, fond) => s.avansi.get(`${obekt}|${fond}`) ?? 0;
export const posledenPriklyuchen = (s) => s.priklyuchvaniya.at(-1)?.data ?? '';
export const posledenOtchet = (s) => [...s.otcheti.keys()].sort().at(-1) ?? '';

/** Най-малкото салдо в края на който и да е ден от `ot` нататък. */
function naymalko(s, fond, myasto, ot) {
  const d = s.dvizheniya.filter((x) => x.fond === fond && x.myasto === myasto);
  const dni = new Set([ot, ...d.map((x) => x.data).filter((x) => x > ot)]);
  return Math.min(...[...dni].map((den) => sbor(d.filter((x) => x.data <= den), (x) => x.suma)));
}
function stiga(s, fond, myasto, nuzhno, data) {
  const ima = naymalko(s, fond, myasto, data);
  iska(ima >= nuzhno, `Няма достатъчно пари: ${MESTA[myasto]}, фонд „${FONDOVE[fond]}“ има ${format(Math.max(0, ima))}, а трябват ${format(nuzhno)}.`);
}

/**
 * Предложение как да се раздели получената сума: първо избраните задължения, после останалите,
 * винаги от най-старото. Каквото остане е предплащане и се дели както последната месечна такса.
 */
export function predlozhi(s, obekt, obshto, izbrani = null) {
  const redove = [];
  let ostava = obshto;
  const zad = dalzhi(s, obekt);
  const red = izbrani ? [...zad.filter((x) => izbrani.includes(x.id)), ...zad.filter((x) => !izbrani.includes(x.id))] : zad;
  for (const x of red) {
    if (ostava === 0) break;
    const v = Math.min(ostava, x.ostatak);
    redove.push({ nachislenie: x.id, fond: x.fond, period: x.period, suma: v });
    ostava -= v;
  }
  if (ostava > 0) {
    const vsichki = s.nachisleniya.filter((x) => x.obekt === obekt && x.period);
    const p = vsichki.map((x) => x.period).sort().at(-1);
    const taksa = (f) => sbor(vsichki.filter((x) => x.period === p && x.fond === f), (x) => x.suma);
    const mesets = [['poddrazhka', taksa('poddrazhka')], ['remont', taksa('remont')]].filter(([, t]) => t > 0);
    const avansi = { poddrazhka: 0, remont: 0 };
    if (mesets.length === 0) { avansi.poddrazhka = ostava; ostava = 0; }
    const tsyal = sbor(mesets, ([, t]) => t);
    if (ostava > 0) {
      const broy = Math.floor(ostava / tsyal);
      for (const [f, t] of mesets) avansi[f] += broy * t;
      ostava -= broy * tsyal;
      for (const [f, t] of mesets) { const v = Math.min(ostava, t); avansi[f] += v; ostava -= v; }
    }
    for (const f of Object.keys(avansi)) if (avansi[f]) redove.push({ nachislenie: null, fond: f, period: null, suma: avansi[f] });
  }
  return redove;
}

/** Проверява командата и връща новия запис. Не променя подадения дневник. */
export function sazday(dnevnik, k, { rolya, koy, sega = new Date() }) {
  const s = sastoyanie(dnevnik);
  const dnes = dnesVSofia(sega);
  const z = { n: dnevnik.length + 1, data: k.data ?? dnes, koga: sega.toISOString(), koy, rolya, tip: k.tip };

  iska(PRAVA[k.tip], 'Непознато действие.');
  iska(PRAVA[k.tip].includes(rolya), `Това може да направи само: ${PRAVA[k.tip].map((r) => ROLI[r].toLowerCase()).join(' или ')}.`);
  iska(validnaData(z.data), 'Въведете дата.');
  iska(z.data <= dnes, 'Датата не може да е в бъдещето.');
  iska(k.tip === 'nachalo' ? !s.es : s.es, k.tip === 'nachalo' ? 'Входът вече е започнат.' : 'Първо въведете обектите и началните салда.');
  if (k.tip !== 'nachalo') iska(z.data >= dnevnik[0].data, `Касата започва от ${pokazhiData(dnevnik[0].data)} По-ранна дата не може.`);

  const publikuvan = posledenOtchet(s);
  if (publikuvan && k.tip !== 'otchet') iska(z.data > posledenDen(publikuvan), `Отчетът за ${pokazhiPeriod(publikuvan)} е публикуван и месецът е заключен. Запишете с по-късна дата.`);
  const zaKasata = () => iska(z.data > posledenPriklyuchen(s), `Касата е приключена до ${pokazhiData(posledenPriklyuchen(s) || z.data)} Запишете със следващ ден.`);
  const imaMyasto = (m, dopustimi) => iska(dopustimi.includes(m), 'Изберете къде са парите.');

  switch (k.tip) {
    case 'nachalo': {
      proveriObekti(k.obekti); proveriNastroyki(k.nastroyki);
      iska(new Set(k.obekti.map((o) => o.id)).size === k.obekti.length, 'Има два обекта с еднакъв номер.');
      for (const x of k.salda) {
        iska(FONDOVE[x.fond] && MESTA[x.myasto] && Number.isSafeInteger(x.suma) && x.suma >= 0, 'Началното салдо трябва да е нула или повече.');
      }
      const zadalzheniya = k.zadalzheniya.map((x, i) => {
        iska(k.obekti.some((o) => o.id === x.obekt) && FONDOVE[x.fond], 'Старото задължение трябва да е за обект и фонд.');
        suma(x.suma);
        return { id: `staro-${i + 1}|${x.fond}`, obekt: x.obekt, fond: x.fond, suma: x.suma, period: null, padezh: z.data, osnovanie: 'Задължение отпреди началото' };
      });
      return { ...z, es: k.es, obekti: k.obekti, nastroyki: k.nastroyki, salda: k.salda, zadalzheniya };
    }
    case 'nastroyki': {
      proveriNastroyki(k.nastroyki);
      // Минималната заплата се определя от държавата; за всичко друго решава общото събрание.
      const samoZaplata = ['nachin', 'mnozhitel', 'padezhDen', 'remont', 'byudzhet'].every((x) => JSON.stringify(k.nastroyki[x]) === JSON.stringify(s.nastroyki[x]));
      const reshenie = String(k.reshenie ?? '').trim() || (samoZaplata ? 'Нова минимална работна заплата' : '');
      tekst(reshenie, 'Въведете номер и дата на решението на общото събрание.');
      try { smetniTaksi(s.obekti, k.nastroyki, periodNa(dnes)); } catch (g) { throw new Greshka(g.message); }
      return { ...z, nastroyki: k.nastroyki, reshenie };
    }
    case 'tsel': // за какво се събира фондът за ремонт; само показва напредъка, пари не движи
      if (!k.suma) return { ...z, ime: '', suma: 0 };
      suma(k.suma);
      tekst(k.ime, 'Напишете за какво се събират парите.');
      iska(k.ime.trim().length <= 80, 'Опишете целта с най-много 80 знака.');
      return { ...z, ime: k.ime.trim(), suma: k.suma };
    case 'napomnyaniya': // писмо до длъжниците в деня след падежа
      iska(typeof k.vkl === 'boolean' && k.vkl !== s.napomnyaniya, k.vkl ? 'Напомнянията вече са включени.' : 'Напомнянията вече са изключени.');
      return { ...z, vkl: k.vkl };
    case 'obitateli': { // от вписана декларация; важи за следващите начисления
      iska(s.obekti.some((o) => o.id === k.obekt), 'Изберете обект.');
      const { obekt, lica, deca, zhivotni } = k;
      try { proveriObekti(s.obekti.map((o) => (o.id === obekt ? { ...o, lica, deca, zhivotni } : o))); } catch (g) { throw new Greshka(g.message); }
      return { ...z, obekt, lica, deca, zhivotni };
    }
    case 'nachislyavane': {
      iska(validenPeriod(k.period), 'Изберете месец.');
      const posleden = s.nachisleniya.map((x) => x.period).filter(Boolean).sort().at(-1);
      iska(!posleden || k.period > posleden, `Таксите за ${pokazhiPeriod(k.period)} вече са начислени.`);
      iska(!posleden || k.period === sledvasht(posleden), `Първо начислете ${posleden ? pokazhiPeriod(sledvasht(posleden)) : ''}`);
      iska(k.period <= sledvasht(periodNa(dnes)), 'Може да се начисли най-много следващият месец.');
      const padezh = `${k.period}-${String(s.nastroyki.padezhDen).padStart(2, '0')}`;
      let taksi;
      try { taksi = smetniTaksi(s.obekti, s.nastroyki, k.period); } catch (g) { throw new Greshka(g.message); }
      const redove = taksi.flatMap((t) => [
        { id: `${t.obekt}|${k.period}|poddrazhka`, obekt: t.obekt, fond: 'poddrazhka', suma: t.poddrazhka, osnovanie: t.zashtoPoddrazhka },
        { id: `${t.obekt}|${k.period}|remont`, obekt: t.obekt, fond: 'remont', suma: t.remont, osnovanie: t.zashtoRemont },
      ]).filter((r) => r.suma > 0);
      return { ...z, period: k.period, padezh, redove };
    }
    case 'korektsiya': {
      const x = s.nachisleniya.find((r) => r.id === k.nachislenie);
      iska(x, 'Няма такова начисление.');
      iska(Number.isSafeInteger(k.suma) && k.suma !== 0, 'Въведете новата сума; тя трябва да е различна от сегашната.');
      iska(x.suma + k.suma >= 0, 'Начислението не може да стане под нула.');
      tekst(k.prichina, 'Напишете защо се поправя начислението.');
      return { ...z, nachislenie: x.id, suma: k.suma, prichina: k.prichina.trim() };
    }
    case 'plashtane': {
      iska(s.obekti.some((o) => o.id === k.obekt), 'Изберете обект.');
      imaMyasto(k.myasto, Object.keys(MESTA));
      if (k.myasto === 'kasa') zaKasata();
      suma(k.suma);
      iska(!k.izbrani || k.izbrani.length > 0, 'Изберете поне едно задължение.');
      const redove = predlozhi(s, k.obekt, k.suma, k.izbrani ?? null);
      iska(sbor(redove, (r) => r.suma) === k.suma, 'Сумата не е разпределена докрай.');
      return { ...z, nomer: s.nomer, obekt: k.obekt, myasto: k.myasto, suma: k.suma, platets: (k.platets ?? '').trim(), redove, ...prevod(s, k) };
    }
    case 'prihod':
      iska(DRUGI_PRIHODI.some(([v]) => v === k.vid), 'Изберете вид приход.');
      iska(FONDOVE[k.fond], 'Изберете фонд.');
      imaMyasto(k.myasto, ['kasa', SMETKA_NA[k.fond]]);
      if (k.myasto === 'kasa') zaKasata();
      suma(k.suma); tekst(k.ot, 'Напишете от кого е приходът.'); tekst(k.dokument, 'Въведете номер на договор или документ.');
      return { ...z, nomer: s.nomer, vid: k.vid, fond: k.fond, myasto: k.myasto, suma: k.suma, ot: k.ot.trim(), dokument: k.dokument.trim(), ...prevod(s, k), ...(k.vrazka && { vrazka: k.vrazka }) }; // връзката с наем е проверена в zapis.js
    case 'storno': {
      const p = [...s.plashtaniya, ...s.prihodi].find((x) => x.nomer === k.kam);
      iska(p, 'Няма такъв документ.');
      iska(!p.storno, `Документ № ${k.kam} вече е сторниран.`);
      iska(z.data >= p.data, 'Сторното не може да е преди самото плащане.');
      tekst(k.prichina, 'Напишете защо се сторнира.');
      const vnoski = p.redove ?? [{ fond: p.fond, suma: p.suma }];
      const redove = Object.keys(FONDOVE).map((fond) => ({
        fond, myasto: k.otSmetkite ? SMETKA_NA[fond] : p.myasto, suma: sbor(vnoski.filter((r) => r.fond === fond), (r) => r.suma),
      })).filter((r) => r.suma > 0);
      if (redove.some((r) => r.myasto === 'kasa')) zaKasata();
      for (const r of redove) {
        iska(naymalko(s, r.fond, r.myasto, z.data) >= r.suma, `Тези пари вече не са в „${MESTA[r.myasto]}“ (фонд „${FONDOVE[r.fond]}“). ${k.otSmetkite ? 'Първо ги прехвърлете по сметката.' : 'Ако са внесени в банката, изберете връщане от сметките.'}`);
      }
      return { ...z, nomer: s.nomer, kam: k.kam, suma: p.suma, redove, prichina: k.prichina.trim() };
    }
    case 'prehvarlyane':
      iska(FONDOVE[k.fond], 'Изберете фонд.');
      imaMyasto(k.ot, Object.keys(MESTA));
      iska(k.ot !== SMETKA_NA[k.fond], 'Парите вече са в сметката на този фонд.');
      if (k.ot === 'kasa') zaKasata();
      suma(k.suma); tekst(k.dokument, 'Въведете номер на вносната бележка или превода.');
      stiga(s, k.fond, k.ot, k.suma, z.data);
      return { ...z, fond: k.fond, ot: k.ot, kam: SMETKA_NA[k.fond], suma: k.suma, dokument: k.dokument.trim() };
    case 'razhod': {
      iska(FONDOVE[k.fond], 'Изберете фонд.');
      iska(VID_RAZHOD[k.vid], 'Изберете вид разход.');
      suma(k.suma);
      tekst(k.dostavchik, 'Напишете на кого се плаща.'); tekst(k.dokument, 'Въведете вид и номер на документа, например „Фактура 1204“.');
      const ednakav = [...s.razhodi.values()].find((r) => r.dostavchik.toLowerCase() === k.dostavchik.trim().toLowerCase() && r.dokument.toLowerCase() === k.dokument.trim().toLowerCase() && !['otkazan', 'storniran'].includes(r.st));
      iska(!ednakav, `Този документ вече е въведен като разход № ${ednakav?.id}.`);
      if (k.fond === 'remont') {
        iska(OSNOVANIYA_REMONT[k.osnovanie], 'За фонда за ремонт изберете основание.');
        tekst(k.reshenie, 'Въведете номер и дата на решението, с което се отпускат парите.');
      }
      return { ...z, id: s.nomerRazhod, fond: k.fond, vid: k.vid, suma: k.suma, dostavchik: k.dostavchik.trim(), dokument: k.dokument.trim(), osnovanie: k.fond === 'remont' ? k.osnovanie : null, reshenie: k.fond === 'remont' ? k.reshenie.trim() : '' };
    }
    case 'reshenie_razhod': {
      const r = s.razhodi.get(k.razhod);
      iska(r?.st === 'chaka', 'Този разход вече не чака решение.');
      iska(z.data >= r.data, 'Решението не може да е преди въвеждането на разхода.');
      if (!k.odobren) tekst(k.prichina, 'Напишете защо се отказва.');
      return { ...z, razhod: r.id, odobren: Boolean(k.odobren), prichina: (k.prichina ?? '').trim() };
    }
    case 'plati_razhod': {
      const r = s.razhodi.get(k.razhod);
      iska(r?.st === 'odobren', 'Разходът се плаща след одобрение от домоуправителя.');
      iska(z.data >= r.reshenData, 'Плащането не може да е преди одобрението.');
      // Парите за ремонт стоят в отделна сметка (чл. 50, ал. 3) и излизат само от нея.
      imaMyasto(k.myasto, r.fond === 'remont' ? ['smetka_remont'] : ['kasa', 'smetka_poddrazhka']);
      if (k.myasto === 'kasa') zaKasata();
      stiga(s, r.fond, k.myasto, r.suma, z.data);
      return { ...z, razhod: r.id, myasto: k.myasto };
    }
    case 'storno_razhod': {
      const r = s.razhodi.get(k.razhod);
      iska(r?.st === 'platen', 'Сторнира се само платен разход.');
      iska(z.data >= r.platenData, 'Сторното не може да е преди плащането.');
      if (r.myasto === 'kasa') zaKasata();
      tekst(k.prichina, 'Напишете защо се сторнира.');
      return { ...z, razhod: r.id, prichina: k.prichina.trim() };
    }
    case 'priklyuchvane': {
      zaKasata();
      iska(Number.isSafeInteger(k.broeno) && k.broeno >= 0, 'Въведете преброената сума.');
      const ochakvano = saldo(s, { myasto: 'kasa', kam: z.data });
      const razlika = k.broeno - ochakvano;
      if (razlika !== 0) tekst(k.obyasnenie, `Разликата е ${format(razlika)}. Напишете обяснение за контрольора.`);
      return { ...z, broeno: k.broeno, ochakvano, razlika, obyasnenie: (k.obyasnenie ?? '').trim() };
    }
    case 'otchet': {
      iska(validenPeriod(k.period), 'Изберете месец.');
      const kray = posledenDen(k.period);
      iska(kray < dnes, 'Отчетът се публикува след края на месеца.');
      iska(k.period >= periodNa(dnevnik[0].data) && !s.otcheti.has(k.period), 'Отчетът за този месец вече е публикуван или е преди началото.');
      iska(!publikuvan || k.period === sledvasht(publikuvan), publikuvan ? `Първо публикувайте отчета за ${pokazhiPeriod(sledvasht(publikuvan))}` : '');
      iska(publikuvan || k.period === periodNa(dnevnik[0].data), 'Първо публикувайте най-ранния месец.');
      const kasovi = s.dvizheniya.filter((d) => d.myasto === 'kasa' && d.data <= kray).map((d) => d.data).sort().at(-1);
      iska(!kasovi || posledenPriklyuchen(s) >= kasovi, 'Касиерът още не е приключил касата за този месец.');
      for (const m of ['smetka_poddrazhka', 'smetka_remont']) {
        const poKnigi = saldo(s, { myasto: m, kam: kray });
        iska(Number.isSafeInteger(k.izvlecheniya?.[m]), `Въведете салдото от банковото извлечение: ${MESTA[m]}.`);
        iska(k.izvlecheniya[m] === poKnigi, `${MESTA[m]}: по банка има ${format(k.izvlecheniya[m])}, а по записи ${format(poKnigi)}. Намерете разликата преди да публикувате.`);
      }
      return { ...z, period: k.period, izvlecheniya: k.izvlecheniya };
    }
  }
}

/** Номерът на превода от банковото извлечение. Един превод се записва веднъж. */
function prevod(s, k) {
  if (!k.prevod) return {};
  iska(typeof k.prevod === 'string' && k.prevod.length <= 120, 'Проверете номера на превода.');
  iska(k.myasto !== 'kasa', 'Банков превод не влиза в касата.');
  const veche = [...s.plashtaniya, ...s.prihodi].find((x) => x.prevod === k.prevod && !x.storno);
  iska(!veche, `Този превод вече е записан с документ № ${veche?.nomer}.`);
  return { prevod: k.prevod };
}

function proveriNastroyki(n) {
  iska(NACHINI[n.nachin], 'Изберете начин на разпределяне.');
  iska(n.byudzhet.length > 0 && n.byudzhet.every((r) => VID_RAZHOD[r.vid] && Number.isSafeInteger(r.suma) && r.suma >= 0), 'Проверете сумите в бюджета.');
  suma(sbor(n.byudzhet, (r) => r.suma), 'Месечният бюджет');
  suma(n.remont, 'Сумата за ремонт');
  iska(n.zaplati?.length && n.zaplati.every((x) => validenPeriod(x.ot) && Number.isSafeInteger(x.suma) && x.suma > 0), 'Въведете минималната работна заплата.');
  iska([3, 4, 5].includes(n.mnozhitel), 'При дейност с външни посетители законът допуска от 3 до 5 пъти (чл. 51, ал. 5).');
  iska(Number.isInteger(n.padezhDen) && n.padezhDen >= 1 && n.padezhDen <= 28, 'Падежът е ден от 1 до 28.');
}
