// Анкетите: един глас на обект или на човек. Гласът не се променя, затова преди изпращане се пита още веднъж.
import { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ekran, Karta, T, Kopche, Greshka, Chipove, Red, Znak, Prazno, Lineyka, useDeystvie } from '../chasti';
import { useDanni } from '../danni';
import { pokazhiData } from '../../../public/kasa/src/dati.js';
import { sbor } from '../../../public/kasa/src/pari.js';

export const otvorenaZaMen = (x) => !x.kray && x.za.length > 0;
const krayat = (x) => `${pokazhiData(x.do.slice(0, 10))}, ${x.do.slice(11)}\u00a0ч.`;
export function Ankety() {
  const { m } = useDanni(), nav = useNavigation(), r = [...m.ankety].sort((a, b) => a.kray - b.kray || b.id - a.id);
  return <Ekran><T v="h1">Анкети</T><T tih>Анкетата показва какво искат хората. Решението е на общото събрание.</T>{r.length ? <Karta style={{ paddingVertical: 4 }}>{r.map((x, i) => <Red key={x.id} ik="vote" t={x.vapros} pod={x.kray ? `Приключила на ${krayat(x)}` : `До ${krayat(x)}`} znak={x.kray ? ['ok', 'Приключила'] : x.za.length ? ['chaka', 'Чака Вашия глас'] : x.moi.length ? ['ok', 'Гласувахте'] : undefined} posleden={i === r.length - 1} onPress={() => nav.navigate('Anketa', { id: x.id })} />)}</Karta> : <Prazno ik="vote" t="Още няма анкети" />}</Ekran>;
}
export function Anketa() {
  const d = useDanni(), { id } = useRoute().params, x = d.m.ankety.find((y) => y.id === Number(id)), a = useDeystvie(), [izb, setIzb] = useState(null), [zaKogo, setZa] = useState(null), [sig, setSig] = useState(false);
  if (!x) return <Ekran><Prazno ik="vote" t="Няма такава анкета" /></Ekran>;
  const ime = (o) => d.p.s.obekti.find((y) => y.id === o)?.ime ?? 'Вас', za = x.za.includes(zaKogo) ? zaKogo : x.za[0], obshto = x.broy ? sbor(x.broy) : 0, nay = x.broy ? Math.max(1, ...x.broy) : 1;
  const glasuvay = () => a.pravi(async () => { await d.zapishiM({ tip: 'anketa_glas', id: x.id, za, otgovor: izb }); setSig(false); setIzb(null); d.kazhi(x.pravo === 'obekt' ? `Гласът за ${ime(za)} е записан.` : 'Гласът Ви е записан.'); });
  return <Ekran dolu={x.za.length > 0 ? <><Greshka t={a.greshka} />{sig ? <><T>Гласувате „{x.otgovori[izb]}“{x.pravo === 'obekt' ? ` за ${ime(za)}` : ''}. Гласът не се променя после.</T><View style={{ flexDirection: 'row', gap: 10 }}><Kopche t="Потвърдете" style={{ flex: 1 }} zaeto={a.zaeto} onPress={glasuvay} /><Kopche t="Назад" vid="vtoro" onPress={() => setSig(false)} /></View></> : <Kopche t={x.pravo === 'obekt' && za ? `Гласувайте за ${ime(za)}` : 'Гласувайте'} spryano={izb === null} onPress={() => setSig(true)} />}</> : null}>
    <T v="h1">{x.vapros}</T>{Boolean(x.podrobno) && <T>{x.podrobno}</T>}<T tih>{x.kray ? 'Приключила на' : 'Гласува се до'} {krayat(x)} {x.tayna ? 'Тайна: никой не вижда кой как е гласувал.' : ''}</T>
    {x.za.length > 1 && <View style={{ gap: 8 }}><T v="h3">За кой обект</T><Chipove etiket="Обект" izbran={za} onIzbor={(y) => { setZa(y); setSig(false); }} izbor={x.za.map((o) => [o, ime(o)])} /></View>}
    {x.za.length > 0 ? <View accessibilityRole="radiogroup" style={{ gap: 10 }}>{x.otgovori.map((o, i) => <Karta key={i} vid={i === izb ? 'nebe' : undefined} etiket={o} onPress={() => { setIzb(i); setSig(false); }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T b={i === izb} style={{ flex: 1 }}>{o}</T>{i === izb && <Znak st={['ok', 'Избран']} />}</View></Karta>)}</View>
      : x.broy ? <Karta>{x.otgovori.map((o, i) => <View key={i} style={{ gap: 6 }}><View style={{ flexDirection: 'row', gap: 10 }}><T style={{ flex: 1 }} b={x.broy[i] === nay}>{o}{x.moi.some((g) => g.otgovor === i) ? ' (Вашият глас)' : ''}</T><T b>{x.broy[i]}</T></View><Lineyka x={x.broy[i] / nay} /></View>)}<T v="s">Гласували {obshto} от {x.mozhe}.</T></Karta> : <Karta vid="nebe"><T b>{x.moi.length ? 'Гласът Ви е записан' : 'Гласуват собствениците'}</T><T>Гласували {x.glasuvali} от {x.mozhe}. Резултатът се вижда след края.</T></Karta>}
  </Ekran>;
}
