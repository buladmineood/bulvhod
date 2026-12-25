// Човек без вход: търси своя и иска достъп или регистрира етажна собственост, която управлява.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { WebView } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ekran, Karta, T, Kopche, Pole, Chipove, Greshka, List, Red, useDeystvie } from '../chasti';
import Ikona from '../ikona';
import { useDanni } from '../danni';
import { useVid } from '../vid';
import { SAYT, VERSIYA, cheti, prati } from '../vrazka';
import { pokazhiData } from '../../../public/kasa/src/dati.js';

const ST = { chaka: (z) => ['chaka', `Чака от ${pokazhiData(z.data)}`], otkazana: (z) => ['zle', `Не е приета: ${z.prichina}`] };

function Zayavka({ es, zatvori }) {
  const d = useDanni(), a = useDeystvie(), [ime, setIme] = useState(d.az?.ime ?? ''), [obekt, setObekt] = useState(''), [rolya, setRolya] = useState('sobstvenik'), [belezhka, setBelezhka] = useState('');
  return <><T>Домоуправителят ще види имената, имейла и обекта Ви и ще реши.</T>
    <Pole etiket="Три имена" value={ime} onChangeText={setIme} autoComplete="name" autoCapitalize="words" maxLength={120} />
    <Pole etiket="Обект" value={obekt} onChangeText={setObekt} placeholder="Ап. 7" maxLength={60} />
    <Chipove etiket="Вие сте" izbran={rolya} izbor={[['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']]} onIzbor={setRolya} />
    <Pole etiket="Бележка (по желание)" value={belezhka} onChangeText={setBelezhka} visoko maxLength={500} pod="Не пишете ЕГН и не пращайте документи оттук." />
    <Greshka t={a.greshka} />
    <Kopche t="Изпратете заявката" zaeto={a.zaeto} onPress={() => a.pravi(async () => { await prati('zayavka', { es: es.id, ime, obekt, rolya, belezhka }); zatvori(); d.kazhi('Заявката е изпратена. Ще получите писмо с отговора.'); await d.obnovi(); })} /></>;
}

/** Регистрацията е същата страница като на сайта, със сесията на приложението. Щом стане готова, входът се отваря тук. */
function Stranitsa({ zatvori, gotovo }) {
  const c = useVid(), r = useSafeAreaInsets();
  const otkaz = () => Alert.alert('Затворете регистрацията?', 'Ако не сте я изпратили, въведеното няма да се запази.', [{ text: 'Останете', style: 'cancel' }, { text: 'Затворете', style: 'destructive', onPress: () => zatvori() }]);
  const kade = ({ url }) => {
    if (url === 'about:blank') return true;
    const m = /^https:\/\/www\.bulvhod\.eu(\/[^?#]*)(?:\?([^#]*))?/.exec(url);
    if (m?.[1] === '/registratsiya/') return true;
    const vhod = ['/portal/', '/kasa/'].includes(m?.[1]) && /(?:^|&)v=([\w-]+)/.exec(m[2] ?? '')?.[1];
    if (vhod) gotovo(vhod); else if (['/profil/', '/vhod/', '/'].includes(m?.[1])) zatvori(); else if (/^https:/.test(url)) WebBrowser.openBrowserAsync(url).catch(() => {});
    return false;
  };
  return <Modal visible animationType="slide" onRequestClose={otkaz} statusBarTranslucent navigationBarTranslucent><View style={{ flex: 1, backgroundColor: c.fon, paddingTop: r.top }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 52 }}><T v="h2" style={{ flex: 1 }}>Нова етажна собственост</T><Pressable accessibilityRole="button" accessibilityLabel="Затворете" hitSlop={10} onPress={otkaz}><Ikona ime="x" tsvyat={c.tekst} /></Pressable></View>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, paddingBottom: r.bottom }}>
      <WebView source={{ uri: `${SAYT}/registratsiya/` }} originWhitelist={['https://*', 'about:*']} sharedCookiesEnabled setSupportMultipleWindows={false} applicationNameForUserAgent={`BulVhod/${VERSIYA}`} onShouldStartLoadWithRequest={kade} startInLoadingState style={{ flex: 1, backgroundColor: c.fon }} />
    </KeyboardAvoidingView></View></Modal>;
}

/** Търсене и заявки; ползва се и от човек без вход, и от човек, който добавя още един. */
export function NameriVhod() {
  const d = useDanni(), a = useDeystvie(), [q, setQ] = useState(''), [r, setR] = useState(null), [es, setEs] = useState(null), [reg, setReg] = useState(false), z = d.az?.zayavki ?? [];
  const tarsi = () => a.pravi(async () => { if (q.trim().length < 3) throw new Error('Напишете поне три букви от улицата.'); setR((await cheti(`es?q=${encodeURIComponent(q.trim())}`)).es); });
  return <>
    {z.length > 0 && <Karta><T v="h2">Вашите заявки</T>{z.map((x, i) => <Red key={x.id} ik="file-text" t={`${x.obekt}, ${x.es}`} znak={ST[x.st]?.(x)} posleden={i === z.length - 1} />)}</Karta>}
    <Karta><T v="h2">Намерете входа си</T><T tih>Ако сте собственик или ползвател, поискайте достъп от домоуправителя.</T>
      <Pole etiket="Улица, номер, вход" value={q} onChangeText={setQ} returnKeyType="search" onSubmitEditing={tarsi} autoCorrect={false} /><Greshka t={a.greshka} /><Kopche t="Търсете" zaeto={a.zaeto} onPress={tarsi} />
      {r && (r.length ? r.map((x, i) => <Red key={x.id} ik="map" t={x.ime} pod={`${x.adres}. Управлява: ${x.upravitel}`} posleden={i === r.length - 1} onPress={() => setEs(x)} />) : <T>Няма такъв вход. Може още да не е регистриран. Кажете на домоуправителя си за БулВход.</T>)}</Karta>
    {d.az?.registratsiya && <Karta vid="nebe"><T v="h2">Управлявате етажна собственост?</T><T>За избрания управител или председател на управителния съвет. Пригответе протокола от избора и списъка с идеалните части. Входът работи веднага, с пробен период.</T><Kopche t="Регистрирайте я" vid="vtoro" onPress={() => setReg(true)} /></Karta>}
    <List otvoren={Boolean(es)} zatvori={() => setEs(null)} zaglavie={es ? `Достъп до ${es.ime}` : ''}>{es && <Zayavka es={es} zatvori={() => setEs(null)} />}</List>
    {reg && <Stranitsa zatvori={() => { setReg(false); d.obnovi(); }} gotovo={(id) => { setReg(false); d.smeniVhod(id); }} />}
  </>;
}
export function DrugVhod() { return <Ekran><T v="h1">Още един вход</T><NameriVhod /></Ekran>; }
