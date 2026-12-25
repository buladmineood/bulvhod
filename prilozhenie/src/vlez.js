// Влизане през браузъра и по връзка от имейл. Ключът остава в телефона, а се връща само еднократен код, който без него не върши работа.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { SAYT, prati } from './vrazka';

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
  const r = await WebBrowser.openAuthSessionAsync(`${SAYT}/api/oauth/${dostavchik}/nachalo?prilozhenie=${await novaProba()}`, 'bulvhod://vlizane');
  return r.type === 'success' ? zavarshi(r.url) : false;
}
/** Връзка по имейл: за нов профил и за забравена парола. Отворена на този телефон, връща в приложението. */
export const poImeyl = async (imeyl) => prati('vrazka', { imeyl, prilozhenie: await novaProba() });
