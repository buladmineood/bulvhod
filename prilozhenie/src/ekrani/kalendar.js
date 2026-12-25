// Календарът на входа, общото помещение и поканата за събрание.
import { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ekran, Karta, T, Kopche, Vrazka, Pole, PoleData, Greshka, Chipove, Red, Znak, Prazno, List, Mesets, Otmetka, useDeystvie } from '../chasti';
import { useDanni } from '../danni';
import { sabitiyaMezhdu, VIDOVE, VIZHDA } from '../../../public/portal/src/moduli/kalendar.js';
import { zastapvane } from '../../../public/portal/src/moduli/naemi.js';
import { nuzhno } from '../../../public/portal/src/moduli/sabraniya.js';
import { format } from '../../../public/kasa/src/pari.js';
import { pokazhiData, posledenDen } from '../../../public/kasa/src/dati.js';

const IK = { sabranie: 'gavel', pari: 'wallet', pomeshtenie: 'party-popper', praznik: 'calendar-days' };
const kade = (x) => { const [e, id] = (x.kam ?? '').split('/'); return { sabraniya: ['Sabranie', { id }], ankety: ['Anketa', { id }], zaemane: ['Zaemane'] }[e]; };
export function Kalendar() {
  const d = useDanni(), nav = useNavigation(), { m, p, dnes } = d, [period, setPeriod] = useState(dnes.slice(0, 7)), [den, setDen] = useState(dnes), [nov, setNov] = useState(false);
  const vs = sabitiyaMezhdu(m, `${period}-01`, posledenDen(period), { padezhDen: p.pari.padezhDen }), ima = vs.reduce((a, x) => ({ ...a, [x.data]: [...(a[x.data] ?? []), x.grupa] }), {}), r = den?.startsWith(period) ? vs.filter((x) => x.data === den) : [], zali = m.zali.filter((x) => !x.spryana);
  const podrobno = (x) => (x.sabitie && m.sabitiya.find((y) => y.id === x.sabitie)?.podrobno) || '';
  return <Ekran gore><T v="h1">Календар</T><Karta><Mesets period={period} setPeriod={setPeriod} izbran={den} onDen={setDen} dnes={dnes} ima={ima} /></Karta>
    <T v="h2">{den?.startsWith(period) ? pokazhiData(den) : 'Изберете ден'}</T>
    {r.length ? <Karta style={{ paddingVertical: 4 }}>{r.map((x, i) => { const k = kade(x); return <Red key={i} ik={IK[x.grupa] ?? 'megaphone'} t={x.tekst} pod={[x.ot && `${x.ot}${x.do ? ` до ${x.do}` : ''} ч.`, podrobno(x)].filter(Boolean).join('\n')} posleden={i === r.length - 1} onPress={k ? () => nav.navigate(...k) : undefined} />; })}</Karta> : den?.startsWith(period) && <T tih>Няма нищо за този ден.</T>}
    {zali.length > 0 && m.granitsi.zaemane > 0 && <Karta style={{ paddingVertical: 4 }}><Red ik="party-popper" t="Общо помещение" pod={zali.map((x) => x.ime).join(', ')} posleden onPress={() => nav.navigate('Zaemane', { data: den >= dnes ? den : null })} /></Karta>}
    {m.mozhe.vodi && <Kopche t="Добавете събитие" ik="plus" vid="vtoro" onPress={() => setNov(true)} />}
    {nov && <NovoSabitie den={den >= dnes ? den : dnes} zatvori={() => setNov(false)} />}</Ekran>;
}
const CHASOVE = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
/** Час на половин час; отваря се като списък. */
export function PoleChas({ etiket, x, onSmyana, ot = '00:00', do: do_ = '23:30', bez }) {
  const [o, setO] = useState(false);
  return <View style={{ flex: 1, gap: 6 }}><T v="s" b>{etiket}</T><Kopche vid="vtoro" ik="clock" t={x ? `${x} ч.` : 'Изберете'} onPress={() => setO(true)} /><List otvoren={o} zatvori={() => setO(false)} zaglavie={etiket}><Chipove etiket={etiket} izbran={x} onIzbor={(y) => { onSmyana(y); setO(false); }} izbor={[...(bez ? [['', bez]] : []), ...CHASOVE.filter((c) => c >= ot && c <= do_).map((c) => [c, c])]} /></List></View>;
}
function NovoSabitie({ den, zatvori }) {
  const d = useDanni(), a = useDeystvie(), [f, setF] = useState({ vid: 'spirane', zaglavie: '', data: den, ot: '', do: '', podrobno: '', vizhda: 'vsichki', vednaga: true, denPredi: true }), sl = (k) => (x) => setF((y) => ({ ...y, [k]: x }));
  return <List otvoren zatvori={zatvori} zaglavie="Ново събитие"><Chipove etiket="Вид" izbran={f.vid} onIzbor={sl('vid')} izbor={Object.entries(VIDOVE)} /><Pole etiket="Какво" value={f.zaglavie} onChangeText={sl('zaglavie')} maxLength={100} /><PoleData etiket="Кога" x={f.data} onSmyana={sl('data')} ot={d.dnes} dnes={d.dnes} /><View style={{ flexDirection: 'row', gap: 12 }}><PoleChas etiket="От" x={f.ot} onSmyana={sl('ot')} bez="Цял ден" /><PoleChas etiket="До" x={f.do} onSmyana={sl('do')} bez="Без край" /></View><Pole etiket="Подробности (по желание)" visoko value={f.podrobno} onChangeText={sl('podrobno')} maxLength={500} /><Chipove etiket="Кой го вижда" izbran={f.vizhda} onIzbor={sl('vizhda')} izbor={Object.entries(VIZHDA)} />
    <Otmetka t="Известие веднага" vkl={f.vednaga} onSmyana={sl('vednaga')} /><Otmetka t="Напомняне един ден преди това" vkl={f.denPredi} onSmyana={sl('denPredi')} /><Greshka t={a.greshka} />
    <Kopche t="Запишете" zaeto={a.zaeto} onPress={() => a.pravi(async () => { const { denPredi, ...x } = f; await d.zapishiM({ tip: 'sabitie_novo', ...x, den: denPredi, chasa: false }); zatvori(); d.kazhi('Събитието е в календара.'); })} /></List>;
}

const STZ = { chaka: ['chaka', 'Чака потвърждение'], da: ['ok', 'Потвърдено'], ne: ['zle', 'Отказано'], otkazano: ['zle', 'Отменено'] };
export function Zaemane() {
  const d = useDanni(), { m, dnes } = d, a = useDeystvie(), zali = m.zali.filter((x) => !x.spryana), { data: parva } = useRoute().params ?? {}, [zala, setZala] = useState(zali[0]?.id), [data, setData] = useState(parva ?? null), [ot, setOt] = useState(''), [do_, setDo] = useState(''), [tsel, setTsel] = useState(''), [otkaz, setOtkaz] = useState(null), [prichina, setPrichina] = useState('');
  const z = zali.find((x) => x.id === zala), min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), tsena = z && ot && do_ > ot ? Math.round(z.tsenaVhod * (min(do_) - min(ot)) / 60) : 0, zaeto = data && ot && do_ && zastapvane(m, zala, data, ot, do_), zaeti = m.zaemaniya.filter((x) => x.zala === zala && x.data === data && ['da', 'chaka'].includes(x.st));
  const moi = m.zaemaniya.filter((x) => x.moe && x.data >= dnes), chakat = m.mozhe.upravlyava ? m.zaemaniya.filter((x) => x.st === 'chaka') : [], zap = (k, t) => a.pravi(async () => { await d.zapishiM(k); d.kazhi(t); setOtkaz(null); });
  if (!z) return <Ekran><Prazno ik="party-popper" t="Няма общо помещение за заемане" /></Ekran>;
  return <Ekran><T v="h1">{chakat.length ? 'Заявки за помещението' : 'Заемете помещението'}</T>
    {chakat.map((x) => <Karta key={x.id} vid="pyasak"><T b>{x.ime}{x.obekt ? `, ${x.obekt}` : ''}</T><T>{pokazhiData(x.data)}, {x.ot} до {x.do} ч.{'\n'}{x.tsel}{x.tsena ? `\n${format(x.tsena)}` : ''}</T><View style={{ flexDirection: 'row', gap: 10 }}><Kopche t="Потвърдете" malko style={{ flex: 1 }} zaeto={a.zaeto} onPress={() => zap({ tip: 'zaemane_reshi', id: x.id, da: true }, 'Помещението е потвърдено.')} /><Kopche t="Откажете" malko vid="vtoro" style={{ flex: 1 }} onPress={() => { setPrichina(''); setOtkaz(x.id); }} /></View></Karta>)}
    {moi.length > 0 && <Karta style={{ paddingBottom: 4 }}><T v="h2">Вашите часове</T><View>{moi.map((x, i) => <Red key={x.id} t={`${pokazhiData(x.data)}, ${x.ot} до ${x.do} ч.`} pod={[x.tsel, x.tsena ? format(x.tsena) : ''].filter(Boolean).join(', ')} znak={STZ[x.st]} posleden={i === moi.length - 1} dyasno={['da', 'chaka'].includes(x.st) ? <Vrazka t="Отменете" onPress={() => zap({ tip: 'zaemane_otkazhi', id: x.id }, 'Часът е отменен.')} /> : undefined} />)}</View></Karta>}
    <Karta><T v="h2">{z.ime}</T>{zali.length > 1 && <Chipove etiket="Помещение" izbran={zala} onIzbor={setZala} izbor={zali.map((x) => [x.id, x.ime])} />}<T tih>Отворено от {z.otvoreno} до {z.zatvoreno} ч.{z.tsenaVhod ? ` ${format(z.tsenaVhod)} на час.` : ' Без заплащане.'}</T>
      <PoleData etiket="Ден" x={data} onSmyana={setData} ot={dnes} dnes={dnes} />{zaeti.length > 0 && <T v="s">Заето: {zaeti.map((x) => `${x.ot} до ${x.do}`).join(', ')} ч.</T>}
      <View style={{ flexDirection: 'row', gap: 12 }}><PoleChas etiket="От" x={ot} onSmyana={setOt} ot={z.otvoreno} do={z.zatvoreno} /><PoleChas etiket="До" x={do_} onSmyana={setDo} ot={ot || z.otvoreno} do={z.zatvoreno} /></View>
      <Pole etiket="За какво Ви трябва" value={tsel} onChangeText={setTsel} maxLength={100} />{zaeto && <Greshka t="Този час вече е зает. Изберете друг." />}{!otkaz && <Greshka t={a.greshka} />}
      <Kopche t={tsena ? `Заявете за ${format(tsena)}` : 'Заявете'} spryano={Boolean(zaeto)} zaeto={a.zaeto} onPress={() => zap({ tip: 'zaemane_novo', zala, data, ot, do: do_, tsel }, z.avtomatichno || m.mozhe.upravlyava ? 'Помещението е Ваше.' : 'Заявката е изпратена на домоуправителя.')} />{Boolean(z.pravila) && <T v="s">{z.pravila}</T>}</Karta>
    <List otvoren={Boolean(otkaz)} zatvori={() => setOtkaz(null)} zaglavie="Защо се отказва"><Pole etiket="Човекът ще го получи" visoko value={prichina} onChangeText={setPrichina} maxLength={300} /><Greshka t={a.greshka} /><Kopche t="Откажете заявката" vid="opasno" zaeto={a.zaeto} onPress={() => zap({ tip: 'zaemane_reshi', id: otkaz, da: false, prichina }, 'Заявката е отказана.')} /></List></Ekran>;
}

export function Sabranie() {
  const { m } = useDanni(), { id } = useRoute().params, x = m.sabraniya.find((y) => y.id === Number(id));
  if (!x) return <Ekran><Prazno ik="gavel" t="Това събрание не се вижда от Вашия профил" /></Ekran>;
  const st = x.st === 'otmeneno' || x.otmeneno ? ['zle', 'Отменено'] : x.st === 'provedeno' ? ['ok', 'Проведено'] : x.st === 'chernova' ? ['chaka', 'Чернова'] : ['ok', 'Насрочено'];
  return <Ekran><T v="h1">Общо събрание</T><Znak st={st} /><Karta vid="sin"><T v="sredno">{pokazhiData(x.data)}</T><T>{x.chas} ч., {x.myasto}</T></Karta>
    <Karta style={{ paddingBottom: 4 }}><T v="h2">Дневен ред</T><View>{x.tochki.map((t, i) => <Red key={i} t={`${i + 1}. ${t.zaglavie}`} pod={[t.reshenie, `Нужно за решение: ${nuzhno(t.vid).replace(/^./, (z) => z.toLowerCase())}`].filter(Boolean).join('\n')} posleden={i === x.tochki.length - 1} />)}</View></Karta>
    <T tih>Ако не може да дойдете, упълномощете писмено друг човек. Протоколът се сваля от сайта, след като бъде готов.</T></Ekran>;
}
