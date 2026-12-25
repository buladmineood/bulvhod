// Общото събрание: покана, кворум, гласуване по идеални части и протокол (чл. 13 до 17а ЗУЕС).
import { iska, tekst, dalag, kratak, poZhelanie, data, chas, ot, edno, praznik, mig } from './obshto.js';
import { plyusDni } from '../srokove.js';
import { pokazhiData } from '../../../kasa/src/dati.js';
import { imeyl } from '../greshka.js';

const T = (ime, prag, oshte = {}) => ({ ime, prag, strogo: false, baza: 'vsichki', neprisastveno: false, ...oshte });
/** Колко „за“ иска всяко решение. Праговете са в хилядни от процента от всички или от представените идеални части. */
export const VIDOVE_TOCHKI = {
  obiknoveno: T('Бюджет, вноски, ред във входа и други', 50_000, { strogo: true, baza: 'predstaveni', chl: 'чл. 17, ал. 3' }),
  izbor: T('Избор на управителен съвет или управител', 50_000, { strogo: true, chl: 'чл. 17, ал. 2, т. 7' }),
  vazlagane: T('Възлагане на поддържането на външна фирма', 50_000, { strogo: true, chl: 'чл. 17, ал. 2, т. 7' }),
  reklama: T('Реклама или техническо съоръжение върху сградата', 50_000, { strogo: true, neprisastveno: true, chl: 'чл. 17, ал. 2, т. 6' }),
  razpredelenie: T('Нов начин на разпределяне на разходите', 51_000, { chl: 'чл. 17, ал. 2, т. 8' }),
  remont: T('Основен ремонт или обновяване', 51_000, { neprisastveno: true, chl: 'чл. 17, ал. 2, т. 5' }),
  kredit: T('Полезни разходи или кредит', 75_000, { neprisastveno: true, chl: 'чл. 17, ал. 2, т. 3' }),
  razsrochvane: T('Опрощаване или разсрочване на дългове', 75_000, { neprisastveno: true, chl: 'чл. 17, ал. 2, т. 4' }),
  prednaznachenie: T('Надстрояване, право на ползване, ново предназначение на общи части', 100_000, { chl: 'чл. 17, ал. 2, т. 1' }),
};
export const GLASOVE = { za: 'За', protiv: 'Против', vazdarzhal: 'Въздържал се' };
export const KVORUM = { chas: 'В обявения час', sled_chas: 'Един час по-късно', sled_den: 'На следващия ден' };
export const procent = (x) => `${(x / 1000).toFixed(3).replace('.', ',')}%`;
export const nuzhno = (v) => { const t = VIDOVE_TOCHKI[v]; return `${t.strogo ? 'Повече от' : t.prag === 100_000 ? 'Всички' : 'Поне'} ${t.prag === 100_000 ? '' : `${t.prag / 1000}% `}${t.baza === 'vsichki' ? (t.prag === 100_000 ? 'идеални части' : 'от всички идеални части') : 'от представените'}`; };

const sborOt = (obekti, id) => obekti.filter((o) => id.includes(o.id)).reduce((s, o) => s + o.idealni, 0);
const vsichkoOt = (obekti) => obekti.reduce((s, o) => s + o.idealni, 0);
/** Делът в хилядни от процента, когато сборът на идеалните части не е точно 100%. */
const dyal = (x, obekti) => Math.round((x * 100_000) / (vsichkoOt(obekti) || 1));

/** Най-ранният ден за събрание при покана, поставена на `d` (чл. 13, ал. 1). */
export const nayRano = (d) => plyusDni(d, 8);
export function kvorumNa(sabranie, obekti, prisastvie, koga, golyam = false) {
  const ima = dyal(sborOt(obekti, Object.keys(prisastvie)), obekti);
  const tryabva = koga === 'sled_den' ? 0 : golyam ? 75_000 : koga === 'sled_chas' ? 26_000 : 51_000;
  return { ima, tryabva, st: ima >= tryabva && ima > 0 };
}
/** Едно лице с над 51% вдига кворума на 75% (чл. 15, ал. 4). */
export function golyamSobstvenik(s, dnes) {
  const po = new Map();
  for (const v of s.vrazki) if (v.rolya === 'sobstvenik' && v.ot <= dnes && (!v.do || v.do >= dnes)) po.set(v.potrebitel, new Set([...(po.get(v.potrebitel) ?? []), v.obekt]));
  return [...po.values()].some((x) => dyal(sborOt(s.obekti, [...x]), s.obekti) > 51_000);
}
/** Резултатът по една точка, заедно с подадените неприсъствени гласове. */
export function rezultat(x, n, obekti) {
  const t = VIDOVE_TOCHKI[x.tochki[n].vid], g = { ...(x.glasove?.[n] ?? {}) };
  if (x.neprisastveno?.includes(n)) for (const d of x.deklaratsii ?? []) if (d.glasove[n]) g[d.obekt] = d.glasove[n];
  const po = Object.fromEntries(Object.keys(GLASOVE).map((k) => [k, dyal(sborOt(obekti, Object.keys(g).filter((o) => g[o] === k)), obekti)]));
  const predstaveni = dyal(sborOt(obekti, Object.keys(x.prisastvie ?? {})), obekti);
  const granitsa = t.baza === 'vsichki' ? t.prag : Math.round((predstaveni * t.prag) / 100_000);
  return { ...po, granitsa, predstaveni, prieto: t.strogo ? po.za > granitsa : po.za >= granitsa && po.za > 0 };
}
export const krayNeprisastveno = (x) => (x.neprisastveno?.length ? plyusDni(x.data, 7) : null);
/** Протоколът се изготвя до 7 дни от събранието или от края на неприсъственото гласуване (чл. 16, ал. 6). */
export const srokProtokol = (x) => plyusDni(krayNeprisastveno(x) ?? x.data, 7);

function tochki(spisak) {
  iska(Array.isArray(spisak) && spisak.length > 0 && spisak.length <= 30, 'Добавете поне една точка в дневния ред.');
  return spisak.map((t) => ({ vid: edno(t.vid, VIDOVE_TOCHKI, 'Изберете вида на решението за всяка точка.'), zaglavie: kratak(t.zaglavie, 'Напишете за какво е всяка точка.', 200), reshenie: poZhelanie(t.reshenie, 2000) }));
}
function poleta(k, c) {
  const x = { data: data(k.data, 'Въведете датата на събранието.'), chas: chas(k.chas), myasto: kratak(k.myasto, 'Въведете мястото. То трябва да е в сградата или близо до нея (чл. 16, ал. 1).'), speshno: Boolean(k.speshno), imeyl: imeyl(k.imeyl, true, 'Въведете имейла на управлението. Той е задължителен в поканата (чл. 13, ал. 7).'), tochki: tochki(k.tochki) };
  iska(`${x.data}T${x.chas}` > c.tochno, 'Събранието трябва да е в бъдещето.');
  iska(x.speshno || !praznik(x.data), `На ${pokazhiData(x.data)} е ${praznik(x.data)}. Събрание в официален празник може само при неотложен случай (чл. 13, ал. 8).`);
  return x;
}
const imena = (x) => poZhelanie(x, 160);
function hod(x, k, c) {
  const id = new Set(c.portal.obekti.map((o) => o.id)), prisastvie = {}, chrez = {};
  for (const [o, p] of Object.entries(k.prisastvie ?? {})) {
    iska(id.has(o), 'Непознат обект в присъствието.');
    prisastvie[o] = { ime: imena(p.ime), chrez: imena(p.chrez) };
    if (prisastvie[o].chrez) (chrez[prisastvie[o].chrez.toLowerCase()] ??= []).push(o);
  }
  const mnogo = Object.values(chrez).find((y) => y.length > 3);
  iska(!mnogo, `Един човек представлява най-много трима собственици (чл. 14, ал. 4), а ${mnogo ? prisastvie[mnogo[0]].chrez : ''} е записан при ${mnogo?.length}.`);
  const glasove = x.tochki.map((_, n) => Object.fromEntries(Object.entries(k.glasove?.[n] ?? {}).filter(([, g]) => g).map(([o, g]) => { iska(prisastvie[o], 'Гласуват само присъстващите.'); return [o, edno(g, GLASOVE, 'Непознат глас.')]; })));
  return { prisastvie, glasove, kvorum: edno(k.kvorum ?? 'chas', KVORUM, 'Изберете кога е започнало събранието.') };
}
const nov = (m, id) => { const x = ot(m.sabraniya, id, 'Няма такова събрание.'); iska(!x.otmeneno, 'Събранието е отменено.'); return x; };
const smeni = (m, id, p) => { m.sabraniya = m.sabraniya.map((x) => (x.id === id ? { ...x, ...p } : x)); };

export const KOMANDI = {
  sabranie_novo: { pravo: 'upravlyava', proveri: (m, k, c) => poleta(k, c), prilozhi: (m, d, z) => { m.sabraniya.push({ id: m.sabraniya.length + 1, st: 'chernova', ...d }); } },
  sabranie_promeni: {
    pravo: 'upravlyava',
    proveri: (m, k, c) => { iska(nov(m, k.id).st === 'chernova', 'Поканата вече е поставена. За промяна отменете събранието и насрочете ново.'); return { id: Number(k.id), ...poleta(k, c) }; },
    prilozhi: (m, { id, ...d }) => smeni(m, id, d),
  },
  sabranie_pokana: {
    pravo: 'upravlyava',
    proveri(m, k, c) {
      const x = nov(m, k.id), postavena = `${data(k.data)}T${chas(k.chas)}`;
      iska(x.st === 'chernova', 'Поканата вече е записана.');
      iska(postavena <= c.tochno, 'Запишете поставянето, след като поканата е на входа.');
      if (x.speshno) iska(mig(`${x.data}T${x.chas}`) - mig(postavena) >= 86_400_000, 'И при неотложен случай събранието е най-рано 24 часа след поканата (чл. 13, ал. 1).');
      else iska(x.data >= nayRano(k.data), `При покана от ${pokazhiData(k.data)} най-ранният ден е ${pokazhiData(nayRano(k.data))} (чл. 13, ал. 1). Сменете датата.`);
      return { id: x.id, postavena, svidetel: tekst(k.svidetel, 'Напишете кой е присъствал при поставянето. Той подписва протокола.'), dok: { posoka: 'iz', otnosno: `Покана за общо събрание на ${pokazhiData(x.data)}`, ot: 'Всички собственици' } };
    },
    prilozhi: (m, d, z) => smeni(m, d.id, { st: 'pokaneno', postavena: d.postavena, svidetel: d.svidetel, pokana: z.dok.nomer }),
  },
  sabranie_hod: {
    pravo: 'upravlyava',
    proveri(m, k, c) { const x = nov(m, k.id); iska(x.st === 'pokaneno', 'Първо запишете кога е поставена поканата.'); iska(c.tochno >= `${x.data}T00:00`, 'Присъствието се записва в деня на събранието.'); return { id: x.id, ...hod(x, k, c) }; },
    prilozhi: (m, d, z) => smeni(m, d.id, { prisastvie: d.prisastvie, glasove: d.glasove, kvorum: d.kvorum }),
  },
  sabranie_protokol: {
    pravo: 'upravlyava',
    proveri(m, k, c) {
      const x = nov(m, k.id);
      iska(x.st === 'pokaneno', x.st === 'chernova' ? 'Първо запишете кога е поставена поканата.' : 'Протоколът вече е съставен.');
      iska(c.tochno >= `${x.data}T${x.chas}`, 'Събранието още не е започнало.');
      const h = hod(x, k, c), q = kvorumNa(x, c.portal.obekti, h.prisastvie, h.kvorum, golyamSobstvenik(c.portal, c.dnes));
      iska(q.st, `Няма кворум: представени са ${procent(q.ima)}, а трябват ${procent(q.tryabva)} (чл. 15).`);
      iska(h.glasove.some((g) => Object.keys(g).length), 'Въведете гласовете.');
      const neprisastveno = [...new Set((k.neprisastveno ?? []).map(Number))].filter((n) => { iska(x.tochki[n] && VIDOVE_TOCHKI[x.tochki[n].vid].neprisastveno, 'По тази точка законът не допуска неприсъствено гласуване (чл. 17а, ал. 1).'); return true; });
      return { id: x.id, ...h, neprisastveno, predsedatel: tekst(k.predsedatel, 'Въведете кой председателства.'), protokolchik: tekst(k.protokolchik, 'Въведете протоколчика.'), belezhki: k.belezhki ? dalag(k.belezhki, '', 8000) : '', dok: { posoka: 'pr', otnosno: `Протокол от общо събрание на ${pokazhiData(x.data)}`, ot: 'Общо събрание' } };
    },
    prilozhi: (m, d, z) => smeni(m, d.id, { st: 'provedeno', prisastvie: d.prisastvie, glasove: d.glasove, kvorum: d.kvorum, neprisastveno: d.neprisastveno, predsedatel: d.predsedatel, protokolchik: d.protokolchik, belezhki: d.belezhki, protokol: z.dok.nomer, protokolNa: z.den, deklaratsii: [] }),
  },
  sabranie_neprisastveno: {
    pravo: 'upravlyava',
    proveri(m, k, c) {
      const x = nov(m, k.id), kray = krayNeprisastveno(x), o = c.portal.obekti.find((y) => y.id === k.obekt);
      iska(kray, 'Събранието не е решило да има неприсъствено гласуване.');
      iska(o && !x.prisastvie[o.id], 'Неприсъствено гласува само който не е бил на събранието (чл. 17а, ал. 2).');
      iska(!x.deklaratsii.some((d) => d.obekt === o.id), 'Този обект вече е гласувал.');
      iska(data(k.poluchena) > x.data || k.poluchena === x.data, 'Декларацията се подава след събранието.');
      iska(k.poluchena <= kray && k.poluchena <= c.dnes, `Срокът за неприсъствено гласуване е до ${pokazhiData(kray)} (чл. 17а, ал. 3).`);
      const glasove = Object.fromEntries(x.neprisastveno.filter((n) => k.glasove?.[n]).map((n) => [n, edno(k.glasove[n], GLASOVE, 'Непознат глас.')]));
      iska(Object.keys(glasove).length, 'Въведете поне един глас.');
      return { id: x.id, obekt: o.id, ime: tekst(k.ime, 'Въведете трите имена от декларацията.'), poluchena: k.poluchena, nachin: edno(k.nachin, { hartiya: 1, podpis: 1 }, 'Приема се на хартия с подпис или електронно с електронен подпис (чл. 17а, ал. 3).'), glasove, dok: { posoka: 'vh', otnosno: `Неприсъствено гласуване, ${o.ime}`, ot: k.ime } };
    },
    prilozhi: (m, d, z) => { const x = m.sabraniya.find((y) => y.id === d.id); smeni(m, d.id, { deklaratsii: [...x.deklaratsii, { obekt: d.obekt, ime: d.ime, poluchena: d.poluchena, nachin: d.nachin, glasove: d.glasove, dok: z.dok.nomer }] }); },
  },
  sabranie_saobshtenie: {
    pravo: 'upravlyava',
    proveri(m, k, c) { const x = nov(m, k.id); iska(x.st === 'provedeno' && !x.saobshtenie, 'Съобщението вече е записано или протоколът още не е съставен.'); const koga = `${data(k.data)}T${chas(k.chas)}`; iska(koga <= c.tochno && k.data >= x.data, 'Проверете датата на поставяне.'); return { id: x.id, koga, svidetel: tekst(k.svidetel, 'Напишете кой собственик, ползвател или обитател е присъствал (чл. 16, ал. 7).'), dok: { posoka: 'iz', otnosno: `Съобщение за изготвен протокол ${x.protokol}`, ot: 'Всички собственици' } }; },
    prilozhi: (m, d, z) => smeni(m, d.id, { saobshtenie: d.koga, saobshtenieSvidetel: d.svidetel }),
  },
  sabranie_otmeni: {
    pravo: 'upravlyava',
    proveri: (m, k) => { const x = nov(m, k.id); iska(x.st !== 'provedeno', 'Проведеното събрание не се отменя.'); return { id: x.id, prichina: tekst(k.prichina, 'Напишете защо се отменя.') }; },
    prilozhi: (m, d, z) => smeni(m, d.id, { otmeneno: d.prichina }),
  },
};
