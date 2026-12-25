// Календарът: добавените събития и датите, които идват от другите модули. И графикът за поддръжка.
import { iska, kratak, poZhelanie, data, chas, ot, edno, faylove, praznik, dalag, tochno, mig } from './obshto.js';
import { plyusDni, plyusMesetsi } from '../srokove.js';

export const VIDOVE = { spirane: 'Спиране на ток, вода или асансьор', poddrazhka: 'Поддръжка', pochistvane: 'Почистване', sreshta: 'Среща', srok: 'Срок', drugo: 'Друго' };
export const VIZHDA = { vsichki: 'Целият вход', upravlenie: 'Само управлението' };
const smeni = (m, kade, id, p) => { m[kade] = m[kade].map((x) => (x.id === id ? { ...x, ...p } : x)); };
function poleta(k, c) {
  const d = { vid: edno(k.vid, VIDOVE, 'Изберете какво предстои.'), zaglavie: kratak(k.zaglavie, 'Напишете заглавие.', 100), data: data(k.data), ot: k.ot ? chas(k.ot) : '', do: k.do ? chas(k.do) : '', podrobno: k.podrobno ? dalag(k.podrobno, '', 1500) : '', vizhda: edno(k.vizhda ?? 'vsichki', VIZHDA, 'Изберете кой го вижда.'), pisma: { vednaga: Boolean(k.vednaga), den: Boolean(k.predi_den), chasa: Boolean(k.predi_chas) } };
  iska(d.data >= c.dnes, 'Събитието трябва да е днес или по-късно.');
  iska(!d.do || (d.ot && d.do > d.ot), 'Проверете часовете.');
  iska(!d.pisma.chasa || d.ot, 'За напомняне два часа по-рано въведете час.');
  return d;
}
const nay = (m, id) => { const x = ot(m.sabitiya, id, 'Няма такова събитие.'); iska(!x.otmeneno, 'Събитието е отменено.'); return x; };
const mesetsiVeren = (x) => { const n = Number(x); iska(Number.isInteger(n) && n >= 1 && n <= 120, 'Въведете на колко месеца се повтаря, от 1 до 120.'); return n; };

export const KOMANDI = {
  sabitie_novo: { pravo: 'vodi', proveri: (m, k, c) => poleta(k, c), prilozhi: (m, d) => m.sabitiya.push({ id: m.sabitiya.length + 1, ...d }) },
  sabitie_promeni: { pravo: 'vodi', proveri: (m, k, c) => ({ id: nay(m, k.id).id, ...poleta(k, c) }), prilozhi: (m, { id, ...d }) => smeni(m, 'sabitiya', id, d) },
  sabitie_otmeni: { pravo: 'vodi', proveri: (m, k) => ({ id: nay(m, k.id).id }), prilozhi: (m, d) => smeni(m, 'sabitiya', d.id, { otmeneno: true }) },
  // ---- съоръженията и проверките им
  saorazhenie_novo: {
    pravo: 'vodi', broy: ['saorazheniya', (m) => m.saorazheniya.filter((x) => !x.spryano).length],
    proveri: (m, k) => ({ ime: kratak(k.ime, 'Напишете какво се проверява.', 100), koy: k.kontragent ? ot(m.kontragenti, k.kontragent, 'Няма такъв контрагент.').id : null, izpalnitel: poZhelanie(k.izpalnitel, 100), naMesetsi: mesetsiVeren(k.naMesetsi), sledvashta: data(k.sledvashta, 'Въведете кога е следващата проверка.') }),
    prilozhi: (m, d) => m.saorazheniya.push({ id: m.saorazheniya.length + 1, ...d, proverki: [] }),
  },
  proverka_zapishi: {
    pravo: 'vodi',
    proveri(m, k, c) {
      const x = ot(m.saorazheniya.filter((y) => !y.spryano), k.id, 'Няма такова съоръжение.'), na = data(k.data, 'Въведете кога е направена проверката.');
      iska(na <= c.dnes, 'Проверката не може да е в бъдещето.');
      const sledvashta = k.sledvashta ? data(k.sledvashta) : plyusMesetsi(na, x.naMesetsi);
      iska(sledvashta > na, 'Следващата проверка е след тази.');
      const f = faylove(k.faylove);
      return { id: x.id, data: na, protokol: poZhelanie(k.protokol, 100), belezhka: poZhelanie(k.belezhka, 500), sledvashta, dok: { posoka: 'vh', otnosno: `Проверка: ${x.ime}${k.protokol ? `, протокол ${poZhelanie(k.protokol, 60)}` : ''}`, ot: m.kontragenti.find((y) => y.id === x.koy)?.ime ?? x.izpalnitel, faylove: f } };
    },
    prilozhi: (m, d, z) => { const x = m.saorazheniya.find((y) => y.id === d.id); smeni(m, 'saorazheniya', d.id, { sledvashta: d.sledvashta, proverki: [...x.proverki, { data: d.data, protokol: d.protokol, belezhka: d.belezhka, dok: z.dok.nomer }] }); },
  },
  saorazhenie_spri: { pravo: 'vodi', proveri: (m, k) => ({ id: ot(m.saorazheniya, k.id, 'Няма такова съоръжение.').id }), prilozhi: (m, d) => smeni(m, 'saorazheniya', d.id, { spryano: true }) },
};

/**
 * Всичко с дата между `ot_` и `do_`, подредено. `m` е изгледът на човека, затова тук няма нищо, което той не бива да вижда.
 * `grupa` дава цвета: sabranie, saobshtenie, pari, pomeshtenie, praznik.
 */
export function sabitiyaMezhdu(m, ot_, do_, { padezhDen = null } = {}) {
  const x = [], d = (data_, grupa, tekst, oshte = {}) => { if (data_ && data_ >= ot_ && data_ <= do_) x.push({ data: data_, ot: '', do: '', grupa, tekst, ...oshte }); };
  for (const y of m.sabraniya ?? []) if (!y.otmeneno && y.st !== 'chernova') d(y.data, 'sabranie', 'Общо събрание', { ot: y.chas, kam: `sabraniya/${y.id}` });
  for (const y of m.ankety ?? []) d(y.do.slice(0, 10), 'sabranie', 'Край на анкета', { ot: y.do.slice(11), kam: `ankety/${y.id}` });
  for (const y of m.sabitiya ?? []) if (!y.otmeneno) d(y.data, 'saobshtenie', y.zaglavie, { ot: y.ot, do: y.do, sabitie: y.id });
  for (const y of m.saorazheniya ?? []) if (!y.spryano) d(y.sledvashta, 'saobshtenie', `Проверка: ${y.ime}`, { kam: 'poddrazhka' });
  for (const y of m.zaemaniya ?? []) if (['da', 'chaka'].includes(y.st)) d(y.data, 'pomeshtenie', m.zali?.find((z) => z.id === y.zala)?.ime ?? 'Общо помещение', { ot: y.ot, do: y.do, kam: 'zaemane' });
  for (const y of m.naemi ?? []) d(y.prekraten ?? y.do, 'pari', `Край на наем: ${y.predmet}`, { kam: `naemi/${y.id}` });
  for (const y of m.dogovori ?? []) if (!y.prekraten) d(y.do, 'pari', `Край на договор: ${y.predmet}`, { kam: 'kontragenti' });
  if (padezhDen) for (let p = ot_.slice(0, 7); p <= do_.slice(0, 7); p = plyusMesetsi(`${p}-01`, 1).slice(0, 7)) d(`${p}-${String(padezhDen).padStart(2, '0')}`, 'pari', 'Падеж на таксите');
  for (let den = ot_; den <= do_; den = plyusDni(den, 1)) if (praznik(den)) d(den, 'praznik', praznik(den));
  return x.sort((a, b) => a.data.localeCompare(b.data) || a.ot.localeCompare(b.ot));
}
/** Файл за календара на телефона. */
export function ics(sabitiya, ime) {
  const e = (t) => String(t).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n'), utc = (t) => new Date(mig(t)).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const red = sabitiya.map((x, i) => ['BEGIN:VEVENT', `UID:${x.data}-${i}-${x.grupa}@bulvhod.eu`, `DTSTAMP:${utc(tochno(Date.now()))}`, ...(x.ot ? [`DTSTART:${utc(`${x.data}T${x.ot}`)}`, ...(x.do ? [`DTEND:${utc(`${x.data}T${x.do}`)}`] : ['DURATION:PT1H'])] : [`DTSTART;VALUE=DATE:${x.data.replaceAll('-', '')}`]), `SUMMARY:${e(x.tekst)}`, `LOCATION:${e(ime)}`, 'END:VEVENT']);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BULADMIN//BulVhod//BG', 'CALSCALE:GREGORIAN', ...red.flat(), 'END:VCALENDAR', ''].join('\r\n');
}
