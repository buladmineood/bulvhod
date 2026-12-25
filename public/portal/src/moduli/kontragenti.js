// Контрагентите на входа, договорите с тях и офертите за ремонт.
import { iska, kratak, poZhelanie, data, ot, suma, faylove, dalag } from './obshto.js';
import { imeyl } from '../greshka.js';
import { iban as ibanVeren, eik as eikVeren } from '../../../abonament/src/firma.js';
import { VID_RAZHOD } from '../../../kasa/src/zues.js';
import { validenPeriod } from '../../../kasa/src/dati.js';

const smeni = (m, kade, id, p) => { m[kade] = m[kade].map((x) => (x.id === id ? { ...x, ...p } : x)); };
const nay = (m, id) => { const x = ot(m.kontragenti, id, 'Няма такъв контрагент.'); iska(!x.spryan, 'Контрагентът е спрян.'); return x; };
function poleta(m, k, id = null) {
  const e = String(k.eik ?? '').replace(/\s/g, ''), d = { ime: kratak(k.ime, 'Въведете името на контрагента.', 120), eik: e ? eikVeren(e) : '', deynost: kratak(k.deynost, 'Напишете с какво се занимава.', 80), litse: poZhelanie(k.litse, 120), telefon: poZhelanie(k.telefon, 40), imeyl: imeyl(k.imeyl, false) };
  iska(d.eik !== null, 'ЕИК не е верен. Проверете цифрите.');
  iska(!m.kontragenti.some((x) => x.id !== id && !x.spryan && ((d.eik && x.eik === d.eik) || x.ime.toLowerCase() === d.ime.toLowerCase())), 'Този контрагент вече е въведен.');
  return d;
}
const veren = (x) => { const y = x ? ibanVeren(x) : ''; iska(y !== null, 'IBAN не е верен. Проверете го по фактурата.'); return y; };

export const KOMANDI = {
  kontragent_nov: {
    pravo: 'upravlyava', broy: ['kontragenti', (m) => m.kontragenti.filter((x) => !x.spryan).length],
    proveri: (m, k) => ({ ...poleta(m, k), iban: veren(k.iban) }),
    prilozhi: (m, d, z) => m.kontragenti.push({ id: m.kontragenti.length + 1, ot: z.den, ...d, chakaIban: null }),
  },
  kontragent_promeni: { pravo: 'upravlyava', proveri: (m, k) => { const x = nay(m, k.id); return { id: x.id, ...poleta(m, k, x.id) }; }, prilozhi: (m, { id, ...d }) => smeni(m, 'kontragenti', id, d) },
  kontragent_spri: { pravo: 'upravlyava', proveri: (m, k) => ({ id: nay(m, k.id).id }), prilozhi: (m, d) => smeni(m, 'kontragenti', d.id, { spryan: true }) },
  // Нова сметка важи едва след потвърждение от втори човек: така фалшиво писмо не пренасочва плащане.
  kontragent_iban: {
    pravo: 'upravlyava',
    proveri: (m, k) => { const x = nay(m, k.id), iban = veren(k.iban); iska(iban && iban !== x.iban, 'Това е сегашната сметка.'); return { id: x.id, iban }; },
    prilozhi: (m, d, z) => smeni(m, 'kontragenti', d.id, { chakaIban: { iban: d.iban, koy: z.koy, ime: z.ime, den: z.den } }),
  },
  kontragent_potvardi: {
    pravo: 'potvarzhdava',
    proveri(m, k, c) { const x = nay(m, k.id); iska(x.chakaIban, 'Няма сметка за потвърждение.'); iska(!k.da || x.chakaIban.koy !== c.koy, 'Новата сметка се потвърждава от втори човек: член на съвета, касиера или контрольора.'); return { id: x.id, da: Boolean(k.da) }; },
    prilozhi: (m, d) => { const x = m.kontragenti.find((y) => y.id === d.id); smeni(m, 'kontragenti', d.id, { ...(d.da && { iban: x.chakaIban.iban }), chakaIban: null }); },
  },
  dogovor_nov: {
    pravo: 'upravlyava',
    proveri(m, k) {
      const x = nay(m, k.kontragent), d = { kontragent: x.id, predmet: kratak(k.predmet, 'Напишете за какво е договорът.', 160), nomer: poZhelanie(k.nomer, 60), ot: data(k.ot, 'Въведете от коя дата е договорът.'), do: k.do ? data(k.do) : null, mesechno: k.mesechno ? suma(k.mesechno) : null, reshenie: poZhelanie(k.reshenie, 160), faylove: faylove(k.faylove) };
      iska(!d.do || d.do > d.ot, 'Краят на договора е преди началото.');
      return { ...d, dok: { posoka: 'vt', otnosno: `Договор: ${d.predmet}`, ot: x.ime, faylove: d.faylove } };
    },
    prilozhi: (m, d, z) => m.dogovori.push({ id: m.dogovori.length + 1, dok: z.dok.nomer, ...d }),
  },
  dogovor_kray: { pravo: 'upravlyava', proveri: (m, k) => { const x = ot(m.dogovori, k.id, 'Няма такъв договор.'); iska(!x.prekraten, 'Договорът вече е прекратен.'); return { id: x.id, data: data(k.data), prichina: poZhelanie(k.prichina, 300) }; }, prilozhi: (m, d) => smeni(m, 'dogovori', d.id, { prekraten: d.data, prichina: d.prichina }) },

  // ---- повтарящ се разход: записът се подготвя сам, плаща се след одобрение
  povtaryasht_nov: {
    pravo: 'upravlyava', funktsiya: 'izchisleniya',
    proveri: (m, k) => { const x = nay(m, k.kontragent); iska(VID_RAZHOD[k.vid], 'Изберете вид разход.'); const den = Number(k.den); iska(Number.isInteger(den) && den >= 1 && den <= 28, 'Денят е от 1 до 28.'); return { kontragent: x.id, vid: k.vid, den, suma: k.suma ? suma(k.suma) : null }; },
    prilozhi: (m, d) => m.povtaryashti.push({ id: m.povtaryashti.length + 1, ...d }),
  },
  povtaryasht_spri: { pravo: 'upravlyava', proveri: (m, k) => ({ id: ot(m.povtaryashti.filter((x) => !x.spryan), k.id, 'Няма такъв разход.').id }), prilozhi: (m, d) => smeni(m, 'povtaryashti', d.id, { spryan: true }) },

  // ---- сравняване на оферти
  sravnenie_novo: {
    pravo: 'upravlyava', funktsiya: 'oferti',
    proveri: (m, k) => { const deynosti = (k.deynosti ?? []).map((x) => poZhelanie(x, 120)).filter(Boolean); iska(deynosti.length >= 1 && deynosti.length <= 20, 'Въведете какво трябва да включва офертата, по един ред.'); return { zaglavie: kratak(k.zaglavie, 'Напишете за какво са офертите.', 120), deynosti }; },
    prilozhi: (m, d, z) => m.sravneniya.push({ id: m.sravneniya.length + 1, den: z.den, ...d, oferti: [], izbrana: null, vidimo: false }),
  },
  oferta_nova: {
    pravo: 'upravlyava', funktsiya: 'oferti',
    proveri(m, k) {
      const x = ot(m.sravneniya, k.sravnenie, 'Няма такова сравнение.');
      iska(x.oferti.length < 8, 'Сравняват се до 8 оферти.');
      const tsyalo = (y, maks, kakvo) => { const n = Number(y || 0); iska(Number.isInteger(n) && n >= 0 && n <= maks, kakvo); return n; };
      return { sravnenie: x.id, ot: kratak(k.ot, 'Напишете от кого е офертата.', 120), suma: suma(k.suma, 'Въведете крайната цена с ДДС.'), garantsiya: tsyalo(k.garantsiya, 40, 'Гаранцията е в години.'), srok: tsyalo(k.srok, 1000, 'Срокът е в дни.'), avans: tsyalo(k.avans, 100, 'Авансът е от 0 до 100%.'), ima: x.deynosti.map((_, i) => Boolean(k.ima?.[i])), belezhka: k.belezhka ? dalag(k.belezhka, '', 1000) : '', faylove: faylove(k.faylove) };
    },
    prilozhi: (m, { sravnenie, ...d }) => { const x = m.sravneniya.find((y) => y.id === sravnenie); smeni(m, 'sravneniya', sravnenie, { oferti: [...x.oferti, { id: x.oferti.length + 1, ...d }] }); },
  },
  sravnenie_pokazhi: { pravo: 'upravlyava', proveri: (m, k) => ({ id: ot(m.sravneniya, k.id, 'Няма такова сравнение.').id, vidimo: Boolean(k.vidimo) }), prilozhi: (m, d) => smeni(m, 'sravneniya', d.id, { vidimo: d.vidimo }) },
  sravnenie_izberi: { pravo: 'upravlyava', proveri: (m, k) => { const x = ot(m.sravneniya, k.id, 'Няма такова сравнение.'); return { id: x.id, oferta: ot(x.oferti, k.oferta, 'Няма такава оферта.').id }; }, prilozhi: (m, d) => smeni(m, 'sravneniya', d.id, { izbrana: d.oferta }) },
};
/** Делът на един обект от сума, по идеални части, до цент. */
export const dyalNa = (obshto, obekt, obekti) => Math.round((obshto * obekt.idealni) / obekti.reduce((s, o) => s + o.idealni, 0));
/** Очакваният разход за месеца и дали вече е въведен в касата. */
export function povtaryashtiZa(m, kasa, period) {
  iska(validenPeriod(period), 'Непознат месец.');
  return m.povtaryashti.filter((x) => !x.spryan).map((x) => {
    const k = m.kontragenti.find((y) => y.id === x.kontragent), negovi = [...kasa.razhodi.values()].filter((r) => r.vid === x.vid && r.dostavchik.toLowerCase() === k.ime.toLowerCase() && !['otkazan', 'storniran'].includes(r.st));
    return { ...x, ime: k.ime, data: `${period}-${String(x.den).padStart(2, '0')}`, ochakvano: x.suma ?? negovi.at(-1)?.suma ?? null, vaveden: negovi.find((r) => r.data.startsWith(period))?.id ?? null };
  });
}
