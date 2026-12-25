// Известията на екрана на телефона или компютъра. Праща се само почукване, текстът се взима с влезлия профил.
import { cheti, prati } from '../obshto/api.js';

const ima = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iOS = /iPhone|iPad/.test(navigator.userAgent), otEkran = matchMedia('(display-mode: standalone)').matches;
const bayt = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** vklyucheno, izklyucheno, zabraneno, nyama (браузърът не може) или ekran (iPhone иска първо добавяне на екрана). */
export async function sastoyanie() {
  if (!ima) return iOS && !otEkran ? 'ekran' : 'nyama';
  if (Notification.permission === 'denied') return 'zabraneno';
  return (await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription()) ? 'vklyucheno' : 'izklyucheno';
}
export async function vklyuchi() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Браузърът не разреши известията. Разрешете ги от настройките му и опитайте пак.');
  await navigator.serviceWorker.register('/pochukvane.js');
  const r = await navigator.serviceWorker.ready, { klyuch } = await cheti('telefon');
  let p;
  try { p = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bayt(klyuch) }); } catch { throw new Error('Браузърът не успя да включи известията. Проверете интернет и опитайте пак.'); }
  try { return await prati('telefon', { kraj: p.endpoint }); } catch (g) { await p.unsubscribe(); throw g; }
}
/** Изключва само това устройство. */
export async function izklyuchi() {
  const p = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
  if (!p) return null;
  const r = await prati('telefon', { kraj: p.endpoint, spri: true });
  await p.unsubscribe();
  return r;
}
