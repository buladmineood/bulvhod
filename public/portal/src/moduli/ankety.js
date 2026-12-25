// Анкети: един глас на обект или на човек, до определен час. Анкетата показва какво искат хората, решението е на събранието.
import { iska, kratak, poZhelanie, data, chas, ot, edno } from './obshto.js';
import { pokazhiData } from '../../../kasa/src/dati.js';
import { deystva } from '../prava.js';

export const PRAVO = { obekt: 'Един глас на обект', chovek: 'Един глас на човек' };
export const VIZHDA = { kray: 'След края', glas: 'След гласуване' };
export const zatvorena = (x, tochno) => Boolean(x.zatvorena) || x.do <= tochno;

/** За кого може да гласува човекът: номерата на обектите му или той самият. */
export function glasoveNa(x, s, koy, dnes) {
  const moi = s.vrazki.filter((v) => v.potrebitel === koy && v.obekt !== null && !v.spryan && deystva(v, dnes));
  if (x.pravo === 'chovek') return moi.length ? [koy] : [];
  // Гласът е на собственика. Ползвателят гласува само ако обектът няма собственик с достъп.
  return [...new Set(moi.filter((v) => v.rolya === 'sobstvenik' || !s.vrazki.some((y) => y.obekt === v.obekt && y.rolya === 'sobstvenik' && deystva(y, dnes))).map((v) => v.obekt))];
}
/** Броят гласове по отговори. При тайна анкета идва от отделната сметка `tayni`, а не от дневника. */
export function broyGlasove(x, tayni = {}) {
  if (x.rezultat) return x.rezultat;
  if (x.tayna) return x.otgovori.map((_, i) => tayni[x.id]?.[i] ?? 0);
  return x.otgovori.map((_, i) => x.glasove.filter((g) => g.otgovor === i).length);
}
const smeni = (m, id, p) => { m.ankety = m.ankety.map((x) => (x.id === id ? { ...x, ...p } : x)); };

export const KOMANDI = {
  anketa_nova: {
    pravo: 'upravlyava',
    broy: ['ankety', (m, c) => m.ankety.filter((x) => !zatvorena(x, c.tochno)).length],
    proveri(m, k, c) {
      const otgovori = (k.otgovori ?? []).map((x) => poZhelanie(x, 120)).filter(Boolean);
      iska(otgovori.length >= 2 && otgovori.length <= 10, 'Въведете от 2 до 10 отговора.');
      iska(new Set(otgovori.map((x) => x.toLowerCase())).size === otgovori.length, 'Има два еднакви отговора.');
      const kray = `${data(k.data, 'Въведете до кога се гласува.')}T${chas(k.chas)}`;
      iska(kray > c.tochno, 'Краят на гласуването трябва да е в бъдещето.');
      return { vapros: kratak(k.vapros, 'Напишете въпроса.', 200), podrobno: poZhelanie(k.podrobno, 1000), otgovori, pravo: edno(k.pravo, PRAVO, 'Изберете кой има глас.'), tayna: Boolean(k.tayna), do: kray, vizhda: edno(k.vizhda, VIZHDA, 'Изберете кога се вижда резултатът.'), pisma: { otkrivane: Boolean(k.otkrivane), den: Boolean(k.den), kray: Boolean(k.kray) } };
    },
    prilozhi: (m, d, z) => m.ankety.push({ id: m.ankety.length + 1, ot: z.den, ...d, glasove: [] }),
  },
  anketa_glas: {
    pravo: 'uchastva',
    proveri(m, k, c) {
      const x = ot(m.ankety, k.id, 'Няма такава анкета.');
      iska(!zatvorena(x, c.tochno), 'Гласуването е приключило.');
      const za = glasoveNa(x, c.portal, c.koy, c.dnes);
      iska(za.length, x.pravo === 'obekt' ? 'Гласуват собствениците. Ако обектът Ви е отдаден, гласува собственикът му.' : 'Гласуват хората с обект във входа.');
      iska(za.includes(k.za), 'Изберете за кой обект гласувате.');
      const veche = x.glasove.find((g) => g.za === k.za);
      iska(!veche, `Вече е гласувано на ${pokazhiData(veche?.den ?? c.dnes)} Гласът не се променя.`);
      const otgovor = Number(k.otgovor);
      iska(Number.isInteger(otgovor) && x.otgovori[otgovor] !== undefined, 'Изберете отговор.');
      // При тайна анкета изборът не влиза в дневника, само в сбора.
      return { id: x.id, za: k.za, ...(x.tayna ? { taen: { anketa: x.id, otgovor } } : { otgovor }) };
    },
    prilozhi: (m, d, z) => { const x = m.ankety.find((y) => y.id === d.id); smeni(m, d.id, { glasove: [...x.glasove, { za: d.za, koy: z.koy, den: z.den, ...(d.otgovor !== undefined && { otgovor: d.otgovor }) }] }); },
  },
  anketa_zatvori: {
    pravo: 'upravlyava',
    proveri: (m, k, c) => { const x = ot(m.ankety, k.id, 'Няма такава анкета.'); iska(!zatvorena(x, c.tochno), 'Анкетата вече е затворена.'); return { id: x.id, koga: c.tochno }; },
    prilozhi: (m, d) => smeni(m, d.id, { zatvorena: d.koga }),
  },
  // Записва го платформата след края, за да остане и тайният резултат в дневника.
  anketa_rezultat: {
    pravo: 'sistema',
    proveri: (m, k, c) => { const x = ot(m.ankety, k.id, 'Няма такава анкета.'); iska(zatvorena(x, c.tochno) && !x.rezultat, 'Няма какво да се запише.'); return { id: x.id, rezultat: broyGlasove(x, c.tayni) }; },
    prilozhi: (m, d) => smeni(m, d.id, { rezultat: d.rezultat }),
  },
};
