import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Danni, useDanni } from './danni';
import { useVid, SH } from './vid';
import { Vest } from './chasti';
import Ikona from './ikona';
import { priNatiskane } from './izvestiya';
import { otchetiEkran } from './nativno';
import { Vlizane, Kod, Usloviya, Zaklyucheno, BezVhod, NyamaVrazka, Znakat } from './ekrani/vlizane';
import { Nachalo } from './ekrani/nachalo';
import { Signali, Signal, NovSignal, Skaner, Gost } from './ekrani/signali';
import { Pari, Moite, MoyaKvitantsiya, RazhodiVhod, Otcheti, Dalzhat, Obekt, Priemi, Kvitantsiya, Razhodi } from './ekrani/pari';
import { Kalendar, Zaemane, Sabranie } from './ekrani/kalendar';
import { Ankety, Anketa } from './ekrani/ankety';
import { Obekti, Deklaratsiya } from './ekrani/deklaratsiya';
import { DrugVhod } from './ekrani/registratsiya';
import { Oshte, Izvestiya, Nastroyki, Zayavki, otidi } from './ekrani/oshte';

SplashScreen.preventAutoHideAsync().catch(() => {});
const Stek = createNativeStackNavigator(), Tabove = createBottomTabNavigator();
const EKRANI = { Signal, NovSignal, Gost, Moite, MoyaKvitantsiya, RazhodiVhod, Otcheti, Dalzhat, Obekt, Priemi, Kvitantsiya, Razhodi, Zaemane, Sabranie, Ankety, Anketa, Obekti, Deklaratsiya, Izvestiya, Nastroyki, Zayavki, DrugVhod };
const TABOVE = [['Nachaloto', 'Начало', 'layout-dashboard', Nachalo], ['Signalite', 'Сигнали', 'wrench', Signali], ['Parite', 'Пари', 'wallet', Pari], ['Kalendarat', 'Календар', 'calendar-days', Kalendar], ['Oshte', 'Още', 'menu', Oshte]];

function Osnovno() {
  const c = useVid(), d = useDanni(), r = useSafeAreaInsets(), novi = d.m.mozhe.vodi ? d.m.signali.filter((x) => x.st === 'nov').length : 0;
  return <Tabove.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: c.tekst, tabBarInactiveTintColor: c.tih, tabBarHideOnKeyboard: true, tabBarStyle: { backgroundColor: c.karta, borderTopColor: c.liniya, height: 64 + r.bottom, paddingTop: 5 }, tabBarLabelStyle: { fontFamily: SH.p, fontSize: 12, lineHeight: 18 }, tabBarBadgeStyle: { backgroundColor: '#e3b04b', color: '#10294c', fontFamily: SH.b, fontSize: 12 } }}>
    {TABOVE.map(([ime, t, ik, Komp]) => <Tabove.Screen key={ime} name={ime} component={Komp} options={{ title: t, tabBarIcon: ({ color }) => <Ikona ime={ik} n={24} tsvyat={color} />, tabBarBadge: ime === 'Signalite' && novi ? novi : undefined }} />)}
  </Tabove.Navigator>;
}
function Pred() {
  const c = useVid(), d = useDanni(), nav = useRef(null), chaka = useRef(null);
  const E = { vhod: Vlizane, kod: Kod, usloviya: Usloviya, zaklyucheno: Zaklyucheno, bezvhod: BezVhod, greshka: NyamaVrazka }[d.faza], gotovo = d.faza === 'gotovo' && d.p;
  const otvori = () => { const x = chaka.current; if (!x || !nav.current?.isReady()) return; chaka.current = null; otidi(nav.current, x.kam, d.rolyaKasa); };
  // Известието може да дойде, докато приложението е заключено или е на друг вход: пази се, докато стане време.
  useEffect(() => priNatiskane((x) => { chaka.current = x; if (gotovo && x.vhod === d.v?.id) otvori(); else if (gotovo) d.smeniVhod(x.vhod); }), [Boolean(gotovo), d.v?.id]);
  useEffect(() => { if (!gotovo || !chaka.current) return; if (chaka.current.vhod !== d.v?.id && d.az.vhodove.some((v) => v.id === chaka.current.vhod)) d.smeniVhod(chaka.current.vhod); else setTimeout(otvori, 50); }, [Boolean(gotovo), d.v?.id]);
  if (E) return <E />;
  if (!gotovo) return <View style={{ flex: 1, backgroundColor: c.fon, alignItems: 'center', justifyContent: 'center', gap: 28 }}><Znakat n={72} /><ActivityIndicator color={c.tekst} accessibilityLabel="Зарежда се" /></View>;
  return <NavigationContainer ref={nav} onReady={otvori} onStateChange={() => { if (d.nastroyki.statistika === true && !d.ePrimer) otchetiEkran(nav.current?.getCurrentRoute()?.name ?? ''); }} theme={{ ...DefaultTheme, dark: c.tamno, colors: { ...DefaultTheme.colors, background: c.fon, card: c.fon, text: c.tekst, border: c.liniya, primary: c.vrazka } }}>
    <Stek.Navigator key={d.v?.id + d.rolyaKasa} screenOptions={{ title: '', headerShadowVisible: false, headerTintColor: c.tekst, headerStyle: { backgroundColor: c.fon }, contentStyle: { backgroundColor: c.fon }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stek.Screen name="Tabove" component={Osnovno} options={{ headerShown: false }} />
      {Object.entries(EKRANI).map(([ime, Komp]) => <Stek.Screen key={ime} name={ime} component={Komp} />)}
      <Stek.Screen name="Skaner" component={Skaner} />
    </Stek.Navigator></NavigationContainer>;
}
function Ramka() {
  const c = useVid(), [gotovi, greshka] = useFonts({ Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold }), da = gotovi || greshka;
  useEffect(() => { SystemUI.setBackgroundColorAsync(c.fon).catch(() => {}); }, [c.fon]);
  useEffect(() => { if (da) SplashScreen.hideAsync().catch(() => {}); }, [da]);
  return da ? <View style={{ flex: 1, backgroundColor: c.fon }}><StatusBar style={c.tamno ? 'light' : 'dark'} /><Pred /><Vest /></View> : null;
}
export default function App() { return <SafeAreaProvider><Danni><Ramka /></Danni></SafeAreaProvider>; }
