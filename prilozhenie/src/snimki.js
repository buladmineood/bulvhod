// Снимките за сигнал: намаляват се на телефона, за да минат и през слаб интернет.
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';

const NAY = 2000, papka = () => new Directory(Paths.document, 'chakashti');
async function namali({ uri, width, height }) {
  const k = ImageManipulator.manipulate(uri);
  if (Math.max(width ?? 0, height ?? 0) > NAY) k.resize(width >= height ? { width: NAY } : { height: NAY });
  const r = await (await k.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  if (Platform.OS === 'web') return r.uri;
  // Във временната папка системата може да я изтрие, преди да е пратена.
  const p = papka();
  if (!p.exists) p.create({ intermediates: true });
  const f = new File(r.uri), nov = new File(p, `${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`);
  await f.copy(nov);
  return nov.uri;
}
/** 'kamera' или 'galeriya'. Връща адресите на снимките; празно, ако човекът се е отказал. */
export async function snimay(otkade, ostavat = 5) {
  if (otkade === 'kamera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new Error('Телефонът не дава достъп до камерата. Разрешете го от настройките или изберете снимка от галерията.');
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    return r.canceled ? [] : Promise.all(r.assets.map(namali));
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: ostavat, quality: 1 });
  return r.canceled ? [] : Promise.all(r.assets.slice(0, ostavat).map(namali));
}
export async function izchistiSnimki() {
  if (Platform.OS === 'web') return;
  try { const p = papka(); if (p.exists) p.delete(); } catch { /* нямало е снимки */ }
}
