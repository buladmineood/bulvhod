// Влизане, код от телефона, условия и заключеният екран.
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { SvgXml } from 'react-native-svg';
import { Ekran, Karta, T, Kopche, Vrazka, Pole, Otmetka, Greshka, List, Red, useDeystvie } from '../chasti';
import { useDanni } from '../danni';
import { useVid } from '../vid';
import { prati } from '../vrazka';
import { sTelefona, poImeyl } from '../vlez';
import { NameriVhod } from './registratsiya';
import { ROLI } from '../../../public/obshto/demo.js';

const ZNAK = (t) => `<svg viewBox="0 0 48.5 56" xmlns="http://www.w3.org/2000/svg"><path fill="#e3b04b" d="M2.5 0H10.5a2.5 2.5 0 0 1 2.5 2.5V53.5a2.5 2.5 0 0 1-2.5 2.5H2.5a2.5 2.5 0 0 1-2.5-2.5V2.5a2.5 2.5 0 0 1 2.5-2.5Z"/><path fill="${t}" d="M19 0H32.4a13.1 13.1 0 0 1 13.1 13.1V13.15a13.1 13.1 0 0 1-13.1 13.1H19a2.5 2.5 0 0 1-2.5-2.5V2.5a2.5 2.5 0 0 1 2.5-2.5Z"/><path fill="${t}" d="M19 29.75H35.4a13.1 13.1 0 0 1 13.1 13.1V42.9a13.1 13.1 0 0 1-13.1 13.1H19a2.5 2.5 0 0 1-2.5-2.5V32.25a2.5 2.5 0 0 1 2.5-2.5Z"/></svg>`;
export function Znakat({ n = 44 }) { const c = useVid(); return <SvgXml xml={ZNAK(c.tekst)} width={n * 0.866} height={n} accessibilityLabel="БулВход" />; }
const Glava = ({ t, pod }) => <View style={{ gap: 14, marginTop: 26, marginBottom: 6 }}><Znakat /><T v="h1">{t}</T>{Boolean(pod) && <T tih>{pod}</T>}</View>;

/** Нов профил или забравена парола: сървърът праща връзка, която връща в приложението. */
function PoImeyl({ nachalen, otvoren, zatvori }) {
  const x = useDeystvie(), [m, setM] = useState(nachalen), [praten, setPraten] = useState(null);
  const pusni = () => x.pravi(async () => { const i = m.trim(); await poImeyl(i); setPraten(i); });
  return <List otvoren={otvoren} zatvori={() => { setPraten(null); zatvori(); }} zaglavie={praten ? 'Проверете пощата си' : 'Връзка по имейл'}>{praten
    ? <><T>Изпратихме връзка на {praten}. Отворете я на този телефон: ще потвърдите имейла си, ще изберете парола и ще се върнете тук.</T><T v="s">Няма писмо? Вижте в „Спам“ или опитайте пак след няколко минути.</T><Kopche t="Добре" onPress={() => { setPraten(null); zatvori(); }} /></>
    : <><T>За нов профил и за забравена парола. Пишем Ви връзка, с която влизате.</T><Pole etiket="Вашият имейл" value={m} onChangeText={setM} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} returnKeyType="send" onSubmitEditing={pusni} /><Greshka t={x.greshka} /><Kopche t="Изпратете връзка" ik="mail" zaeto={x.zaeto} onPress={pusni} /></>}</List>;
}

export function Vlizane() {
  const d = useDanni(), c = useVid(), x = useDeystvie(), [imeyl, setImeyl] = useState(''), [parola, setParola] = useState(''), [primer, setPrimer] = useState(false), pole = useRef(null);
  const [koy, setKoy] = useState(null), [nov, setNov] = useState(false), sas = (d2) => { setKoy(d2); x.pravi(async () => { if (await sTelefona(d2)) await d.vlyazah(); }); };
  const vlez = () => { setKoy('parola'); x.pravi(async () => {
    if (!imeyl.trim() || !parola) throw new Error('Въведете имейла и паролата си.');
    await prati('parola', { imeyl: imeyl.trim(), parola, zapomni: true });
    setParola(''); await d.vlyazah();
  }); };
  return <Ekran gore bezObnovyavane>
    <Glava t="Влезте в БулВход" pod="Таксите, сигналите и решенията на Вашия вход." />
    <Kopche t="Продължете с Google" ik="google" vid="vtoro" zaeto={x.zaeto && koy === 'google'} spryano={x.zaeto} onPress={() => sas('google')} />
    <Kopche t="Продължете с Microsoft" ik="microsoft" vid="vtoro" zaeto={x.zaeto && koy === 'microsoft'} spryano={x.zaeto} onPress={() => sas('microsoft')} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 }}><View style={{ flex: 1, height: 1, backgroundColor: c.liniya }} /><T v="s">или с имейл и парола</T><View style={{ flex: 1, height: 1, backgroundColor: c.liniya }} /></View>
    <Pole etiket="Имейл" value={imeyl} onChangeText={setImeyl} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} returnKeyType="next" onSubmitEditing={() => pole.current?.focus()} />
    <Pole etiket="Парола" ref={pole} value={parola} onChangeText={setParola} secureTextEntry autoCapitalize="none" autoComplete="current-password" returnKeyType="go" onSubmitEditing={vlez} />
    <Greshka t={x.greshka} />
    <Kopche t="Влезте" zaeto={x.zaeto && koy === 'parola'} spryano={x.zaeto} onPress={vlez} />
    <Vrazka t="Нов профил или забравена парола" onPress={() => setNov(true)} />
    <PoImeyl key={nov ? 1 : 0} nachalen={imeyl} otvoren={nov} zatvori={() => setNov(false)} />
    <Karta vid="nebe" style={{ marginTop: 12 }}><T v="h2">Първо искате да разгледате?</T><T>Има примерен вход с измислени хора. Нищо не се записва и не излиза от телефона.</T><Vrazka t="Отворете примерния вход" onPress={() => setPrimer(true)} /></Karta>
    <Vrazka t="Лични данни" onPress={() => Linking.openURL('https://legal.buladmin.eu/bulvhod/lichni-danni/')} />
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
  const d = useDanni(), x = useDeystvie(), [da, setDa] = useState(false), [danni, setDanni] = useState(false);
  return <Ekran gore bezObnovyavane><Glava t="Преди да продължите" pod="Условията за ползване са нови. Прочетете ги и решете дали да ги приемете." />
    <Karta><Red ik="file-text" t="Условия за ползване" onPress={() => Linking.openURL('https://legal.buladmin.eu/bulvhod/usloviya/')} /><Red ik="shield-check" t="Лични данни" posleden onPress={() => Linking.openURL('https://legal.buladmin.eu/bulvhod/lichni-danni/')} /></Karta>
    <Otmetka t="Прочетох и приемам условията за ползване" vkl={da} onSmyana={setDa} /><Otmetka t="Прочетох политиката за лични данни" vkl={danni} onSmyana={setDanni} /><Greshka t={x.greshka} />
    <Kopche t="Продължете" spryano={!da || !danni} zaeto={x.zaeto} onPress={() => x.pravi(async () => { await prati('priemi', { usloviya: true, lichniDanni: true }); await d.vlyazah(); })} /><Vrazka t="Излезте" onPress={d.izlez} /></Ekran>;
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
  return <Ekran gore><Glava t={z.length ? 'Заявката Ви чака' : 'Още нямате вход'} pod={z.length ? 'Домоуправителят ще я прегледа. Щом Ви даде достъп, входът се отваря тук.' : 'Домоуправителят Ви кани по имейл или Вие намирате входа си и искате достъп.'} />
    <NameriVhod /><Kopche t="Проверете пак" vid="vtoro" zaeto={d.obnovyava} onPress={() => d.obnovi()} /><T v="s">Влезли сте с {d.az?.imeyl}.</T><Vrazka t="Излезте" onPress={d.izlez} /></Ekran>;
}
export function NyamaVrazka() {
  const d = useDanni();
  return <Ekran gore bezObnovyavane><Glava t="Няма връзка" pod="Приложението още няма запазени данни. Проверете интернета и опитайте пак." /><Kopche t="Опитайте пак" zaeto={d.obnovyava} onPress={() => d.obnovi()} /><Vrazka t="Към входа" onPress={() => d.setFaza('vhod')} /></Ekran>;
}

