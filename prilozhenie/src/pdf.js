// PDF от приложението. Прави го същата страница на сайта, която прави и файловете там, затова документът е еднакъв и заключен.
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { SAYT } from './vrazka';

const CHAKA = 30_000, STRANITSA = `${SAYT}/prilozhenie/`;
export function usePdf() {
  const [iskan, setIskan] = useState(null), chaka = useRef(null), zaGotov = useRef(null), izvikano = useRef(false);
  const napravi = (html, ime) => new Promise((da, ne) => {
    if (Platform.OS === 'web') { ne(new Error('PDF се прави в приложението на телефона.')); return; }
    const t = setTimeout(() => { setIskan(null); ne(new Error('Документът не се направи. Проверете интернета и опитайте пак.')); }, CHAKA);
    chaka.current = { da: (x) => { clearTimeout(t); setIskan(null); da(x); }, ne: (g) => { clearTimeout(t); setIskan(null); ne(g); } };
    setIskan({ html, ime });
  });
  const spodeli = async (html, ime) => {
    const f = new File(Paths.cache, `${ime.replace(/[№\s]+/g, ' ').trim()}.pdf`), b64 = await napravi(html, ime);
    if (f.exists) f.delete();
    f.create(); f.write(b64, { encoding: 'base64' });
    await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: ime });
  };
  /** Вика се веднъж, когато екранът е готов. */
  const kogatoGotov = (f) => { zaGotov.current = f; if (!izvikano.current) { izvikano.current = true; setTimeout(() => zaGotov.current?.(), 400); } };
  const greshka = () => chaka.current?.ne(new Error('Документът не се направи. Проверете интернета и опитайте пак.'));
  const skrit = iskan ? <View style={{ width: 1, height: 1, opacity: 0, position: 'absolute' }} pointerEvents="none"><WebView source={{ uri: STRANITSA }} originWhitelist={[SAYT]} incognito
    injectedJavaScript={`window.napraviPdf(${JSON.stringify(iskan).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ')}); true;`}
    onMessage={(e) => { let x; try { x = JSON.parse(e.nativeEvent.data); } catch { return; } if (x.pdf) chaka.current?.da(x.pdf); else greshka(); }} onError={greshka} onHttpError={greshka} /></View> : null;
  return { napravi, spodeli, kogatoGotov, skrit };
}
