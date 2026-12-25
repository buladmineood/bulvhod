// Деловодство: един дневник за входящи, изходящи и вътрешни документи. Издаденият номер не се трие и не се повтаря.
import { iska, tekst, dalag, kratak, poZhelanie, data, edno, faylove } from './obshto.js';
import { dalzhi } from '../../../kasa/src/dnevnik.js';
import { sastoyanieNa } from '../deklaratsii.js';
import { pokazhiData, pokazhiPeriod } from '../../../kasa/src/dati.js';

export const POSOKI = { vh: ['ВХ', 'Входящ'], iz: ['ИЗ', 'Изходящ'], vt: ['ВТ', 'Вътрешен'], pr: ['ПР', 'Протокол'] };
export const nomerNa = (m, posoka, den) => { const k = `${POSOKI[posoka][0]}-${den.slice(0, 4)}`, n = (m.nomera[k] ?? 0) + 1; return { k, n, nomer: `${k}-${String(n).padStart(3, '0')}` }; };
const nay = (m, nomer) => { const x = m.dokumenti.find((y) => y.nomer === nomer); iska(x, 'Няма такъв документ.'); iska(!x.anuliran, 'Документът е анулиран.'); return x; };
const smeni = (m, nomer, p) => { m.dokumenti = m.dokumenti.map((x) => (x.nomer === nomer ? { ...x, ...p } : x)); };

export const KOMANDI = {
  dok_nov: {
    pravo: 'vodi',
    proveri(m, k, c) {
      const posoka = edno(k.posoka, POSOKI, 'Изберете входящ, изходящ или вътрешен.');
      iska(!k.srok || c.granitsa('srokove') > 0, c.otkaz('srokove'));
      return { tekst: k.tekst ? dalag(k.tekst, '', 5000) : '', dok: { posoka, otnosno: kratak(k.otnosno, 'Напишете за какво е документът.', 200), ot: kratak(k.ot, posoka === 'iz' ? 'Напишете до кого е.' : 'Напишете от кого е.', 160), srok: k.srok ? data(k.srok) : null, chuzhd: poZhelanie(k.chuzhd, 60), faylove: faylove(k.faylove) } };
    },
    prilozhi: (m, d, z) => smeni(m, z.dok.nomer, { tekst: d.tekst }),
  },
  // Документ, който идва от друг модул: декларация или отчет. Записва го платформата.
  dok_avto: { pravo: 'sistema', proveri: (m, k) => ({ dok: { posoka: edno(k.posoka, POSOKI, ''), otnosno: k.otnosno, ot: k.ot, vrazka: k.vrazka, faylove: faylove(k.faylove) } }), prilozhi() {} },
  // Напомняне с един бутон до хората без декларация. До един човек най-много веднъж на ден.
  dekl_napomni: {
    pravo: 'vodi',
    proveri(m, k, c) {
      const vrazki = [...new Set(k.vrazki ?? [])].filter((id) => {
        const v = c.portal.vrazki.find((x) => x.id === id && x.obekt !== null && !x.spryan), p = v && c.portal.hora.find((x) => x.id === v.potrebitel);
        return p?.imeyl && m.napomneni[id] !== c.dnes && sastoyanieNa(v, c.portal.deklaratsii.filter((d) => d.vrazka === id), c.dnes).srok;
      });
      iska(vrazki.length, 'Няма на кого да се напомни: или вече е писано днес, или човекът няма имейл.');
      return { vrazki };
    },
    prilozhi: (m, d, z) => { for (const id of d.vrazki) m.napomneni[id] = z.den; },
  },
  // Собственик иска документ, пита или подава молба до управлението.
  dok_iskane: {
    pravo: 'uchastva',
    proveri(m, k, c) {
      const o = c.obektiNa(c.koy).find((x) => x.id === k.obekt);
      iska(o, 'Изберете свой обект.');
      iska(!m.dokumenti.some((x) => x.iskane === `lipsa|${o.id}|${c.koy}` && !x.priklyuchen && !x.anuliran), 'Вече сте поискали този документ. Домоуправителят ще го издаде.');
      return { iskane: `lipsa|${o.id}|${c.koy}`, dok: { posoka: 'vh', otnosno: `Искане за документ за задълженията на ${o.ime}`, ot: c.ime } };
    },
    prilozhi: (m, d, z) => smeni(m, z.dok.nomer, { iskane: d.iskane }),
  },
  dok_priklyuchi: { pravo: 'vodi', proveri: (m, k) => { const x = nay(m, k.nomer); iska(!x.priklyuchen, 'Документът вече е приключен.'); return { nomer: x.nomer, belezhka: poZhelanie(k.belezhka, 500) }; }, prilozhi: (m, d, z) => smeni(m, d.nomer, { priklyuchen: z.den, belezhka: d.belezhka }) },
  dok_anuliray: { pravo: 'vodi', proveri: (m, k) => { const x = nay(m, k.nomer); iska(['dok_nov', 'lipsa_nov'].includes(x.tip), 'Този номер е към запис от друг модул и не се анулира оттук.'); return { nomer: x.nomer, prichina: tekst(k.prichina, 'Напишете защо се анулира. Номерът остава в дневника.') }; }, prilozhi: (m, d) => { smeni(m, d.nomer, { anuliran: d.prichina }); m.spravki = m.spravki.map((x) => (x.nomer === d.nomer ? { ...x, anuliran: true } : x)); } },
  // Документ за задълженията по чл. 23, ал. 1, т. 12. Сумите идват от касата, не от човека.
  lipsa_nov: {
    pravo: 'vodi',
    proveri(m, k, c) {
      const o = c.portal.obekti.find((x) => x.id === k.obekt), p = c.portal.hora.find((x) => x.id === k.chovek);
      iska(o, 'Изберете обект.');
      const ime = p?.ime ?? tekst(k.ime, 'Въведете трите имена на собственика.');
      const redove = dalzhi(c.kasa, o.id).map((x) => ({ fond: x.fond, period: x.period, suma: x.ostatak, padezh: x.padezh }));
      return { obekt: o.id, obektIme: o.ime, chovek: p?.id ?? null, ime, redove, kod: c.kod(12), dok: { posoka: 'iz', otnosno: `${redove.length ? 'Документ за задълженията' : 'Документ за липса на задължения'}, ${o.ime}`, ot: ime } };
    },
    prilozhi(m, d, z) {
      m.spravki.push({ nomer: z.dok.nomer, den: z.den, izdal: z.ime, ...d });
      m.dokumenti = m.dokumenti.map((x) => (x.iskane?.startsWith(`lipsa|${d.obekt}|`) && !x.priklyuchen ? { ...x, priklyuchen: z.den, belezhka: `Издаден ${z.dok.nomer}` } : x));
    },
  },
};
export const redLipsa = (r) => `${r.period ? pokazhiPeriod(r.period) : 'Старо задължение'}, ${r.fond === 'remont' ? 'ремонт' : 'поддържане'}`;
/** Чака ли отговор: само писмата и исканията. Сигналите, декларациите и проверките се следят в своите модули. */
export const chakaOtgovor = (x) => !x.anuliran && !x.priklyuchen && Boolean(x.srok || (x.posoka === 'vh' && ['dok_nov', 'dok_iskane'].includes(x.tip)));
export const sastoyanieDok = (x, dnes) => (x.anuliran ? ['zle', `Анулиран: ${x.anuliran}`] : x.priklyuchen ? ['ok', 'Приключен'] : x.srok ? [x.srok < dnes ? 'zle' : 'chaka', `До ${pokazhiData(x.srok)}`] : chakaOtgovor(x) ? ['chaka', 'Чака'] : x.posoka === 'vh' ? ['ok', 'Вписан'] : ['ok', 'Издаден']);
