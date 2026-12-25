// Влизане през браузъра и по връзка от имейл. Ключът остава в телефона, а се връща само еднократен код, който без него не върши работа.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { SAYT, prati } from './vrazka';
import Nativno from './nativno';

const KLYUCH = 'vlizane-klyuch', vidyani = new Set();
const base64url = (x) => x.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Пази се и на диска: Android може да спре приложението, докато човекът е в браузъра или в пощата си. */
async function novaProba() {
  const klyuch = [...Crypto.getRandomBytes(32)].map((x) => x.toString(16).padStart(2, '0')).join('');
  await AsyncStorage.setItem(KLYUCH, klyuch);
  return base64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, klyuch, { encoding: Crypto.CryptoEncoding.BASE64 }));
}
export const zabraviProbata = () => AsyncStorage.removeItem(KLYUCH).catch(() => {});

/** Връщане в приложението: bulvhod://vlizane?k=… Един и същ адрес може да дойде по два пътя; действа само първият. */
export async function zavarshi(adres) {
  if (!/^bulvhod:\/\/vlizane\b/.test(adres ?? '') || vidyani.has(adres)) return false;
  const k = /[?&]k=([0-9a-f]{64})/.exec(adres)?.[1];
  if (!k) throw new Error('Влизането не завърши. Опитайте пак.');
  vidyani.add(adres);
  const klyuch = await AsyncStorage.getItem(KLYUCH);
  if (!klyuch) return false;
  await prati('vlezprilozhenie', { k, klyuch });
  await zabraviProbata();
  return true;
}
/** Google и Microsoft отварят направо избора на профил. Връща false, ако човекът се е отказал. */
export async function prezBrauzara(dostavchik) {
  return otvori(`${SAYT}/api/oauth/${dostavchik}/nachalo?prilozhenie=${await novaProba()}`);
}
async function otvori(adres) {
  const r = await WebBrowser.openAuthSessionAsync(adres, 'bulvhod://vlizane');
  return r.type === 'success' ? zavarshi(r.url) : false;
}
/** С профилите от самия телефон. Каквото телефонът или сървърът не може, минава през браузъра. */
export async function sTelefona(dostavchik) {
  if (!Nativno) return prezBrauzara(dostavchik);
  let zheton, nonce;
  try {
    const n = await prati('telefonnachalo');
    if (!n[dostavchik]) return prezBrauzara(dostavchik);
    nonce = n.nonce;
    zheton = await (dostavchik === 'google' ? Nativno.google(n.google, nonce) : Nativno.microsoft(n.microsoft));
  } catch (g) {
    if (g.mrezha) throw g;
    if (g.code === 'OTKAZ') return false;
    console.log(`Влизане с ${dostavchik}: ${g.message}`);
    return prezBrauzara(dostavchik);
  }
  const r = await prati('telefonvlez', { dostavchik, zheton, nonce });
  if (r.brauzar) return prezBrauzara(dostavchik);
  // Нов човек: условията се приемат на сайта, който после връща в приложението.
  if (r.nov) return otvori(`${SAYT}/vhod/?prilozhenie=${await novaProba()}#t=${r.nov}`);
  return true;
}
/** Връзка по имейл: за нов профил и за забравена парола. Отворена на този телефон, връща в приложението. */
export const poImeyl = async (imeyl) => prati('vrazka', { imeyl, prilozhenie: await novaProba() });
