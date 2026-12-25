// Банковото извлечение в касата: чете CSV файла и познава кой превод за какво е. Нищо не записва, това прави касиерът.
import { sbor } from './pari.js';
import { dalzhi } from './dnevnik.js';

/** Файлът е в UTF-8 или в стария windows-1251, с който още изнасят някои банки. */
export function dekodiray(baytove) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(baytove).replace(/^\uFEFF/, ''); } catch { return new TextDecoder('windows-1251').decode(baytove); }
}
/** Редове и полета, с кавички по правилата на CSV. Разделителят се познава по първите редове. */
export function razcheti(t) {
  const nachalo = t.slice(0, 4000), r = [';', '\t', ',', '|'].map((z) => [z, nachalo.split(z).length]).sort((a, b) => b[1] - a[1])[0][0];
  const redove = [];
  let red = [], pole = '', vKav = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (vKav) { if (c !== '"') pole += c; else if (t[i + 1] === '"') { pole += '"'; i++; } else vKav = false; }
    else if (c === '"' && !pole.trim()) { vKav = true; pole = ''; }
    else if (c === r) { red.push(pole.trim()); pole = ''; }
    else if (c === '\n') { red.push(pole.trim()); redove.push(red); red = []; pole = ''; }
    else if (c !== '\r') pole += c;
  }
  if (pole.trim() || red.length) { red.push(pole.trim()); redove.push(red); }
  return redove.filter((x) => x.some(Boolean));
}

/** Колоните, които търсим; първото съвпадение печели, а основанието може да е в няколко. */
export const KOLONI = { data: 'Дата', suma: 'Сума', kredit: 'Постъпления (кредит)', debit: 'Плащания (дебит)', posoka: 'Дебит или кредит', ime: 'Име на платеца', osnovanie: 'Основание', nomer: 'Номер на превода', valuta: 'Валута' };
const DUMI = {
  data: /^(дата|date|вальор|value date|booking)/, posoka: /^(дт\s*\/\s*кт|кт\s*\/\s*дт|д\s*\/\s*к|дебит\s*\/\s*кредит|dr\s*\/\s*cr|debit\s*\/\s*credit|знак)/, kredit: /(кредит|постъпл|^приход|credit)/, debit: /(дебит|^разход|debit)/, suma: /^(сума|amount|стойност)/,
  nomer: /(референ|reference|^ref\b|трансакц|транзакц|^номер|^№)/, valuta: /^(валута|currency|вал\.)/, ime: /(наредител|контрагент|платец|получател|кореспондент|от кого|^име|name|partner|counterparty)/, osnovanie: /(основани|пояснен|описани|details|description|remittance|забележк)/,
};
export function poznayKoloni(red) {
  const k = {};
  red.forEach((x, i) => {
    const t = x.toLowerCase(), koe = Object.keys(DUMI).find((d) => DUMI[d].test(t) && (d === 'osnovanie' || k[d] === undefined));
    if (koe === 'osnovanie') (k.osnovanie ??= []).push(i); else if (koe) k[koe] = i;
  });
  return k;
}
export const stigat = (k) => k.data !== undefined && (k.suma !== undefined || k.kredit !== undefined);
/** Къде са заглавията: първият от началните редове, в който се познават поне дата и сума. */
export function namiraGlava(redove) {
  for (let i = 0; i < Math.min(25, redove.length); i++) { const k = poznayKoloni(redove[i]); if (stigat(k)) return { i, k }; }
  return null;
}
export function chetiData(t) {
  const a = /(\d{4})-(\d{2})-(\d{2})/.exec(t), b = /(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(t), d = a ? `${a[1]}-${a[2]}-${a[3]}` : b ? `${b[3]}-${b[2].padStart(2, '0')}-${b[1].padStart(2, '0')}` : null;
  return d && new Date(`${d}T00:00:00Z`).toISOString?.().slice(0, 10) === d ? d : null;
}
/** „1 234,56“, „1,234.56“, „+52.94“ → центове със знак; null, ако не е сума. */
export function chetiSuma(t) {
  let x = String(t ?? '').replace(/[\s\u00a0€+]|eur|лв\.?/gi, '');
  const minus = /^[-−]/.test(x);
  x = x.replace(/^[-−]/, '');
  const z = Math.max(x.lastIndexOf(','), x.lastIndexOf('.')), sled = x.length - z - 1;
  if (!/^\d[\d.,]*$/.test(x)) return null;
  const tsyalo = z >= 0 && sled <= 2 ? x.slice(0, z) : x, stot = z >= 0 && sled <= 2 ? x.slice(z + 1) : '';
  const c = Number(tsyalo.replace(/[.,]/g, '') || 0) * 100 + Number(stot.padEnd(2, '0') || 0);
  return Number.isSafeInteger(c) ? (minus ? -c : c) : null;
}
const otpechatak = (t) => { let a = 0x811c9dc5, b = 0x1000193; for (const c of t) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 0x01000193) >>> 0; b = Math.imul(b ^ (n + 7), 0x85ebca6b) >>> 0; } return a.toString(36) + b.toString(36); };
/** Входящите преводи. Всеки има траен номер `id`, по който същият файл не се записва втори път. */
export function prochetiPrevodi(redove, { i, k }) {
  const vid = new Map(), izhod = { prevodi: [], izhodyashti: 0, neyasni: 0, drugaValuta: 0 };
  for (const r of redove.slice(i + 1)) {
    const data = chetiData(r[k.data] ?? ''), kr = k.kredit !== undefined ? chetiSuma(r[k.kredit]) : null, db = k.debit !== undefined ? chetiSuma(r[k.debit]) : null;
    let suma = k.kredit !== undefined ? kr : chetiSuma(r[k.suma]);
    if (k.kredit === undefined && k.posoka !== undefined && /^(д|d|-)/i.test(r[k.posoka] ?? '')) suma = suma && -Math.abs(suma);
    if (!data) { if (suma) izhod.neyasni++; continue; } // общи суми и бележки под таблицата
    if (!suma || suma < 0) { if (db || suma < 0) izhod.izhodyashti++; continue; }
    if (k.valuta !== undefined && r[k.valuta] && !/eur|€|евро/i.test(r[k.valuta])) { izhod.drugaValuta++; continue; }
    const ime = (k.ime !== undefined ? r[k.ime] ?? '' : '').slice(0, 100), osnovanie = (k.osnovanie ?? []).map((x) => r[x]).filter(Boolean).join(' ').slice(0, 300), nomer = k.nomer !== undefined ? r[k.nomer] ?? '' : '';
    const osnova = `${data}|${suma}|${nomer || `${ime}|${osnovanie}`}`.toLowerCase(), n = (vid.get(osnova) ?? 0) + 1;
    vid.set(osnova, n);
    izhod.prevodi.push({ id: `b${otpechatak(osnova)}${n > 1 ? `-${n}` : ''}`, data, suma, ime, osnovanie });
  }
  return izhod;
}

const LAT = { a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', e: 'е', z: 'з', i: 'и', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', u: 'у', f: 'ф', h: 'х', c: 'ц', y: 'й', x: 'кс', w: 'в', q: 'я' };
/** Банките често изписват на латиница: „GEORGI SHABLONOV“ става „георги шаблонов“. */
const kirilitsa = (t) => t.toLowerCase().replace(/sht/g, 'щ').replace(/zh/g, 'ж').replace(/ch/g, 'ч').replace(/sh/g, 'ш').replace(/ts/g, 'ц').replace(/yu/g, 'ю').replace(/ya|ia\b/g, 'я').replace(/[a-z]/g, (c) => LAT[c]);
const dumi = (t) => kirilitsa(t).replace(/[^\p{L}\d]+/gu, ' ').split(' ').filter((x) => x.length > 2 && !['еоод', 'оод', 'ет', 'адв'].includes(x));
/** Едно и също лице: поне две общи думи или всички думи на по-краткото име, ако са поне две. */
export function sashtoto(a, b) { const x = new Set(dumi(a)), y = [...new Set(dumi(b))], o = y.filter((z) => x.has(z)).length; return o >= 2; }
/** Обектите, споменати в основанието: „ап 3 и 10“, „ap.7“, „маг. 1“. */
export function obektiV(t, obekti) {
  const x = kirilitsa(t), nameri = [], kl = (s) => { const m = /^(\p{L}+)\D*(\d+)/u.exec(kirilitsa(s).trim()); return m && [m[1].slice(0, 2), m[2]]; };
  for (const m of x.matchAll(/(ап|апартамент|маг|магазин|гараж|офис|ателие|обект)\.?\s*(?:№|no\.?|н-р)?\s*(\d+(?:\s*(?:,|и|\+|&)\s*(?:(?:ап|маг)\.?\s*)?\d+(?!\d*[.,/]\d))*)/gu)) {
    for (const n of m[2].match(/\d+/g)) { const o = obekti.find((y) => { const k = kl(y.ime); return k && k[1] === n && (m[1] === 'обект' || k[0] === m[1].slice(0, 2)); }); if (o && !nameri.includes(o)) nameri.push(o); }
  }
  return nameri;
}

/**
 * Предложение за всеки превод: `st` е sigurno, proveri или nepoznat, а `redove` е по какво се разпределя.
 * `hora` е [{ ime, obekti: [id] }], `naemi` договорите с неплатените им месеци.
 */
export function razpoznay(prevodi, s, { hora = [], naemi = [] } = {}) {
  const zapisani = [...s.plashtaniya, ...s.prihodi].filter((x) => x.prevod && !x.storno).map((x) => x.prevod.split('#')[0]);
  const ostava = new Map(s.obekti.map((o) => [o.id, dalzhi(s, o.id).map((x) => x.ostatak)])), dalg = (id) => sbor(ostava.get(id));
  const naemite = naemi.map((n) => ({ ...n, mesetsi: (n.mesetsi ?? []).filter((m) => m.st !== 'ok').map((m) => ({ period: m.period, suma: m.suma - m.plateno })) }));
  const platili = s.plashtaniya.filter((p) => p.platets && !p.storno).map((p) => ({ ime: p.platets, obekti: [p.obekt] }));
  /** Колко най-стари задължения покрива точно сумата; 0, ако не излиза. */
  const mahni = (id, suma) => { const r = ostava.get(id); let x = suma; while (r.length && x > 0) { const z = Math.min(r[0], x); x -= z; r[0] -= z; if (!r[0]) r.shift(); } };
  const tochni = (id, suma) => { let x = 0; for (const z of ostava.get(id)) { x += z; if (x === suma) return true; } return false; };
  return [...prevodi].sort((a, b) => a.data.localeCompare(b.data)).map((p) => {
    if (zapisani.includes(p.id)) return { ...p, st: 'zapisan', redove: [] };
    const n = p.ime && naemite.find((x) => sashtoto(x.naematel, p.ime) && x.mesetsi.length), m = n && (n.mesetsi.find((x) => x.suma === p.suma) ?? null);
    if (m) { n.mesetsi = n.mesetsi.filter((x) => x !== m); return { ...p, st: 'sigurno', redove: [{ naem: n.id, period: m.period, suma: p.suma }] }; }
    const vTeksta = obektiV(p.osnovanie, s.obekti).map((o) => o.id), poIme = p.ime ? [...new Set([...hora, ...platili].filter((x) => sashtoto(x.ime, p.ime)).flatMap((x) => x.obekti))] : [];
    const koi = vTeksta.length ? vTeksta : poIme;
    if (koi.length) {
      const edin = koi.find((id) => dalg(id) === p.suma) ?? koi.find((id) => tochni(id, p.suma));
      if (koi.length > 1 && sbor(koi, dalg) === p.suma) { const redove = koi.map((id) => ({ obekt: id, suma: dalg(id) })).filter((x) => x.suma); for (const r of redove) mahni(r.obekt, r.suma); return { ...p, st: 'sigurno', redove }; }
      if (edin && (koi.length === 1 || !vTeksta.length || vTeksta.length === 1)) { mahni(edin, p.suma); return { ...p, st: 'sigurno', redove: [{ obekt: edin, suma: p.suma }] }; }
      // Сумата не излиза: първо се покриват задълженията по реда на обектите, остатъкът остава при последния.
      let x = p.suma;
      const redove = koi.map((id, i) => { const z = i === koi.length - 1 ? x : Math.min(x, dalg(id)); x -= z; return { obekt: id, suma: z }; }).filter((r) => r.suma);
      for (const r of redove) mahni(r.obekt, r.suma);
      return { ...p, st: 'proveri', redove };
    }
    const tochno = s.obekti.filter((o) => dalg(o.id) === p.suma);
    return { ...p, st: 'nepoznat', redove: [], podskazka: tochno.length === 1 ? tochno[0].id : null };
  });
}
