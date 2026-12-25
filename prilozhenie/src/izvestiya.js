// Известията на телефона. Приложението само пита нашия сървър има ли нещо ново; текстът не минава през друга фирма.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cheti, ePrimer } from './vrazka';

const ZADACHA = 'bulvhod-izvestiya', POKAZANO = 'izv-pokazano', KANAL = 'izvestiya';
const naTelefon = Platform.OS !== 'web';

/** Пита за новите и показва само тези след последното показано. */
async function proveri() {
  const { spisak } = await cheti('izvestiya'), posledno = Number(await AsyncStorage.getItem(POKAZANO));
  const novi = spisak.filter((x) => !x.vidyano && x.n > posledno).sort((a, b) => a.n - b.n);
  for (const x of novi.slice(-5)) {
    await Notifications.scheduleNotificationAsync({ identifier: `n${x.n}`, content: { title: x.zaglavie, body: x.tekst, data: { vhod: x.vhod, kam: x.kam } }, trigger: { channelId: KANAL } });
  }
  if (spisak.length) await AsyncStorage.setItem(POKAZANO, String(Math.max(posledno, ...spisak.map((x) => x.n))));
}
if (naTelefon) {
  TaskManager.defineTask(ZADACHA, async () => {
    try { await proveri(); return BackgroundTask.BackgroundTaskResult.Success; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
  });
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
}
/** Иска разрешение от телефона. Връща false при отказ. */
export async function razreshi() {
  if (!naTelefon) return false;
  await Notifications.setNotificationChannelAsync(KANAL, { name: 'Известия от входа', importance: Notifications.AndroidImportance.DEFAULT });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  // Старите вече са прочетени в профила; тръгва се от следващото.
  const { spisak } = await cheti('izvestiya');
  await AsyncStorage.setItem(POKAZANO, String(Math.max(0, ...spisak.map((x) => x.n))));
  return true;
}
export async function sledi() {
  if (!naTelefon) return;
  try { if (!(await TaskManager.isTaskRegisteredAsync(ZADACHA))) await BackgroundTask.registerTaskAsync(ZADACHA, { minimumInterval: 15 }); } catch { /* телефонът не позволява работа на заден план */ }
}
export async function neSledi() {
  if (!naTelefon || ePrimer()) return;
  try { if (await TaskManager.isTaskRegisteredAsync(ZADACHA)) await BackgroundTask.unregisterTaskAsync(ZADACHA); await Notifications.dismissAllNotificationsAsync(); await AsyncStorage.removeItem(POKAZANO); } catch { /* не е било включено */ }
}
/** Вика `f({ vhod, kam })`, когато човекът натисне известие, и за това, с което е отворено приложението. */
export function priNatiskane(f) {
  if (!naTelefon) return () => {};
  const kum = (r) => { const d = r?.notification?.request?.content?.data; if (d?.kam !== undefined) f(d); };
  const parvo = Notifications.getLastNotificationResponse();
  if (parvo) { kum(parvo); Notifications.clearLastNotificationResponse(); }
  const s = Notifications.addNotificationResponseReceivedListener((r) => { kum(r); Notifications.clearLastNotificationResponse(); });
  return () => s.remove();
}
