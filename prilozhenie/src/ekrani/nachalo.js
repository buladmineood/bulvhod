// Началният екран: какво дължа и какво чака човека; за управлението и как върви входът.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ekran, Karta, T, Kopche, Vrazka, Red, Lineyka, List, broy } from '../chasti';
import { useDanni } from '../danni';
import { useVid } from '../vid';
import Ikona from '../ikona';
import { Kontakti } from './pari';
import { format, sbor } from '../../../public/kasa/src/pari.js';
import { periodNa, pokazhiData, pokazhiPeriod, sledvasht } from '../../../public/kasa/src/dati.js';
import { saldo, posledenOtchet, posledenPriklyuchen } from '../../../public/kasa/src/dnevnik.js';
import { FONDOVE } from '../../../public/kasa/src/zues.js';
import { moiteObekti } from '../../../public/portal/src/portal.js';
import { plyusDni } from '../../../public/portal/src/srokove.js';
import { sabitiyaMezhdu } from '../../../public/portal/src/moduli/kalendar.js';
import { otvorenaZaMen } from './ankety';
import { imaStatistika } from '../nativno';

const mes = (p) => pokazhiPeriod(p).split(' ')[0];
/** Каквото чака човека, най-важното първо: [икона, текст, пояснение, екран, параметри]. */
export function chakashto(d) {
  const r = [], { m, p, kasa: k, dnes } = d, s = p.s, dobavi = (...x) => r.push(x), moi = moiteObekti(s, p.koy, dnes);
  if (k && d.rolyaKasa === 'domoupravitel') {
    if (d.zayavki.length) dobavi('users', d.zayavki.length === 1 ? `Заявка за достъп: ${d.zayavki[0].obekt}` : broy(d.zayavki.length, 'заявка', 'заявки за достъп'), d.zayavki[0].ime, 'Zayavki');
    const ch = [...k.razhodi.values()].filter((x) => x.st === 'chaka');
    if (ch.length) dobavi('receipt', ch.length === 1 ? `${ch[0].dostavchik}, ${format(ch[0].suma)}` : broy(ch.length, 'разход', 'разхода'), 'Чака одобрение', 'Razhodi');
  }
  if (k && d.rolyaKasa === 'kasier') {
    const od = [...k.razhodi.values()].filter((x) => x.st === 'odobren');
    if (od.length) dobavi('receipt', od.length === 1 ? `${od[0].dostavchik}, ${format(od[0].suma)}` : broy(od.length, 'разход', 'разхода'), 'Одобрен, за плащане', 'Razhodi');
    if (k.dvizheniya.some((x) => x.myasto === 'kasa' && x.data > posledenPriklyuchen(k) && x.data < dnes)) dobavi('lock', 'Касата не е приключена', 'Приключва се от сайта', null, 'kasa');
  }
  if (m.mozhe.vodi) { const n = m.signali.filter((x) => x.st === 'nov'); if (n.length) dobavi('wrench', n.length === 1 ? n[0].zaglavie : broy(n.length, 'нов сигнал', 'нови сигнала'), n.length === 1 ? 'Нов сигнал' : 'Чакат да ги поемете', n.length === 1 ? 'Signal' : 'Signali', { id: n[0].id }); }
  if (m.mozhe.upravlyava) { const z = m.zaemaniya.filter((x) => x.st === 'chaka'); if (z.length) dobavi('party-popper', 'Заявка за общото помещение', `${z[0].ime}, ${pokazhiData(z[0].data)}`, 'Zaemane'); }
  for (const x of m.ankety.filter(otvorenaZaMen)) dobavi('vote', x.vapros, `Гласува се до ${pokazhiData(x.do.slice(0, 10))}`, 'Anketa', { id: x.id });
  for (const x of m.sabraniya.filter((y) => y.st === 'pokaneno' && y.data >= dnes)) dobavi('gavel', 'Общо събрание', `${pokazhiData(x.data)}, ${x.chas} ч.`, 'Sabranie', { id: x.id });
  for (const o of moi) if (o.deklaratsiya.st === 'zle') dobavi('file-text', `Декларация за ${o.ime}`, o.deklaratsiya.tekst, 'Deklaratsiya', { obekt: o.id });
  if (d.rolyaKasa === 'domoupravitel') {
    const t = periodNa(dnes), dekl = s.deklaratsii.filter((x) => x.st === 'podadena').length;
    if (dekl) dobavi('file-text', broy(dekl, 'декларация', 'декларации'), 'За вписване от сайта', null, 'portal#kniga');
    if (!k.nachisleniya.some((x) => x.period === t)) dobavi('calculator', `Такси за ${mes(t)}`, 'Начисляват се от сайта', null, 'kasa#taksi');
    const pub = posledenOtchet(k), pr = pub ? sledvasht(pub) : null;
    if (pr && pr < t) dobavi('chart-column', `Отчет за ${mes(pr)}`, 'Публикува се от сайта', null, 'kasa#otcheti');
  }
  return r;
}

export function Nachalo() {
  const d = useDanni(), c = useVid(), nav = useNavigation(), [kak, setKak] = useState(false), [vhodove, setVhodove] = useState(false);
  const { p, m, kasa: k, dnes } = d, moi = moiteObekti(p.s, p.koy, dnes), zad = moi.flatMap((o) => p.pari.zadalzheniya[o.id] ?? []), dalg = sbor(zad, (x) => x.ostatak), padezh = zad.map((x) => x.padezh).sort()[0];
  const chaka = chakashto(d), sab = sabitiyaMezhdu(m, dnes, plyusDni(dnes, 14), { padezhDen: p.pari.padezhDen }).slice(0, 4), novi = d.izv?.novi ?? 0;
  const ime = (d.v?.ime ?? '').split(' ')[0];
  return <Ekran gore>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable accessibilityRole="button" disabled={(d.az?.vhodove.length ?? 0) < 2} accessibilityLabel={`${d.v?.vhod}, смяна на входа`} onPress={() => setVhodove(true)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><T v="s" b tsvyat={c.zlatoTekst} numberOfLines={1} style={{ flexShrink: 1 }}>{d.v?.vhod}</T>{d.az?.vhodove.length > 1 && <Ikona ime="arrow-up-down" n={16} tsvyat={c.zlatoTekst} />}</View></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={novi ? `Известия, ${novi} нови` : 'Известия'} onPress={() => nav.navigate('Izvestiya')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ikona ime="bell" n={24} tsvyat={c.tekst} />{novi > 0 && <View style={{ position: 'absolute', top: 9, right: 9, width: 11, height: 11, borderRadius: 6, backgroundColor: c.zlato, borderWidth: 2, borderColor: c.fon }} />}</Pressable>
    </View>
    <T v="h1" style={{ marginTop: -8 }}>Здравейте{ime ? `, ${ime}` : ''}</T>
    {k && <Vhodat k={k} d={d} />}
    {moi.length > 0 && <Karta vid={k ? 'nebe' : 'sin'}>
      <T v="s">{moi.length === 1 ? moi[0].ime : `Вашите ${moi.length} обекта`} {dalg > 0 ? (moi.length === 1 ? 'дължи' : 'дължат') : ''}</T>
      <T v={k ? 'sredno' : 'chislo'}>{dalg > 0 ? format(dalg) : 'Платено'}</T>
      <T>{dalg > 0 ? (padezh < dnes ? `Падежът беше на ${pokazhiData(padezh)}` : `Плаща се до ${pokazhiData(padezh)}`) : 'Няма задължения към входа.'}</T>
      {dalg > 0 && <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}><Kopche t="Как се плаща" malko onPress={() => setKak(true)} /><Kopche t="Подробно" malko vid="vtoro" onPress={() => nav.navigate('Moite')} /></View>}
    </Karta>}
    <Karta style={{ paddingBottom: 4 }}><T v="h2">Чака Вас</T>{chaka.length ? <View>{chaka.map(([ik, t, pod, ekran, x], i) => <Red key={i} ik={ik} t={t} pod={pod} posleden={i === chaka.length - 1} onPress={ekran ? () => nav.navigate(ekran === 'Signali' ? 'Signalite' : ekran, x) : undefined} />)}</View> : <T tih style={{ paddingBottom: 12 }}>Нищо не чака. Всичко е наред.</T>}</Karta>
    <View style={{ flexDirection: 'row', gap: 12 }}><Barzo ik="wrench" t="Подайте сигнал" onPress={() => nav.navigate('NovSignal')} /><Barzo ik="qr-code" t="Сканирайте стикер" onPress={() => nav.navigate('Skaner')} /></View>
    {sab.length > 0 && <Karta style={{ paddingBottom: 4 }}><T v="h2">Предстои</T><View>{sab.map((x, i) => <Red key={i} ik={{ sabranie: 'gavel', pari: 'wallet', pomeshtenie: 'party-popper', praznik: 'calendar-days' }[x.grupa] ?? 'megaphone'} t={x.tekst} pod={`${pokazhiData(x.data)}${x.ot ? `, ${x.ot} ч.` : ''}`} posleden={i === sab.length - 1} />)}</View><Vrazka t="Целият календар" style={{ marginBottom: 12 }} onPress={() => nav.navigate('Kalendarat')} /></Karta>}
    {d.nastroyki.statistika === undefined && !d.ePrimer && imaStatistika() && <Saglasie d={d} />}
    <List otvoren={kak} zatvori={() => setKak(false)} zaglavie="Как се плаща"><Kontakti /></List>
    <List otvoren={vhodove} zatvori={() => setVhodove(false)} zaglavie="Изберете вход"><View>{d.az?.vhodove.map((v, i) => <Red key={v.id} ik="building" t={v.vhod} pod={v.roli.join(', ')} posleden={i === d.az.vhodove.length - 1} dyasno={v.id === d.v?.id ? <Ikona ime="check" tsvyat={c.ok} /> : undefined} onPress={() => { setVhodove(false); if (v.id !== d.v?.id) d.smeniVhod(v.id); }} />)}</View></List>
  </Ekran>;
}
/** Пита се веднъж. Двата отговора са еднакво лесни, а изборът се сменя от „Настройки на телефона“. */
export function Saglasie({ d }) {
  return <Karta><T v="h2">Разрешавате ли статистика?</T><T>С Google Analytics виждаме кои екрани се ползват и на какви телефони. Имена, имейли, суми и сигнали не се пращат. Приложението работи и без нея.</T>
    <View style={{ flexDirection: 'row', gap: 10 }}><Kopche t="Не" malko vid="vtoro" style={{ flex: 1 }} onPress={() => d.nastroy({ statistika: false })} /><Kopche t="Разрешавам" malko vid="vtoro" style={{ flex: 1 }} onPress={() => d.nastroy({ statistika: true })} /></View></Karta>;
}
function Barzo({ ik, t, onPress }) {
  return <Karta vid="nebe" style={{ flex: 1, minHeight: 92, justifyContent: 'space-between' }} etiket={t} onPress={onPress}><BarzoIk ik={ik} /><T b>{t}</T></Karta>;
}
const BarzoIk = ({ ik }) => <Ikona ime={ik} n={26} tsvyat={useVid().naNebe} />;

function Vhodat({ k, d }) {
  const nav = useNavigation(), t = periodNa(d.dnes), m = k.nachisleniya.map((x) => x.period).filter((x) => x && x <= t).sort().at(-1), r = k.nachisleniya.filter((x) => x.period === m), a = sbor(r, (x) => x.suma), b = a - sbor(r, (x) => x.ostatak);
  const pros = k.nachisleniya.filter((x) => x.ostatak > 0 && x.padezh < d.dnes), dalzhat = new Set(pros.map((x) => x.obekt)).size;
  return <>
    <Karta vid="sin"><T v="s">{m ? `Събрани за ${mes(m)}` : 'Още няма начислени такси'}</T>{m && <><T v="chislo">{format(b)}</T><Lineyka x={b / a} tsvyat="#e3b04b" /><T>от {format(a)}{a > b ? `, остават ${format(a - b)}` : ''}</T></>}</Karta>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Karta style={{ flex: 1 }} etiket="Кой дължи" onPress={() => nav.navigate('Dalzhat')}><T v="s">{dalzhat ? `Просрочени, ${broy(dalzhat, 'обект', 'обекта')}` : 'Просрочени'}</T><T v="sredno">{format(sbor(pros, (x) => x.ostatak))}</T></Karta>
      <Karta vid="pyasak" style={{ flex: 1 }}><T v="s">Фонд „{FONDOVE.remont}“</T><T v="sredno">{format(saldo(k, { fond: 'remont' }))}</T></Karta>
    </View></>;
}
