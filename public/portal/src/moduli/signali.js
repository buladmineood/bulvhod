// Сигнали и оплаквания, и местата с QR стикер, от които тръгват.
import { iska, dalag, kratak, poZhelanie, data, ot, edno, faylove } from './obshto.js';

export const VIDOVE = { povreda: 'Повреда', oplakvane: 'Оплакване', predlozhenie: 'Предложение', vapros: 'Въпрос' };
export const ST = { nov: ['zle', 'Нов'], vazlozhen: ['chaka', 'Възложен'], raboti: ['chaka', 'В работа'], reshen: ['ok', 'Решен'] };
const smeni = (m, id, p) => { m.signali = m.signali.map((x) => (x.id === id ? { ...x, ...p } : x)); };
const hod = (m, id, z, tekst, oshte = {}) => { const x = m.signali.find((y) => y.id === id); smeni(m, id, { ...oshte, hod: [...x.hod, { koga: z.koga, koy: z.koy, ime: z.ime, tekst }] }); };
const otvoren = (m, id) => { const x = ot(m.signali, id, 'Няма такъв сигнал.'); iska(x.st !== 'reshen', 'Сигналът е решен. Отворете го пак, ако проблемът се е върнал.'); return x; };
const kontragent = (m, id) => { if (!id) return null; const x = ot(m.kontragenti, id, 'Няма такъв контрагент.'); return x.id; };

export const KOMANDI = {
  signal_nov: {
    pravo: 'uchastva',
    proveri(m, k, c) {
      const vid = edno(k.vid ?? 'povreda', VIDOVE, 'Изберете какъв е сигналът.'), myasto = k.myasto ? m.mesta.find((x) => x.id === Number(k.myasto) && !x.mahnato) : null;
      iska(!k.myasto || myasto, 'Това място вече не е в списъка.');
      const opisanie = dalag(k.opisanie, 'Опишете какво се случва.', 3000);
      const d = { vid, myasto: myasto?.id ?? null, kade: myasto?.ime ?? poZhelanie(k.kade, 80), zaglavie: kratak(k.zaglavie || opisanie.split('\n')[0].slice(0, 90), 'Опишете какво се случва.', 100), opisanie, faylove: faylove(k.faylove), vidim: vid !== 'oplakvane' && Boolean(k.vidim) };
      if (c.gost) Object.assign(d, { gost: { ime: kratak(k.gost?.ime, 'Напишете името си.', 80), telefon: kratak(k.gost?.telefon, 'Напишете телефон, за да Ви потърсят.', 30) } });
      const moi = c.gost ? '' : c.obektiNa(c.koy).map((o) => o.ime).join(', ');
      return { ...d, dok: { posoka: 'vh', otnosno: d.zaglavie, ot: c.gost ? d.gost.ime : moi || c.ime } };
    },
    prilozhi: (m, d, z) => m.signali.push({ id: m.signali.length + 1, st: 'nov', podal: z.koy, podalIme: z.ime, den: z.den, koga: z.koga, dok: z.dok.nomer, ...d, kontragent: m.mesta.find((x) => x.id === d.myasto)?.kontragent ?? null, srok: null, iAz: [], hod: [] }),
  },
  signal_iaz: {
    pravo: 'uchastva',
    proveri: (m, k, c) => { const x = otvoren(m, k.id); iska(x.vidim || x.myasto, 'Няма такъв сигнал.'); iska(x.podal !== c.koy && !x.iAz.includes(c.koy), 'Вече сте отбелязали този сигнал.'); return { id: x.id }; },
    prilozhi: (m, d, z) => smeni(m, d.id, { iAz: [...m.signali.find((x) => x.id === d.id).iAz, z.koy] }),
  },
  signal_vazlozhi: {
    pravo: 'vodi',
    proveri: (m, k) => ({ id: otvoren(m, k.id).id, kontragent: kontragent(m, k.kontragent), srok: k.srok ? data(k.srok, 'Проверете срока.') : null, pismo: Boolean(k.pismo) }),
    prilozhi: (m, d, z) => { const kon = m.kontragenti.find((x) => x.id === d.kontragent); hod(m, d.id, z, kon ? `Възложен на ${kon.ime}` : 'Поема го домоуправителят', { st: kon ? 'vazlozhen' : 'raboti', kontragent: d.kontragent, srok: d.srok }); },
  },
  signal_otgovor: {
    pravo: 'uchastva',
    proveri(m, k, c) { const x = ot(m.signali, k.id, 'Няма такъв сигнал.'); iska(c.moga('vodi') || x.podal === c.koy, 'Отговаря само подателят и управлението.'); return { id: x.id, tekst: dalag(k.tekst, 'Напишете отговора.', 2000), faylove: faylove(k.faylove) }; },
    prilozhi: (m, d, z) => hod(m, d.id, z, d.tekst),
  },
  signal_reshen: {
    pravo: 'vodi',
    proveri: (m, k) => ({ id: otvoren(m, k.id).id, tekst: dalag(k.tekst, 'Напишете какво е направено. Подателят ще го получи.', 2000) }),
    prilozhi: (m, d, z) => hod(m, d.id, z, d.tekst, { st: 'reshen', reshenNa: z.den }),
  },
  signal_otvori: {
    pravo: 'uchastva',
    proveri(m, k, c) { const x = ot(m.signali, k.id, 'Няма такъв сигнал.'); iska(x.st === 'reshen', 'Сигналът вече е отворен.'); iska(c.moga('vodi') || x.podal === c.koy, 'Само подателят и управлението отварят сигнала пак.'); return { id: x.id, tekst: dalag(k.tekst, 'Напишете какво не е наред.', 2000) }; },
    prilozhi: (m, d, z) => hod(m, d.id, z, `Отворен пак: ${d.tekst}`, { st: 'raboti', reshenNa: null }),
  },
  // ---- местата с QR стикер
  myasto_novo: {
    pravo: 'vodi',
    proveri: (m, k, c) => { const ime = kratak(k.ime, 'Напишете мястото, например „Асансьор“.', 60); iska(!m.mesta.some((x) => !x.mahnato && x.ime.toLowerCase() === ime.toLowerCase()), 'Това място вече го има.'); return { ime, chesti: (k.chesti ?? []).map((x) => poZhelanie(x, 60)).filter(Boolean).slice(0, 6), kontragent: kontragent(m, k.kontragent), kod: c.kod(10) }; },
    prilozhi: (m, d) => m.mesta.push({ id: m.mesta.length + 1, ...d }),
  },
  myasto_mahni: {
    pravo: 'vodi',
    proveri: (m, k) => ({ id: ot(m.mesta.filter((x) => !x.mahnato), k.id, 'Няма такова място.').id }),
    prilozhi: (m, d) => { m.mesta = m.mesta.map((x) => (x.id === d.id ? { ...x, mahnato: true } : x)); },
  },
};
