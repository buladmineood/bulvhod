// Връзката със сървъра. Сесията е бисквитка, която пази самата система; приложението не я вижда и не я записва.
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as demo from '../../public/obshto/demo.js';
import { spriChasovnika } from '../../public/kasa/src/dati.js';

export const SAYT = 'https://www.bulvhod.eu';
export const VERSIYA = '1.0';
const OSNOVA = Platform.OS === 'web' ? '' : SAYT;
const AGENT = Platform.OS === 'web' ? {} : { 'User-Agent': `BulVhod/${VERSIYA} (${Platform.OS === 'ios' ? 'iOS' : 'Android'}; ${String(Device.modelName ?? '').replace(/[^\x20-\x7e]/g, '')})` };
const CHAKA = 25_000;

let primer = false;
/** Примерният вход работи изцяло в телефона, със същите правила и измислени хора. */
export function pusniPrimer(rolya) { primer = Boolean(rolya); if (rolya) demo.kato(rolya); else spriChasovnika(null); }
export const ePrimer = () => primer;

export class GreshkaVrazka extends Error {}
const nyamaMrezha = () => Object.assign(new GreshkaVrazka('Няма връзка с интернет. Опитайте пак след малко.'), { mrezha: true });

async function zayavka(pat, oshte) {
  const spirachka = new AbortController(), t = setTimeout(() => spirachka.abort(), CHAKA);
  let r;
  try { r = await fetch(`${OSNOVA}/api/${pat}`, { credentials: 'include', cache: 'no-store', ...oshte, headers: { ...AGENT, ...oshte?.headers }, signal: spirachka.signal }); } catch { throw nyamaMrezha(); } finally { clearTimeout(t); }
  const x = await r.json().catch(() => ({ greshka: 'Сървърът не отговори. Опитайте пак.' }));
  if (r.ok) return x;
  throw Object.assign(new GreshkaVrazka(x.greshka ?? 'Сървърът не отговори. Опитайте пак.'), { status: r.status, kod: Boolean(x.kod), usloviya: Boolean(x.usloviya) });
}
export const cheti = (pat) => (primer ? demo.otgovori(pat) : zayavka(pat));
export const prati = (pat, telo = {}) => (primer ? demo.otgovori(pat, telo) : zayavka(pat, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) }));

/** Качва снимка от телефона и връща { id, ime }. */
export async function kachi(vhod, uri) {
  if (primer) throw new Error('В примерния вход не се качват снимки. Махнете снимката и продължете.');
  let telo;
  try { telo = await (await fetch(uri)).blob(); } catch { throw new Error('Снимката не може да се прочете. Махнете я и я направете пак.'); }
  return zayavka(`v/${vhod}/fayl`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-BulVhod': '1', 'X-Ime': encodeURIComponent('Снимка.jpg') }, body: telo });
}
export const faylAdres = (vhod, id) => ({ uri: `${OSNOVA}/api/v/${vhod}/fayl?id=${encodeURIComponent(id)}`, headers: AGENT });
