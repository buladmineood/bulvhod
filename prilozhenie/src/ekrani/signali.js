// Сигналите: списък, подробности, нов сигнал със снимка и скенерът за стикера.
import { useEffect, useState } from 'react';
import { Image, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ekran, Karta, T, Kopche, Pole, PoleData, Otmetka, Greshka, Chipove, Red, Znak, Prazno, List, useDeystvie, broy } from '../chasti';
import { useDanni } from '../danni';
import { useVid } from '../vid';
import Ikona from '../ikona';
import { snimay } from '../snimki';
import { cheti, prati, faylAdres } from '../vrazka';
import { VIDOVE, ST } from '../../../public/portal/src/moduli/signali.js';
import { pokazhiData, pokazhiChas } from '../../../public/kasa/src/dati.js';

export const IK = { povreda: 'wrench', oplakvane: 'bell', predlozhenie: 'lightbulb', vapros: 'message-circle' };

export function Signali() {
  const d = useDanni(), nav = useNavigation(), [f, setF] = useState('otvoreni'), vodi = d.m.mozhe.vodi;
  const vs = [...d.m.signali].reverse(), otv = vs.filter((x) => x.st !== 'reshen'), novi = otv.filter((x) => x.st === 'nov').length, r = f === 'otvoreni' ? otv : f === 'moi' ? vs.filter((x) => x.moy) : vs.filter((x) => x.st === 'reshen');
  return <Ekran gore>
    <T v="h1">{vodi && novi ? `${broy(novi, 'нов сигнал чака', 'нови сигнала чакат')} действие` : otv.length ? `${broy(otv.length, 'отворен сигнал', 'отворени сигнала')}` : 'Няма отворени сигнали'}</T>
    <View style={{ flexDirection: 'row', gap: 10 }}><Kopche t="Подайте сигнал" ik="plus" style={{ flex: 1 }} onPress={() => nav.navigate('NovSignal')} /><Kopche t="Стикер" ik="qr-code" vid="vtoro" onPress={() => nav.navigate('Skaner')} /></View>
    {d.opashka.map((z) => <Karta key={z.klyuch} vid="pyasak"><T b>{z.ime || 'Сигнал'}</T><T v="s">Записан е на телефона и ще тръгне, щом има интернет.</T></Karta>)}
    <Chipove etiket="Кои сигнали" izbran={f} onIzbor={setF} izbor={[['otvoreni', `Отворени ${otv.length}`], ['moi', 'Моите'], ['resheni', 'Решени']]} />
    {r.length ? <Karta style={{ paddingVertical: 4 }}>{r.map((x, i) => <Red key={x.id} ik={IK[x.vid]} t={x.zaglavie} pod={[x.kade, pokazhiData(x.den)].filter(Boolean).join(', ')} znak={ST[x.st]} posleden={i === r.length - 1} onPress={() => nav.navigate('Signal', { id: x.id })} />)}</Karta>
      : <Prazno ik="wrench" t={f === 'moi' ? 'Не сте подавали сигнали' : f === 'resheni' ? 'Още няма решени сигнали' : 'Нищо не чака поправка'} pod={f === 'otvoreni' ? 'Ако видите повреда, снимайте я и я пратете оттук.' : ''} />}
  </Ekran>;
}

export function Snimki({ faylove }) {
  const d = useDanni(), [golyama, setGolyama] = useState(null), r = useSafeAreaInsets();
  if (!faylove?.length || d.ePrimer) return null;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{faylove.map((f) => /\.pdf$/i.test(f.ime) ? <T key={f.id} v="s">{f.ime}: отваря се от сайта</T> : <Pressable key={f.id} accessibilityRole="imagebutton" accessibilityLabel={`Снимка ${f.ime}`} onPress={() => setGolyama(f)}><Image source={faylAdres(d.v.id, f.id)} style={{ width: 96, height: 96, borderRadius: 10, backgroundColor: '#cfe0f5' }} /></Pressable>)}
    <Modal visible={Boolean(golyama)} onRequestClose={() => setGolyama(null)} statusBarTranslucent navigationBarTranslucent><Pressable accessibilityRole="button" accessibilityLabel="Затворете снимката" style={{ flex: 1, backgroundColor: '#0a162a', paddingTop: r.top, paddingBottom: r.bottom }} onPress={() => setGolyama(null)}>{golyama && <Image resizeMode="contain" source={faylAdres(d.v.id, golyama.id)} style={{ flex: 1 }} />}</Pressable></Modal></View>;
}

export function Signal() {
  const d = useDanni(), { id } = useRoute().params, x = d.m.signali.find((y) => y.id === Number(id)), a = useDeystvie(), [list, setList] = useState(null), [tekst, setTekst] = useState(''), [kon, setKon] = useState(null), [srok, setSrok] = useState(null), [pismo, setPismo] = useState(false);
  if (!x) return <Ekran><Prazno ik="wrench" t="Този сигнал не се вижда от Вашия профил" /></Ekran>;
  const vodi = d.m.mozhe.vodi, otvoren = x.st !== 'reshen', otvori = (k) => { setTekst(''); a.setGreshka(''); setKon(x.kontragent ?? null); setSrok(x.srok ?? null); setPismo(false); setList(k); };
  const zap = (komanda, gotovo) => a.pravi(async () => { const r = await d.zapishiM(komanda, { ime: `Отговор: ${x.zaglavie}` }); setList(null); d.kazhi(r === 'chaka' ? 'Ще се изпрати, щом има интернет.' : gotovo); });
  const L = { vazlozhi: ['Кой ще го поправи', 'Запишете', () => zap({ tip: 'signal_vazlozhi', id: x.id, kontragent: kon, srok, pismo: Boolean(kon) && pismo }, kon ? 'Сигналът е възложен.' : 'Поехте сигнала.')], otgovor: ['Отговор', 'Изпратете', () => zap({ tip: 'signal_otgovor', id: x.id, tekst }, 'Отговорът е изпратен.')], reshen: ['Какво е направено', 'Отбележете като решен', () => zap({ tip: 'signal_reshen', id: x.id, tekst }, 'Сигналът е решен.')], otvori: ['Какво не е наред', 'Отворете пак', () => zap({ tip: 'signal_otvori', id: x.id, tekst }, 'Сигналът е отворен пак.')] }[list];
  const firma = d.m.kontragenti.find((k) => k.id === x.kontragent);
  return <Ekran dolu={vodi && otvoren ? <><View style={{ flexDirection: 'row', gap: 10 }}><Kopche t={x.st === 'nov' ? 'Поемете' : 'Променете'} malko vid="vtoro" style={{ flex: 1 }} onPress={() => otvori('vazlozhi')} /><Kopche t="Отговор" malko vid="vtoro" style={{ flex: 1 }} onPress={() => otvori('otgovor')} /></View><Kopche t="Решен е" ik="check" malko onPress={() => otvori('reshen')} /></> : null}>
    <T v="h1">{x.zaglavie}</T><Znak st={ST[x.st]} />
    <Karta><T>{x.opisanie}</T><Snimki faylove={x.faylove} />
      <T v="s">{[VIDOVE[x.vid], x.kade, pokazhiData(x.den)].filter(Boolean).join(', ')}{x.dok ? `, № ${x.dok}` : ''}</T>
      {vodi && Boolean(x.podalIme) && <T v="s">Подаден от {x.gost ? `${x.gost.ime}, през стикера` : x.podalIme}</T>}
      {vodi && x.gost?.telefon && <Kopche t={`Обадете се на ${x.gost.ime}`} ik="phone" vid="vtoro" malko onPress={() => Linking.openURL(`tel:${x.gost.telefon.replace(/\s/g, '')}`)} />}
      {x.iAz > 0 && <T v="s">{x.iAz === 1 ? 'Още един човек има същия проблем.' : `Още ${x.iAz} души имат същия проблем.`}</T>}</Karta>
    {(x.izpalnitel || x.srok) && <Karta vid="nebe"><T b>{x.izpalnitel ? `Възложен на ${x.izpalnitel}` : 'Поема го домоуправителят'}</T>{x.srok && <T>Очаква се до {pokazhiData(x.srok)}</T>}{firma?.telefon && <Kopche t={`Обадете се: ${firma.telefon}`} ik="phone" vid="vtoro" malko onPress={() => Linking.openURL(`tel:${firma.telefon.replace(/\s/g, '')}`)} />}</Karta>}
    {x.hod.length > 0 && <View style={{ gap: 12 }}><T v="h2">Какво стана дотук</T>{x.hod.map((h, i) => <Karta key={i}><T>{h.tekst}</T><T v="s">{h.ime}, {pokazhiChas(Date.parse(h.koga))}</T></Karta>)}</View>}
    {!vodi && !x.moy && otvoren && <Kopche t={x.azSashto ? 'Отбелязахте, че и при Вас е така' : 'И при мен е така'} ik="thumbs-up" vid="vtoro" spryano={x.azSashto} zaeto={a.zaeto} onPress={() => zap({ tip: 'signal_iaz', id: x.id }, 'Отбелязано е.')} />}
    {!vodi && x.moy && otvoren && <Kopche t="Допълнете сигнала" vid="vtoro" onPress={() => otvori('otgovor')} />}
    {!otvoren && (vodi || x.moy) && <Kopche t="Проблемът се върна" vid="vtoro" onPress={() => otvori('otvori')} />}
    {!list && <Greshka t={a.greshka} />}
    <List otvoren={Boolean(list)} zatvori={() => setList(null)} zaglavie={L?.[0] ?? ''}>
      {list === 'vazlozhi' ? <><Chipove etiket="Изпълнител" izbran={kon} onIzbor={setKon} izbor={[[null, 'Аз'], ...d.m.kontragenti.map((k) => [k.id, k.ime])]} /><PoleData etiket="Очаква се до (по желание)" x={srok} onSmyana={setSrok} ot={d.dnes} dnes={d.dnes} />{Boolean(kon && d.m.kontragenti.find((k) => k.id === kon)?.imeyl) && <Otmetka t="Пратете сигнала на фирмата по имейл" vkl={pismo} onSmyana={setPismo} />}</>
        : <Pole etiket={list === 'reshen' ? 'Подателят ще го получи' : 'Текст'} visoko value={tekst} onChangeText={setTekst} maxLength={2000} autoFocus />}
      <Greshka t={a.greshka} /><Kopche t={L?.[1] ?? ''} zaeto={a.zaeto} onPress={L?.[2]} />
    </List>
  </Ekran>;
}

export function NovSignal() {
  const d = useDanni(), c = useVid(), nav = useNavigation(), { myasto: parvo } = useRoute().params ?? {}, a = useDeystvie();
  const [vid, setVid] = useState('povreda'), [myasto, setMyasto] = useState(parvo ?? null), [kade, setKade] = useState(''), [opisanie, setOpisanie] = useState(''), [snimki, setSnimki] = useState([]), [vidim, setVidim] = useState(true);
  const mesta = d.m.mesta.filter((x) => !x.mahnato), m = mesta.find((x) => x.id === myasto);
  const dobavi = (ot) => a.pravi(async () => { const n = await snimay(ot, 5 - snimki.length); setSnimki((x) => [...x, ...n].slice(0, 5)); });
  const prati_ = () => a.pravi(async () => {
    if (!opisanie.trim()) throw new Error('Опишете какво се случва.');
    const r = await d.zapishiM({ tip: 'signal_nov', vid, myasto, kade: m ? '' : kade, opisanie: opisanie.trim(), vidim: vid !== 'oplakvane' && vidim }, { snimki, ime: opisanie.trim().split('\n')[0].slice(0, 60) });
    nav.goBack(); d.kazhi(r === 'chaka' ? 'Сигналът е записан и ще тръгне, щом има интернет.' : d.m.mozhe.vodi ? 'Сигналът е записан.' : 'Сигналът е изпратен на домоуправителя.');
  });
  return <Ekran bezObnovyavane dolu={<><Greshka t={a.greshka} /><Kopche t="Изпратете сигнала" ik="send" zaeto={a.zaeto} onPress={prati_} /></>}>
    <T v="h1">Какво става?</T>
    <Chipove etiket="Вид" izbran={vid} onIzbor={setVid} izbor={Object.entries(VIDOVE)} />
    {mesta.length > 0 && <View style={{ gap: 8 }}><T v="h3">Къде</T><Chipove etiket="Място" izbran={myasto} onIzbor={setMyasto} izbor={[...mesta.map((x) => [x.id, x.ime]), [null, 'Другаде']]} /></View>}
    {!m && <Pole etiket="Място" placeholder="Например стълбище, етаж 2" value={kade} onChangeText={setKade} maxLength={80} />}
    {m?.chesti?.length > 0 && <View style={{ gap: 8 }}><T v="h3">Най-често</T><Chipove etiket="Чест проблем" izbran={m.chesti.find((x) => opisanie.startsWith(x)) ?? null} izbor={m.chesti.map((x) => [x, x])} onIzbor={(x) => setOpisanie(`${x}. `)} /></View>}
    <Pole etiket="Опишете проблема" visoko value={opisanie} onChangeText={setOpisanie} maxLength={3000} />
    <View style={{ gap: 10 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{snimki.map((u, i) => <View key={u}><Image source={{ uri: u }} accessibilityLabel={`Снимка ${i + 1}`} style={{ width: 92, height: 92, borderRadius: 10 }} /><Pressable accessibilityRole="button" accessibilityLabel={`Махнете снимка ${i + 1}`} hitSlop={8} onPress={() => setSnimki(snimki.filter((x) => x !== u))} style={[st.mahni, { backgroundColor: c.karta, borderColor: c.liniya }]}><Ikona ime="x" n={18} tsvyat={c.tekst} /></Pressable></View>)}</View>
      {snimki.length < 5 && <View style={{ flexDirection: 'row', gap: 10 }}><Kopche t="Снимайте" ik="camera" vid="vtoro" malko style={{ flex: 1 }} spryano={a.zaeto} onPress={() => dobavi('kamera')} /><Kopche t="Галерия" ik="image" vid="vtoro" malko style={{ flex: 1 }} spryano={a.zaeto} onPress={() => dobavi('galeriya')} /></View>}</View>
    {vid === 'oplakvane' ? <T v="s">Оплакването го вижда само домоуправителят.</T> : <Otmetka t="Да се вижда и от съседите" pod="Без името Ви и без снимките. Така другите знаят, че вече е съобщено." vkl={vidim} onSmyana={setVidim} />}
  </Ekran>;
}

/** Стикерът сочи към /signal/?s=вход.код. */
export const otStiker = (t) => { const [, es, kod] = /^https:\/\/(?:www\.)?bulvhod\.eu\/signal\/?\?s=([a-z0-9-]{2,40})\.([a-z0-9]{10,12})$/.exec(String(t).trim()) ?? []; return es ? { es, kod } : null; };
export function Skaner() {
  const d = useDanni(), nav = useNavigation(), [p, iskam] = useCameraPermissions(), [st_, setSt] = useState({}), c = useVid();
  useEffect(() => { if (p && !p.granted && p.canAskAgain) iskam(); }, [p?.granted]);
  const prochete = async (t) => {
    if (st_.zaeto || st_.greshka) return;
    const s = otStiker(t);
    if (!s) return setSt({ greshka: 'Това не е стикер на БулВход. Насочете камерата към стикера във входа.' });
    setSt({ zaeto: true });
    try {
      const x = await cheti(`stikar/${s.es}/${s.kod}`), svoy = s.es === d.v?.id;
      if (!svoy) return nav.replace('Gost', { ...s, ...x });
      nav.replace('NovSignal', { myasto: d.m.mesta.find((y) => !y.mahnato && y.ime === x.myasto)?.id });
    } catch (g) { setSt({ greshka: g.message }); }
    return undefined;
  };
  if (!p?.granted) return <Ekran bezObnovyavane><Prazno ik="camera" t="Камерата е нужна само за стикера" pod="Приложението не записва и не праща нищо от нея." /><Kopche t="Разрешете камерата" onPress={() => (p?.canAskAgain === false ? Linking.openSettings() : iskam())} /></Ekran>;
  return <View style={{ flex: 1, backgroundColor: '#0a162a' }}><CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={st_.zaeto || st_.greshka ? undefined : (r) => prochete(r.data)} />
    <View pointerEvents="none" style={st.ramka}><View style={{ width: 240, height: 240, borderWidth: 4, borderColor: '#e3b04b', borderRadius: 20 }} /></View>
    <View style={[st.podskazka, { backgroundColor: c.fon }]}>{st_.greshka ? <><Greshka t={st_.greshka} /><Kopche t="Сканирайте пак" onPress={() => setSt({})} /></> : <T style={{ textAlign: 'center' }}>{st_.zaeto ? 'Отваря се мястото' : 'Насочете камерата към стикера с QR код'}</T>}</View></View>;
}
/** Сигнал от стикер в чужд вход: без профил там, с име и телефон. */
export function Gost() {
  const d = useDanni(), nav = useNavigation(), x = useRoute().params, a = useDeystvie(), [f, setF] = useState({ opisanie: '', ime: d.v?.ime ?? '', telefon: '' }), pole = (k) => ({ value: f[k], onChangeText: (t) => setF({ ...f, [k]: t }) });
  return <Ekran bezObnovyavane dolu={<><Greshka t={a.greshka} /><Kopche t="Изпратете сигнала" zaeto={a.zaeto} onPress={() => a.pravi(async () => { const r = await prati(`stikar/${x.es}/${x.kod}`, f); nav.goBack(); d.kazhi(`Сигналът е изпратен с номер ${r.nomer}.`); })} /></>}>
    <T v="h1">{x.myasto}: какво става?</T><T tih>{x.vhod}</T>{x.chesti?.length > 0 && <Chipove etiket="Най-често" izbran={x.chesti.find((y) => f.opisanie.startsWith(y)) ?? null} izbor={x.chesti.map((y) => [y, y])} onIzbor={(y) => setF({ ...f, opisanie: `${y}. ` })} />}
    <Pole etiket="Опишете проблема" visoko maxLength={2000} {...pole('opisanie')} /><Pole etiket="Име" maxLength={80} autoComplete="name" {...pole('ime')} /><Pole etiket="Телефон" keyboardType="phone-pad" maxLength={30} autoComplete="tel" pod="Вижда го само управлението на този вход." {...pole('telefon')} /></Ekran>;
}
const st = StyleSheet.create({
  mahni: { position: 'absolute', top: -8, right: -8, width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ramka: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  podskazka: { position: 'absolute', left: 16, right: 16, bottom: 36, borderRadius: 14, padding: 16, gap: 10 },
});
