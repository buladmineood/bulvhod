// Градивните части на екраните.
import { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVid, SH } from './vid';
import Ikona from './ikona';
import { useDanni } from './danni';
import { pokazhiData } from '../../public/kasa/src/dati.js';
import { denOtSedmitsata, plyusMesets } from '../../public/portal/src/moduli/obshto.js';

const VIDOVE = {
  h1: { fontFamily: SH.b, fontSize: 27, lineHeight: 34, letterSpacing: -0.4 },
  h2: { fontFamily: SH.b, fontSize: 18, lineHeight: 25 },
  h3: { fontFamily: SH.p, fontSize: 16, lineHeight: 23 },
  tekst: { fontFamily: SH.r, fontSize: 16, lineHeight: 24 },
  s: { fontFamily: SH.r, fontSize: 14, lineHeight: 20 },
  chislo: { fontFamily: SH.b, fontSize: 36, lineHeight: 44, letterSpacing: -0.8 },
  sredno: { fontFamily: SH.b, fontSize: 22, lineHeight: 29, letterSpacing: -0.3 },
};
/** „2026 г.“ и „20:00 ч.“ не се късат на два реда. */
const tsyalo = (x) => (typeof x === 'string' ? x.replace(/(\d) (г|ч)\./g, '$1\u00a0$2.').replace(/№ (?=\d)/g, '№\u00a0').replace(/^ (г|ч)\./, '\u00a0$1.') : Array.isArray(x) ? x.map(tsyalo) : x);
/** Цветът на текста в цветна карта се наследява, за да се чете и при тъмен режим. */
const Varhu = createContext(null);
export function T({ v = 'tekst', b, tih, tsvyat, style, children, ...p }) {
  const c = useVid(), varhu = useContext(Varhu);
  return <Text {...(['h1', 'h2'].includes(v) && { accessibilityRole: 'header' })} style={[VIDOVE[v], b && { fontFamily: SH.p }, { color: tsvyat ?? (varhu ? (tih || v === 's' ? varhu.tih : varhu.t) : tih || v === 's' ? c.tih : c.tekst) }, style]} {...p}>{tsyalo(children)}</Text>;
}
export function Karta({ vid, style, children, onPress, etiket }) {
  const c = useVid();
  const [fon, varhu] = { sin: [c.sin, { t: c.naSin, tih: c.naSinTih }], nebe: [c.nebe, { t: c.naNebe, tih: c.naNebe }], pyasak: [c.pyasak, { t: c.naPyasak, tih: c.naPyasak }] }[vid] ?? [c.karta, null];
  const st = [s.karta, { backgroundColor: fon, borderColor: vid ? fon : c.liniya }, style];
  return <Varhu.Provider value={varhu}>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={etiket} onPress={onPress} style={({ pressed }) => [st, pressed && s.natisnato]}>{children}</Pressable> : <View style={st}>{children}</View>}</Varhu.Provider>;
}
export function Kopche({ t, onPress, vid = 'glavno', ik, zaeto, spryano, style, malko }) {
  const c = useVid(), v = useContext(Varhu), prazno = vid === 'vtoro', opasno = vid === 'opasno';
  const fon = prazno ? 'transparent' : opasno ? c.zleFon : v?.t === c.naSin && vid === 'glavno' ? '#ffffff' : c.glaven, tekst = prazno ? (v?.t ?? c.tekst) : opasno ? c.zle : v?.t === c.naSin && vid === 'glavno' ? '#10294c' : c.varhu;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t} accessibilityState={{ disabled: Boolean(spryano || zaeto), busy: Boolean(zaeto) }} disabled={spryano || zaeto} onPress={onPress}
      style={({ pressed }) => [s.kopche, malko && s.malko, { backgroundColor: fon, borderColor: prazno ? (v ? v.tih : c.silna) : fon }, (pressed || spryano) && s.natisnato, style]}>
      {zaeto ? <ActivityIndicator color={tekst} /> : <>{ik && <Ikona ime={ik} n={malko ? 18 : 20} tsvyat={tekst} />}<Text style={{ fontFamily: SH.p, fontSize: malko ? 15 : 16, color: tekst, textAlign: 'center', flexShrink: 1 }}>{t}</Text></>}
    </Pressable>
  );
}
export function Vrazka({ t, onPress, style }) {
  const c = useVid(), v = useContext(Varhu);
  return <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={[s.vrazka, style]}><Text style={{ fontFamily: SH.p, fontSize: 15, color: v?.t ?? c.vrazka }}>{t}</Text></Pressable>;
}
/** Състояние: винаги с икона и дума, никога само с цвят. */
export function Znak({ st: [vid, tekst] }) {
  const c = useVid(), [ik, ts, fon] = { ok: ['check', c.ok, c.okFon], zle: ['triangle-alert', c.zle, c.zleFon], chaka: ['clock', c.zlatoTekst, c.zlatoFon] }[vid];
  return <View style={[s.znak, { backgroundColor: fon }]}><Ikona ime={ik} n={14} tsvyat={ts} /><Text style={{ fontFamily: SH.p, fontSize: 13, lineHeight: 18, color: ts, flexShrink: 1 }}>{tekst}</Text></View>;
}
/** Кръгла икона пред ред, половин кръг отдясно като табелките в знака. */
export function Tabelka({ ime, tsvyat, fon }) {
  const c = useVid();
  return <View style={[s.tabelka, { backgroundColor: fon ?? c.nebe }]}><Ikona ime={ime} n={20} tsvyat={tsvyat ?? c.naNebe} /></View>;
}
export function Red({ ik, t, pod, dyasno, znak, onPress, posleden }) {
  const c = useVid(), v = useContext(Varhu);
  const vatre = <>
    {ik && <Tabelka ime={ik} />}
    <View style={s.redTekst}><T b>{t}</T>{Boolean(pod) && <T v="s">{pod}</T>}{znak && <View style={{ marginTop: 5 }}><Znak st={znak} /></View>}</View>
    {dyasno !== undefined && (typeof dyasno === 'string' ? <T b style={s.suma}>{dyasno}</T> : dyasno)}
    {onPress && <Ikona ime="chevron-right" n={20} tsvyat={v?.tih ?? c.silna} />}
  </>;
  const st = [s.red, !posleden && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: v?.tih ?? c.liniya }];
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st, pressed && s.natisnato]}>{vatre}</Pressable> : <View style={st}>{vatre}</View>;
}
export function Lineyka({ x, tsvyat }) {
  const c = useVid(), v = useContext(Varhu);
  return <View style={[s.lineyka, { backgroundColor: v ? '#8397b855' : c.vdlab }]}><View style={{ width: `${Math.max(0, Math.min(100, x * 100))}%`, backgroundColor: tsvyat ?? c.zlato, height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} /></View>;
}
/** Избор на едно от няколко. */
export function Chipove({ izbor, izbran, onIzbor, etiket }) {
  const c = useVid();
  return <View accessibilityRole="radiogroup" accessibilityLabel={etiket} style={s.chipove}>{izbor.map(([k, t]) => { const da = k === izbran; return <Pressable key={String(k)} accessibilityRole="radio" accessibilityState={{ checked: da }} onPress={() => onIzbor(k)} style={[s.chip, { borderColor: da ? c.glaven : c.liniya, backgroundColor: da ? c.glaven : c.karta }]}><Text style={{ fontFamily: SH.s, fontSize: 15, color: da ? c.varhu : c.tekst }}>{t}</Text></Pressable>; })}</View>;
}
export function Pole({ etiket, pod, greshka, style, visoko, ...p }) {
  const c = useVid(), [fokus, setFokus] = useState(false);
  return <View style={[{ gap: 6 }, style]}><T v="s" b tsvyat={c.tekst}>{etiket}</T>
    <TextInput accessibilityLabel={etiket} placeholderTextColor={c.tih} onFocus={() => setFokus(true)} onBlur={() => setFokus(false)} multiline={visoko} {...p}
      style={[s.pole, visoko && { minHeight: 110, textAlignVertical: 'top', paddingTop: 12 }, { color: c.tekst, backgroundColor: c.karta, borderColor: greshka ? c.zle : fokus ? c.vrazka : c.silna, borderWidth: fokus ? 2 : 1, margin: fokus ? 0 : 1 }]} />
    {Boolean(pod) && <T v="s">{pod}</T>}</View>;
}
export function Otmetka({ t, pod, vkl, onSmyana }) {
  const c = useVid();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: vkl }} onPress={() => onSmyana(!vkl)} style={s.otmetka}>
    <View style={[s.kutiyka, { borderColor: vkl ? c.glaven : c.silna, backgroundColor: vkl ? c.glaven : c.karta }]}>{vkl && <Ikona ime="check" n={17} tsvyat={c.varhu} />}</View>
    <View style={{ flex: 1 }}><T>{t}</T>{Boolean(pod) && <T v="s">{pod}</T>}</View></Pressable>;
}
export function Greshka({ t }) {
  const c = useVid();
  return t ? <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[s.greshka, { backgroundColor: c.zleFon }]}><Ikona ime="triangle-alert" n={18} tsvyat={c.zle} /><T style={{ flex: 1 }} tsvyat={c.zle}>{t}</T></View> : null;
}
export const Prazno = ({ ik, t, pod }) => <View style={s.prazno}><Tabelka ime={ik} /><T v="h3" style={{ textAlign: 'center' }}>{t}</T>{Boolean(pod) && <T v="s" style={{ textAlign: 'center' }}>{pod}</T>}</View>;

/** Екран с превъртане, дръпване за обновяване и ред, когато няма мрежа. `gore` е за екраните без лента. */
export function Ekran({ children, gore, dolu, bezObnovyavane }) {
  const c = useVid(), r = useSafeAreaInsets(), d = useDanni();
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: c.fon }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.ekran, { paddingTop: gore ? r.top + 14 : 14, paddingBottom: (dolu ? 20 : r.bottom) + 28 }]} refreshControl={bezObnovyavane ? undefined : <RefreshControl refreshing={d.obnovyava} onRefresh={() => d.obnovi()} tintColor={c.tekst} colors={['#10294c']} />}>
      {d.bezMrezha && !bezObnovyavane && <View style={[s.greshka, { backgroundColor: c.zlatoFon }]}><Ikona ime="wifi-off" n={18} tsvyat={c.zlatoTekst} /><T v="s" style={{ flex: 1 }} tsvyat={c.zlatoTekst}>Няма интернет. Виждате данните от {new Date(d.ot).toLocaleString('bg-BG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} ч.</T></View>}
      {children}
    </ScrollView>
    {gore && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: r.top, backgroundColor: c.fon }} />}
    {dolu && <View style={[s.dolu, { borderTopColor: c.liniya, backgroundColor: c.karta, paddingBottom: Math.max(r.bottom, 12) }]}>{dolu}</View>}
  </KeyboardAvoidingView>;
}
/** Потвърждение, че нещо е станало; изчезва само. */
export function Vest() {
  const { vest, setVest } = useDanni(), c = useVid(), r = useSafeAreaInsets();
  useEffect(() => { if (!vest) return undefined; const t = setTimeout(() => setVest(null), vest.vid === 'zle' ? 7000 : 4000); return () => clearTimeout(t); }, [vest]);
  if (!vest) return null;
  const zle = vest.vid === 'zle';
  return <Pressable accessibilityRole="alert" accessibilityLiveRegion="polite" onPress={() => setVest(null)} style={[s.vest, { top: r.top + 58, backgroundColor: zle ? c.zleFon : c.glaven }]}><Ikona ime={zle ? 'triangle-alert' : 'check'} n={20} tsvyat={zle ? c.zle : c.varhu} /><T style={{ flex: 1 }} tsvyat={zle ? c.zle : c.varhu}>{vest.tekst}</T></Pressable>;
}
/** Лист отдолу за кратък въпрос. */
export function List({ otvoren, zatvori, zaglavie, children }) {
  const c = useVid(), r = useSafeAreaInsets();
  return <Modal visible={otvoren} transparent animationType="slide" onRequestClose={zatvori} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessibilityLabel="Затворете" onPress={zatvori} style={[StyleSheet.absoluteFill, { backgroundColor: '#0a162acc' }]} />
      <View style={[s.list, { backgroundColor: c.fon, paddingBottom: r.bottom + 20 }]}>
        <View style={s.listGlava}><T v="h2" style={{ flex: 1 }}>{zaglavie}</T><Pressable accessibilityRole="button" accessibilityLabel="Затворете" hitSlop={10} onPress={zatvori} style={s.kvadrat}><Ikona ime="x" tsvyat={c.tekst} /></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

// ---- дата и час без чужди прозорци
const DNI = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];
export const MESETSI = ['Януари', 'Февруари', 'Март', 'Април', 'Май', 'Юни', 'Юли', 'Август', 'Септември', 'Октомври', 'Ноември', 'Декември'];
export const imeMesets = (p) => `${MESETSI[Number(p.slice(5)) - 1]} ${p.slice(0, 4)} г.`;
export function Mesets({ period, setPeriod, izbran, onDen, dnes, ima = {}, ot, do: do_ }) {
  const c = useVid(), broy = new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5)), 0)).getUTCDate(), prazni = denOtSedmitsata(`${period}-01`);
  const kl = [...Array(prazni).fill(null), ...Array.from({ length: broy }, (_, i) => `${period}-${String(i + 1).padStart(2, '0')}`)];
  while (kl.length % 7) kl.push(null);
  const b = (ik, t, n) => <Pressable accessibilityRole="button" accessibilityLabel={t} hitSlop={6} style={s.kvadrat} onPress={() => setPeriod(plyusMesets(period, n))}><Ikona ime={ik} tsvyat={c.tekst} /></Pressable>;
  return <View><View style={s.mesetsGlava}>{b('chevron-left', 'Предишен месец', -1)}<T v="h3">{imeMesets(period)}</T>{b('chevron-right', 'Следващ месец', 1)}</View>
    <View style={{ flexDirection: 'row' }}>{DNI.map((d) => <View key={d} style={s.den}><T v="s">{d}</T></View>)}</View>
    {Array.from({ length: kl.length / 7 }, (_, r) => <View key={r} style={{ flexDirection: 'row' }}>{kl.slice(r * 7, r * 7 + 7).map((d, i) => { if (!d) return <View key={i} style={s.den} />; const da = d === izbran, spryan = (ot && d < ot) || (do_ && d > do_); return <Pressable key={d} disabled={Boolean(spryan)} accessibilityRole="button" accessibilityLabel={`${pokazhiData(d)}${ima[d] ? `, ${ima[d].length} събития` : ''}`} accessibilityState={{ selected: da, disabled: Boolean(spryan) }} onPress={() => onDen(d)} style={s.den}><View style={[s.denKrag, da && { backgroundColor: c.glaven }, d === dnes && !da && { borderWidth: 2, borderColor: c.zlato }]}><Text style={{ fontFamily: da || d === dnes ? SH.b : SH.s, fontSize: 16, color: da ? c.varhu : spryan ? c.silna : c.tekst, opacity: spryan ? 0.5 : 1 }}>{Number(d.slice(8))}</Text></View><View style={s.tochki}>{(ima[d] ?? []).slice(0, 3).map((g, n) => <View key={n} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: g === 'praznik' ? c.zle : g === 'pari' ? c.zlato : c.vrazka }} />)}</View></Pressable>; })}</View>)}</View>;
}
export function PoleData({ etiket, x, onSmyana, ot, do: do_, dnes, pod }) {
  const c = useVid(), [o, setO] = useState(false), [p, setP] = useState((x || dnes).slice(0, 7)), [godina, setGodina] = useState(false);
  return <View style={{ gap: 6 }}><T v="s" b tsvyat={c.tekst}>{etiket}</T><Pressable accessibilityRole="button" accessibilityLabel={`${etiket}: ${x ? pokazhiData(x) : 'не е избрана'}`} onPress={() => { setP((x || dnes).slice(0, 7)); setGodina(false); setO(true); }} style={[s.pole, s.poleData, { borderColor: c.silna, backgroundColor: c.karta }]}><T tih={!x}>{x ? pokazhiData(x) : 'Изберете дата'}</T><Ikona ime="calendar-days" n={20} tsvyat={c.tih} /></Pressable>{Boolean(pod) && <T v="s">{pod}</T>}
    <List otvoren={o} zatvori={() => setO(false)} zaglavie={etiket}>{godina
      ? <Chipove etiket="Година" izbran={p.slice(0, 4)} izbor={Array.from({ length: 60 }, (_, i) => String(Number(dnes.slice(0, 4)) + 1 - i)).map((g) => [g, g])} onIzbor={(g) => { setP(`${g}${p.slice(4)}`); setGodina(false); }} />
      : <><Mesets period={p} setPeriod={setP} izbran={x} dnes={dnes} ot={ot} do={do_} onDen={(d) => { onSmyana(d); setO(false); }} /><Vrazka t="Друга година" onPress={() => setGodina(true)} /></>}</List></View>;
}

/** Едно действие към сървъра: бутонът чака, а грешката излиза над него. */
export function useDeystvie() {
  const [zaeto, setZaeto] = useState(false), [greshka, setGreshka] = useState('');
  const pravi = async (f) => { if (zaeto) return undefined; setZaeto(true); setGreshka(''); try { return await f(); } catch (g) { setGreshka(g.message); return undefined; } finally { setZaeto(false); } };
  return { zaeto, greshka, setGreshka, pravi };
}
export const broy = (n, edno, mnogo) => `${n} ${n === 1 ? edno : mnogo}`;

export const s = StyleSheet.create({
  ekran: { paddingHorizontal: 16, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  karta: { borderRadius: 14, padding: 16, gap: 10, borderWidth: 1 },
  kopche: { minHeight: 50, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  malko: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 8 },
  natisnato: { opacity: 0.6 },
  vrazka: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  znak: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingLeft: 8, paddingRight: 12, paddingVertical: 4, borderTopLeftRadius: 5, borderBottomLeftRadius: 5, borderTopRightRadius: 14, borderBottomRightRadius: 14 },
  tabelka: { width: 42, height: 38, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 6, borderBottomLeftRadius: 6, borderTopRightRadius: 19, borderBottomRightRadius: 19 },
  red: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  redTekst: { flex: 1, minWidth: 0 },
  suma: { fontVariant: ['tabular-nums'] },
  lineyka: { height: 8, overflow: 'hidden', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  chipove: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 15, paddingVertical: 9, borderWidth: 1.5, borderRadius: 22, maxWidth: '100%' },
  pole: { minHeight: 50, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, fontFamily: SH.r, fontSize: 16 },
  poleData: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  otmetka: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44, paddingVertical: 8 },
  kutiyka: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  greshka: { flexDirection: 'row', gap: 10, alignItems: 'center', borderRadius: 10, padding: 12 },
  prazno: { alignItems: 'center', gap: 10, paddingVertical: 34, paddingHorizontal: 20 },
  dolu: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  vest: { position: 'absolute', left: 16, right: 16, borderRadius: 12, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center', maxWidth: 608, alignSelf: 'center' },
  list: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18, paddingTop: 14, maxHeight: '88%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  listGlava: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  kvadrat: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mesetsGlava: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  den: { flex: 1, alignItems: 'center', minHeight: 48, paddingTop: 2 },
  denKrag: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  tochki: { flexDirection: 'row', gap: 3, height: 6, marginTop: 1 },
  dva: { flexDirection: 'row', gap: 12 },
});
