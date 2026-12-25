// Наеми от общите части: договори по месеци, преотдаване на друг и заемане по час.
// Парите се записват в касата като приход с връзка към договора; тук се смята само кое е платено.
import { iska, kratak, poZhelanie, data, chas, ot, edno, suma, faylove, plyusMesets } from './obshto.js';
import { imeyl } from '../greshka.js';
import { eik as eikVeren } from '../../../abonament/src/firma.js';
import { FONDOVE } from '../../../kasa/src/zues.js';
import { format } from '../../../kasa/src/pari.js';
import { validenPeriod, pokazhiData, pokazhiPeriod } from '../../../kasa/src/dati.js';

export const NAEMATEL = { vhod: 'От входа', chovek: 'Външен човек', firma: 'Външна фирма' };
export const PRENAEM = { chast: 'Част от помещението, без съгласие (чл. 234 ЗЗД)', saglasie: 'Само с писмено съгласие', zabranen: 'Забранено' };
const PREDMET = { pomeshtenie: 'Помещение', reklama: 'Реклама върху сградата', saorazhenie: 'Антена или друго съоръжение', drugo: 'Друго' };
export { PREDMET };
/** Редът на прихода в отчета по образеца: III за наем, IV за реклама и съоръжения. */
export const vidPrihod = (n) => (['reklama', 'saorazhenie'].includes(n.vid) ? 'IV' : 'III');
const smeni = (m, kade, id, p) => { m[kade] = m[kade].map((x) => (x.id === id ? { ...x, ...p } : x)); };
const nay = (m, id) => { const x = ot(m.naemi, id, 'Няма такъв договор.'); iska(!x.prekraten, 'Договорът е прекратен.'); return x; };

const platenoZa = (n, kasa, p) => kasa.prihodi.filter((x) => !x.storno && x.vrazka?.vid === 'naem' && x.vrazka.id === n.id && x.vrazka.period === p).reduce((s, x) => s + x.suma, 0);
const tsenaZa = (n, p) => (n.tseni ?? []).filter((t) => t.ot.slice(0, 7) <= p).at(-1)?.naem ?? n.tseni?.[0]?.naem ?? n.naem;

/** Един месец наем: дължи се за всеки месец, в който договорът действа, до деня за плащане. */
export function mesetsi(n, kasa, dnes) {
  const ot_ = [n.ot.slice(0, 7), n.platenDo ? plyusMesets(n.platenDo, 1) : ''].sort().at(-1), kray = [(n.prekraten ?? n.do ?? '9999-12').slice(0, 7), plyusMesets(dnes.slice(0, 7), 0)].sort()[0], izhod = [];
  for (let p = ot_; p <= kray; p = plyusMesets(p, 1)) {
    const plateno = platenoZa(n, kasa, p), tsena = tsenaZa(n, p), padezh = `${p}-${String(n.den).padStart(2, '0')}`;
    izhod.push({ period: p, suma: tsena, plateno, padezh, st: plateno >= tsena ? 'ok' : padezh < dnes ? 'zle' : 'chaka' });
  }
  return izhod;
}
const kray = (n) => n.prekraten ?? n.do;
export const deystvasht = (n, dnes) => n.ot <= dnes && (!kray(n) || kray(n) >= dnes);

function poleta(k) {
  const vid = edno(k.vid, PREDMET, 'Изберете какво се отдава.'), koy = edno(k.koy, NAEMATEL, 'Изберете кой е наемателят.'), e = String(k.eik ?? '').replace(/\s/g, '');
  const d = {
    vid, predmet: kratak(k.predmet, 'Напишете какво се отдава, например „Помещение в сутерена“.', 100), plosht: poZhelanie(k.plosht, 20), koy, naematel: kratak(k.naematel, 'Въведете наемателя.', 120), eik: koy === 'firma' ? eikVeren(e) : '', litse: poZhelanie(k.litse, 120), telefon: poZhelanie(k.telefon, 40), imeyl: imeyl(k.imeyl, false),
    naem: suma(k.naem, 'Въведете месечния наем.'), den: Number(k.den), ot: data(k.ot, 'Въведете началото на договора.'), do: k.do ? data(k.do) : null, fond: edno(k.fond, FONDOVE, 'Изберете в кой фонд влизат парите.'), reshenie: kratak(k.reshenie, 'Въведете протокола с решението на общото събрание.', 160), garantsiya: k.garantsiya ? suma(k.garantsiya) : null, prenaem: edno(k.prenaem ?? 'saglasie', PRENAEM, 'Изберете може ли да се преотдава.'), platenDo: null, faylove: faylove(k.faylove),
  };
  iska(koy !== 'firma' || d.eik, 'Проверете ЕИК на фирмата.');
  iska(Number.isInteger(d.den) && d.den >= 1 && d.den <= 28, 'Денят за плащане е от 1 до 28.');
  iska(!d.do || d.do > d.ot, 'Краят на договора е преди началото.');
  if (k.platenDo) { iska(validenPeriod(k.platenDo) && k.platenDo >= plyusMesets(d.ot.slice(0, 7), -1), 'Проверете до кой месец е платено.'); d.platenDo = k.platenDo; }
  return d;
}
const minuti = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const zastapvane = (m, zala, d, ot_, do_, bez = null) => m.zaemaniya.find((x) => x.id !== bez && x.zala === zala && x.data === d && ['chaka', 'da'].includes(x.st) && x.ot < do_ && ot_ < x.do);

export const KOMANDI = {
  naem_nov: {
    pravo: 'upravlyava', broy: ['naemi', (m, c) => m.naemi.filter((x) => !kray(x) || kray(x) >= c.dnes).length],
    proveri: (m, k) => { const d = poleta(k); return { ...d, dok: { posoka: 'vt', otnosno: `Договор за наем: ${d.predmet}`, ot: d.naematel, faylove: d.faylove } }; },
    prilozhi: (m, d, z) => m.naemi.push({ id: m.naemi.length + 1, dok: z.dok.nomer, ...d, tseni: [], prenaeto: null, prekraten: null, aneksi: [] }),
  },
  naem_aneks: {
    pravo: 'upravlyava',
    proveri(m, k) {
      const x = nay(m, k.id), d = { id: x.id, ot: data(k.ot, 'Въведете от коя дата важи анексът.'), naem: k.naem ? suma(k.naem) : null, do: k.do ? data(k.do) : null, reshenie: poZhelanie(k.reshenie, 160), faylove: faylove(k.faylove) };
      iska(d.naem || d.do, 'Въведете нов наем или нов край на договора.');
      iska(d.ot >= x.ot && (!d.do || d.do > d.ot), 'Проверете датите на анекса.');
      return { ...d, dok: { posoka: 'vt', otnosno: `Анекс към договор за наем: ${x.predmet}`, ot: x.naematel, faylove: d.faylove } };
    },
    prilozhi: (m, d, z) => { const x = m.naemi.find((y) => y.id === d.id); smeni(m, 'naemi', d.id, { ...(d.do && { do: d.do }), ...(d.naem && { tseni: [...(x.tseni.length ? x.tseni : [{ ot: x.ot, naem: x.naem }]), { ot: d.ot, naem: d.naem }], naem: d.naem }), aneksi: [...x.aneksi, { ot: d.ot, naem: d.naem, do: d.do, reshenie: d.reshenie, dok: z.dok.nomer }] }); },
  },
  naem_prekrati: { pravo: 'upravlyava', proveri: (m, k) => { const x = nay(m, k.id), d = data(k.data, 'Въведете последния ден на договора.'); iska(d >= x.ot, 'Последният ден е преди началото.'); return { id: x.id, data: d, prichina: kratak(k.prichina, 'Напишете защо се прекратява.', 300) }; }, prilozhi: (m, d) => smeni(m, 'naemi', d.id, { prekraten: d.data, prichina: d.prichina }) },
  // Наемателят остава задължен към входа и след като преотдаде част от помещението (чл. 234 ЗЗД).
  naem_preotdaden: {
    pravo: 'upravlyava', funktsiya: 'prenaem',
    proveri(m, k) {
      const x = nay(m, k.id);
      iska(x.prenaem !== 'zabranen', 'По този договор помещението не може да се преотдава.');
      const d = { id: x.id, koy: kratak(k.koy, 'Напишете на кого е преотдадено.', 120), tsyaloto: Boolean(k.tsyaloto), chast: poZhelanie(k.chast, 120), ot: data(k.ot, 'Въведете от коя дата.'), do: k.do ? data(k.do) : null, litse: poZhelanie(k.litse, 120), telefon: poZhelanie(k.telefon, 40), saglasie: k.saglasie ? data(k.saglasie) : null, faylove: faylove(k.faylove) };
      iska(d.tsyaloto || d.chast, 'Напишете коя част е преотдадена.');
      iska(d.saglasie || (x.prenaem === 'chast' && !d.tsyaloto), 'Без писмено съгласие на входа може да се преотдаде само част, и то ако договорът не го забранява (чл. 234 ЗЗД). Въведете датата на съгласието.');
      iska(d.ot >= x.ot && (!d.do || d.do >= d.ot), 'Проверете датите.');
      iska(!x.do || (d.do && d.do <= x.do), `Преотдаването свършва най-късно с основния договор, на ${pokazhiData(x.do ?? d.ot)}`);
      return { ...d, dok: { posoka: 'vt', otnosno: `Преотдадено: ${x.predmet}`, ot: d.koy, faylove: d.faylove } };
    },
    prilozhi: (m, { id, ...d }, z) => smeni(m, 'naemi', id, { prenaeto: { ...d, dok: z.dok.nomer } }),
  },
  naem_kray_preotdaden: { pravo: 'upravlyava', proveri: (m, k) => { const x = nay(m, k.id); iska(x.prenaeto, 'Помещението не е преотдадено.'); return { id: x.id }; }, prilozhi: (m, d) => smeni(m, 'naemi', d.id, { prenaeto: null }) },

  // ---- общо помещение по час
  zala_nova: {
    pravo: 'upravlyava', funktsiya: 'zaemane',
    proveri(m, k) {
      const id = k.id ? ot(m.zali, k.id, 'Няма такова помещение.').id : null, d = { id, ime: kratak(k.ime, 'Напишете името на помещението.', 60), tsenaVhod: k.tsenaVhod ? suma(k.tsenaVhod) : 0, otvoreno: chas(k.otvoreno), zatvoreno: chas(k.zatvoreno), pravila: poZhelanie(k.pravila, 600), reshenie: kratak(k.reshenie, 'Въведете решението на общото събрание за цените и правилата.', 160), fond: edno(k.fond ?? 'poddrazhka', FONDOVE, 'Изберете фонд.'), avtomatichno: Boolean(k.avtomatichno) };
      iska(d.otvoreno < d.zatvoreno, 'Часът за затваряне е преди отварянето.');
      return d;
    },
    prilozhi: (m, { id, ...d }) => { if (id) smeni(m, 'zali', id, d); else m.zali.push({ id: m.zali.length + 1, ...d }); },
  },
  zala_spri: { pravo: 'upravlyava', proveri: (m, k) => ({ id: ot(m.zali, k.id, 'Няма такова помещение.').id, spryana: Boolean(k.spryana) }), prilozhi: (m, d) => smeni(m, 'zali', d.id, { spryana: d.spryana }) },
  zaemane_novo: {
    pravo: 'uchastva', funktsiya: 'zaemane',
    proveri(m, k, c) {
      const x = ot(m.zali.filter((y) => !y.spryana), k.zala, 'Изберете помещение.'), d = { zala: x.id, data: data(k.data), ot: chas(k.ot), do: chas(k.do), tsel: kratak(k.tsel, 'Напишете за какво Ви трябва.', 100) };
      iska(`${d.data}T${d.ot}` > c.tochno, 'Изберете час в бъдещето.');
      iska(d.ot >= x.otvoreno && d.do <= x.zatvoreno && d.ot < d.do, `Помещението е отворено от ${x.otvoreno} до ${x.zatvoreno} ч.`);
      iska(!zastapvane(m, x.id, d.data, d.ot, d.do), 'Този час вече е зает. Изберете друг.');
      iska(m.zaemaniya.filter((y) => y.koy === c.koy && y.st === 'chaka').length < 5, 'Имате пет чакащи заявки. Изчакайте отговор.');
      const obekt = c.obektiNa(c.koy)[0]?.ime ?? '';
      return { ...d, obekt, tsena: Math.round((x.tsenaVhod * (minuti(d.do) - minuti(d.ot))) / 60), st: x.avtomatichno || c.moga('upravlyava') ? 'da' : 'chaka' };
    },
    prilozhi: (m, d, z) => m.zaemaniya.push({ id: m.zaemaniya.length + 1, koy: z.koy, ime: z.ime, ...d }),
  },
  zaemane_reshi: {
    pravo: 'upravlyava',
    proveri: (m, k) => { const x = ot(m.zaemaniya, k.id, 'Няма такава заявка.'); iska(x.st === 'chaka', 'По тази заявка вече има отговор.'); return { id: x.id, da: Boolean(k.da), prichina: k.da ? '' : kratak(k.prichina, 'Напишете защо се отказва.', 300) }; },
    prilozhi: (m, d) => smeni(m, 'zaemaniya', d.id, { st: d.da ? 'da' : 'ne', prichina: d.prichina }),
  },
  zaemane_otkazhi: {
    pravo: 'uchastva',
    proveri(m, k, c) { const x = ot(m.zaemaniya, k.id, 'Няма такава заявка.'); iska(x.koy === c.koy || c.moga('upravlyava'), 'Отказва се само своя заявка.'); iska(['chaka', 'da'].includes(x.st) && `${x.data}T${x.ot}` > c.tochno, 'Този час вече не може да се откаже.'); return { id: x.id }; },
    prilozhi: (m, d) => smeni(m, 'zaemaniya', d.id, { st: 'otkazano' }),
  },
};

/** Проверява прихода от наем или заемане преди касата да го запише. Връща връзката, която остава в записа. */
export function vrazkaZaPrihod(m, kasa, v, suma_) {
  if (v.vid === 'naem') {
    const n = ot(m.naemi, v.id, 'Няма такъв договор за наем.');
    iska(validenPeriod(v.period), 'Изберете за кой месец е наемът.');
    iska(v.period >= n.ot.slice(0, 7) && (!kray(n) || v.period <= kray(n).slice(0, 7)), 'Договорът не действа в този месец.');
    iska(!n.platenDo || v.period > n.platenDo, 'Този месец е платен преди въвеждането на договора.');
    const tsena = tsenaZa(n, v.period), plateno = platenoZa(n, kasa, v.period);
    iska(plateno + suma_ <= tsena, plateno ? `За ${pokazhiPeriod(v.period)} вече са записани ${format(plateno)} от ${format(tsena)}.` : `Наемът за ${pokazhiPeriod(v.period)} е ${format(tsena)}. По-голяма сума се записва по месеци.`);
    return { vid: 'naem', id: n.id, period: v.period };
  }
  if (v.vid === 'zaemane') {
    const x = ot(m.zaemaniya, v.id, 'Няма такова заемане.');
    iska(x.st === 'da', 'Първо потвърдете часа.');
    iska(!kasa.prihodi.some((y) => !y.storno && y.vrazka?.vid === 'zaemane' && y.vrazka.id === x.id), 'Този час вече е платен.');
    return { vid: 'zaemane', id: x.id };
  }
  throw new Error('непозната връзка');
}
