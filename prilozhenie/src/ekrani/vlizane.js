// Влизане, код от телефона, условия и заключеният екран.
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import * as LocalAuthentication from 'expo-local-authentication';
import { SvgXml } from 'react-native-svg';
import { Ekran, Karta, T, Kopche, Vrazka, Pole, Otmetka, Greshka, List, Red, useDeystvie } from '../chasti';
import { useDanni } from '../danni';
import { useVid } from '../vid';
import { SAYT, prati } from '../vrazka';
import { ROLI } from '../../../public/obshto/demo.js';

const ZNAK = (t) => `<svg viewBox="0 0 48.5 56" xmlns="http://www.w3.org/2000/svg"><path fill="#e3b04b" d="M2.5 0H10.5a2.5 2.5 0 0 1 2.5 2.5V53.5a2.5 2.5 0 0 1-2.5 2.5H2.5a2.5 2.5 0 0 1-2.5-2.5V2.5a2.5 2.5 0 0 1 2.5-2.5Z"/><path fill="${t}" d="M19 0H32.4a13.1 13.1 0 0 1 13.1 13.1V13.15a13.1 13.1 0 0 1-13.1 13.1H19a2.5 2.5 0 0 1-2.5-2.5V2.5a2.5 2.5 0 0 1 2.5-2.5Z"/><path fill="${t}" d="M19 29.75H35.4a13.1 13.1 0 0 1 13.1 13.1V42.9a13.1 13.1 0 0 1-13.1 13.1H19a2.5 2.5 0 0 1-2.5-2.5V32.25a2.5 2.5 0 0 1 2.5-2.5Z"/></svg>`;
export function Znakat({ n = 44 }) { const c = useVid(); return <SvgXml xml={ZNAK(c.tekst)} width={n * 0.866} height={n} accessibilityLabel="БулВход" />; }
const Glava = ({ t, pod }) => <View style={{ gap: 14, marginTop: 26, marginBottom: 6 }}><Znakat /><T v="h1">{t}</T>{Boolean(pod) && <T tih>{pod}</T>}</View>;

const base64url = (x) => x.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Влизане през браузъра: Google, Microsoft, връзка по имейл или парола, както на сайта. Връща false, ако човекът се е отказал. */
async function prezBrauzara() {
  const klyuch = [...Crypto.getRandomBytes(32)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const proba = base64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, klyuch, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const r = await WebBrowser.openAuthSessionAsync(`${SAYT}/vhod/?prilozhenie=${proba}`, 'bulvhod://vlizane');
  if (r.type !== 'success') return false;
  const k = /[?&]k=([0-9a-f]{64})/.exec(r.url)?.[1];
  if (!k) throw new Error('Влизането не завърши. Опитайте пак.');
  await prati('vlezprilozhenie', { k, klyuch });
  return true;
}

export function Vlizane() {
  const d = useDanni(), c = useVid(), x = useDeystvie(), [imeyl, setImeyl] = useState(''), [parola, setParola] = useState(''), [primer, setPrimer] = useState(false), pole = useRef(null);
  const vlez = () => x.pravi(async () => {
    if (!imeyl.trim() || !parola) throw new Error('Въведете имейла и паролата си.');
    await prati('parola', { imeyl: imeyl.trim(), parola, zapomni: true });
    setParola(''); await d.vlyazah();
  });
  return <Ekran gore bezObnovyavane>
    <Glava t="Влезте в БулВход" pod="Таксите, сигналите и решенията на Вашия вход." />
    <Kopche t="Продължете през браузъра" ik="key-round" zaeto={x.zaeto && !parola} spryano={x.zaeto} onPress={() => { setParola(''); x.pravi(async () => { if (await prezBrauzara()) await d.vlyazah(); }); }} />
    <T v="s">С Google, Microsoft, връзка по имейл или парола. След влизането се връщате тук.</T>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 }}><View style={{ flex: 1, height: 1, backgroundColor: c.liniya }} /><T v="s">или направо с парола</T><View style={{ flex: 1, height: 1, backgroundColor: c.liniya }} /></View>
    <Pole etiket="Имейл" value={imeyl} onChangeText={setImeyl} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} returnKeyType="next" onSubmitEditing={() => pole.current?.focus()} />
    <Pole etiket="Парола" ref={pole} value={parola} onChangeText={setParola} secureTextEntry autoCapitalize="none" autoComplete="current-password" returnKeyType="go" onSubmitEditing={vlez} />
    <Greshka t={x.greshka} />
    <Kopche t="Влезте" vid="vtoro" zaeto={x.zaeto && Boolean(parola)} spryano={x.zaeto} onPress={vlez} />
    <Karta vid="nebe" style={{ marginTop: 12 }}><T v="h2">Още нямате профил?</T><T>Разгледайте примерен вход с измислени хора. Нищо не се записва и не излиза от телефона.</T><Vrazka t="Отворете примерния вход" onPress={() => setPrimer(true)} /></Karta>
    <Vrazka t="Лични данни" onPress={() => Linking.openURL(`${SAYT}/poveritelnost/`)} />
    <List otvoren={primer} zatvori={() => setPrimer(false)} zaglavie="Гледайте примера като">
      <View>{[['sobstvenik', 'user', 'Своите задължения, сигнали и анкети'], ['domoupravitel', 'layout-dashboard', 'Какво чака, сигнали, разходи, кой дължи'], ['kasier', 'wallet', 'Приема плащания с квитанция'], ['kontrolyor', 'shield-check', 'Вижда всичко, без да променя']].map(([r, ik, pod], i) => <Red key={r} ik={ik} t={ROLI[r][1]} pod={pod} posleden={i === 3} onPress={() => { setPrimer(false); d.primer(r); }} />)}</View>
    </List>
  </Ekran>;
}

export function Kod() {
  const d = useDanni(), x = useDeystvie(), [kod, setKod] = useState(''), [rez, setRez] = useState(false), [pomni, setPomni] = useState(true);
  const prati_ = (k) => x.pravi(async () => { await prati('vtorikod', { kod: k.trim(), zapomni: pomni }); await d.vlyazah(); });
  return <Ekran gore bezObnovyavane><Glava t="Въведете кода от телефона" pod={rez ? 'Всеки резервен код важи за едно влизане.' : 'Отворете приложението за кодове и препишете шестте цифри за БулВход. Сменят се на 30 секунди.'} />
    <Pole etiket={rez ? 'Резервен код' : 'Код'} value={kod} autoFocus autoCapitalize="characters" keyboardType={rez ? 'default' : 'number-pad'} autoComplete="one-time-code" maxLength={rez ? 10 : 6} onChangeText={(t) => { setKod(t); if (!rez && /^\d{6}$/.test(t)) prati_(t); }} />
    <Otmetka t="Не питай повече на този телефон" vkl={pomni} onSmyana={setPomni} />
    <Greshka t={x.greshka} /><Kopche t="Продължете" zaeto={x.zaeto} onPress={() => prati_(kod)} />
    <Vrazka t={rez ? 'Имам кода от приложението' : 'Нямам го, имам резервен код'} onPress={() => { setRez(!rez); setKod(''); }} /><Vrazka t="Влезте с друг профил" onPress={d.izlez} /></Ekran>;
}

export function Usloviya() {
  const d = useDanni(), x = useDeystvie(), [da, setDa] = useState(false);
  return <Ekran gore bezObnovyavane><Glava t="Преди да продължите" pod="Условията за ползване са нови. Прочетете ги и решете дали да ги приемете." />
    <Karta><Red ik="file-text" t="Условия за ползване" onPress={() => Linking.openURL(`${SAYT}/usloviya/`)} /><Red ik="shield-check" t="Лични данни" posleden onPress={() => Linking.openURL(`${SAYT}/poveritelnost/`)} /></Karta>
    <Otmetka t="Прочетох и приемам условията за ползване" vkl={da} onSmyana={setDa} /><Greshka t={x.greshka} />
    <Kopche t="Продължете" spryano={!da} zaeto={x.zaeto} onPress={() => x.pravi(async () => { await prati('priemi', { usloviya: true }); await d.vlyazah(); })} /><Vrazka t="Излезте" onPress={d.izlez} /></Ekran>;
}

/** Отпечатък, лице или кодът на телефона. */
export async function otpechatak(zashto) {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: zashto, cancelLabel: 'Отказ', disableDeviceFallback: false });
  return r.success;
}
export const imaZaklyuchvane = async () => (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
export function Zaklyucheno() {
  const d = useDanni(), otvori = async () => {
    // Ако човекът е махнал заключването на телефона си, няма с какво да се провери: влиза се наново.
    if (!(await imaZaklyuchvane())) return d.izlez();
    if (await otpechatak('Отключете БулВход')) d.otklyuchi();
    return undefined;
  };
  useEffect(() => { otvori(); }, []);
  return <Ekran gore bezObnovyavane><Glava t="БулВход е заключен" pod="Отключва се с отпечатък, лице или кода на телефона." /><Kopche t="Отключете" ik="fingerprint" onPress={otvori} /><Vrazka t="Излезте от профила" onPress={d.izlez} /></Ekran>;
}

export function BezVhod() {
  const d = useDanni(), z = d.az?.zayavki ?? [];
  return <Ekran gore><Glava t={z.length ? 'Заявката Ви чака' : 'Още нямате вход'} pod={z.length ? 'Домоуправителят ще я прегледа. Щом Ви даде достъп, входът се отваря тук.' : 'Домоуправителят Ви кани по имейл или Вие търсите входа си и пращате заявка от сайта.'} />
    <T v="s">Влезли сте с {d.az?.imeyl}.</T><Kopche t="Проверете пак" zaeto={d.obnovyava} onPress={() => d.obnovi()} /><Kopche t="Намерете входа си на сайта" vid="vtoro" onPress={() => Linking.openURL(`${SAYT}/profil/`)} /><Vrazka t="Излезте" onPress={d.izlez} /></Ekran>;
}
export function NyamaVrazka() {
  const d = useDanni();
  return <Ekran gore bezObnovyavane><Glava t="Няма връзка" pod="Приложението още няма запазени данни. Проверете интернета и опитайте пак." /><Kopche t="Опитайте пак" zaeto={d.obnovyava} onPress={() => d.obnovi()} /><Vrazka t="Към входа" onPress={() => d.setFaza('vhod')} /></Ekran>;
}

