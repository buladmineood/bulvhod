// Общото за модулите: текст, час, празници и работно време.
import { iska, tekst } from '../greshka.js';
import { validnaData } from '../../../kasa/src/dati.js';
import { plyusDni } from '../srokove.js';
export { iska, tekst };

/** Дълъг текст: редовете се пазят. */
export function dalag(x, kakvo, maks = 4000) {
  const t = String(x ?? '').replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  iska(t !== '', kakvo);
  iska(t.length <= maks, `Текстът е по-дълъг от ${maks} знака.`);
  return t;
}
export const kratak = (x, kakvo, maks = 160) => { const t = tekst(x, kakvo); iska(t.length <= maks, `Съкратете до ${maks} знака.`); return t; };
export const poZhelanie = (x, maks = 300) => String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, maks);
export const data = (x, kakvo = 'Въведете дата.') => { iska(validnaData(x), kakvo); return x; };
export const chas = (x, kakvo = 'Въведете час като 18:30.') => { iska(/^([01]\d|2[0-3]):[0-5]\d$/.test(x ?? ''), kakvo); return x; };
export const suma = (x, kakvo = 'Въведете сума, по-голяма от нула.') => { iska(Number.isSafeInteger(x) && x > 0, kakvo); return x; };
export const ot = (spisak, id, kakvo) => { const x = spisak.find((y) => y.id === Number(id)); iska(x, kakvo); return x; };
export const edno = (x, dopustimi, kakvo) => { iska(Object.hasOwn(dopustimi, String(x)), kakvo); return x; };
/** Номерата на прикачените файлове. Самите файлове са отделно. */
export const faylove = (x) => (Array.isArray(x) ? x : []).slice(0, 10).map((f) => { iska(/^[a-z0-9]{16}$/.test(f?.id ?? ''), 'Файлът не е качен докрай.'); return { id: f.id, ime: poZhelanie(f.ime, 120) || 'Файл' }; });

const FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Миг → „2027-01-04T10:30“ по българско време. Такива текстове се сравняват направо. */
export const tochno = (ms) => { const p = Object.fromEntries(FORMAT.formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
/** Обратното: българско време → миг. */
export function mig(t) {
  const utc = Date.parse(`${t}:00Z`);
  let ms = utc - 2 * 3_600_000;
  if (tochno(ms) !== t) ms = utc - 3 * 3_600_000;
  return ms;
}

/** Православният Великден, григорианска дата. */
export function velikden(g) {
  const a = g % 4, b = g % 7, c = g % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, m = Math.floor((d + e + 114) / 31), den = ((d + e + 114) % 31) + 1;
  return plyusDni(`${g}-${String(m).padStart(2, '0')}-${String(den).padStart(2, '0')}`, 13); // разликата между календарите до 2099 г.
}
const POSTOYANNI = { '01-01': 'Нова година', '03-03': 'Освобождението на България', '05-01': 'Ден на труда', '05-06': 'Гергьовден', '05-24': 'Ден на българската азбука и култура', '09-06': 'Ден на Съединението', '09-22': 'Ден на независимостта', '12-24': 'Бъдни вечер', '12-25': 'Рождество Христово', '12-26': 'Рождество Христово' };
/** Името на официалния празник по чл. 154, ал. 1 от Кодекса на труда или null. */
export function praznik(d) {
  if (POSTOYANNI[d.slice(5)]) return POSTOYANNI[d.slice(5)];
  const v = velikden(Number(d.slice(0, 4)));
  return { [plyusDni(v, -2)]: 'Разпети петък', [plyusDni(v, -1)]: 'Велика събота', [v]: 'Великден', [plyusDni(v, 1)]: 'Велики понеделник' }[d] ?? null;
}
export const denOtSedmitsata = (d) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 е понеделник
/** Почивен: събота, неделя, празник или работният ден, в който се пренася празник от почивните дни (чл. 154, ал. 2). */
export function pochiven(d) {
  let ostavat = 0, x = plyusDni(d, -12), dnes = false;
  for (; x <= d; x = plyusDni(x, 1)) {
    const kray = denOtSedmitsata(x) > 4;
    if (kray && POSTOYANNI[x.slice(5)]) ostavat++;
    dnes = kray || Boolean(praznik(x)) || ostavat > 0;
    if (!kray && !praznik(x) && ostavat) ostavat--;
  }
  return dnes;
}
/** Месец напред или назад, „ГГГГ-ММ“. */
export const plyusMesets = (p, n) => { const t = Number(p.slice(0, 4)) * 12 + Number(p.slice(5)) - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
