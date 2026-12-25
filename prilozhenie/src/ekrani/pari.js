// Парите: своите задължения и квитанции за всеки; касата за управлението.
import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ekran, Karta, T, Kopche, Pole, Greshka, Chipove, Red, Znak, Prazno, List, Lineyka, Otmetka, useDeystvie, broy } from '../chasti';
import { useDanni } from '../danni';
import { prati, cheti } from '../vrazka';
import { usePdf } from '../pdf';
import { format, procheti, sbor } from '../../../public/kasa/src/pari.js';
import { periodNa, pokazhiData, pokazhiPeriod } from '../../../public/kasa/src/dati.js';
import { dalzhi, saldo, avans, predlozhi } from '../../../public/kasa/src/dnevnik.js';
import { FONDOVE, MESTA, SMETKA_NA, VID_RAZHOD } from '../../../public/kasa/src/zues.js';
import { otchetList, kvitantsiyaList } from '../../../public/kasa/src/listove.js';
import { moiteObekti } from '../../../public/portal/src/portal.js';
import { posledenIzbor } from '../../../public/portal/src/organi.js';

const FOND = { poddrazhka: 'Поддържане', remont: 'Ремонт' };
const golyama = (t) => t.replace(/^./, (z) => z.toUpperCase());
const vid = (v) => golyama(VID_RAZHOD[v].replace(/^Разходи за /, ''));

export function Kontakti() {
  const { p } = useDanni(), k = posledenIzbor(p.s, 'kasier')?.chlenove[0], u = posledenIzbor(p.s, 'upravlenie')?.chlenove ?? [];
  const chovek = (c, dl) => <Red key={c.ime + dl} ik="user" t={c.ime} pod={`${dl}, ${c.telefon}`} posleden dyasno={<Kopche t="Обадете се" ik="phone" malko vid="vtoro" onPress={() => Linking.openURL(`tel:${c.telefon.replace(/\s/g, '')}`)} />} />;
  return <><T>В брой при касиера срещу квитанция или по сметките на входа. Номерата на сметките дават касиерът и домоуправителят. За основание напишете обекта и месеца.</T><View>{k && chovek(k, 'Касиер')}{u.filter((c) => c.predsedatel || u.length === 1).map((c) => chovek(c, 'Домоуправител'))}</View></>;
}
function Zadalzheniya({ spisak, dnes }) {
  return <View>{spisak.map((z, i) => <Red key={i} t={`${z.period ? golyama(pokazhiPeriod(z.period)) : 'Старо задължение'}`} pod={`${FOND[z.fond]}, ${z.padezh < dnes ? 'падежът беше' : 'до'} ${pokazhiData(z.padezh)}`} dyasno={format(z.ostatak)} posleden={i === spisak.length - 1} />)}</View>;
}

/** Табът „Пари“: управлението вижда касата, останалите своето. */
export function Pari() { const d = useDanni(); return d.kasa ? <Kasa /> : <MoiteTyalo gore />; }
export function Moite() { return <MoiteTyalo />; }
function MoiteTyalo({ gore }) {
  const d = useDanni(), nav = useNavigation(), [kak, setKak] = useState(false), { p, dnes } = d, moi = moiteObekti(p.s, p.koy, dnes), vs = sbor(moi, (o) => p.dalgove[o.id] ?? 0), kv = (p.pari.kvitantsii ?? []);
  return <Ekran gore={gore}>
    <T v="h1">{!moi.length ? 'Парите на входа' : vs ? `Дължите ${format(vs)}` : 'Всичко е платено'}</T>
    {vs > 0 && <Kopche t="Как се плаща" ik="wallet" onPress={() => setKak(true)} />}
    {moi.map((o) => { const z = p.pari.zadalzheniya[o.id] ?? []; return <Karta key={o.id}><View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><T v="h2">{o.ime}</T>{z.length > 0 && <T v="h2">{format(p.dalgove[o.id])}</T>}</View>{z.length ? <Zadalzheniya spisak={z} dnes={dnes} /> : <Znak st={['ok', 'Няма задължения']} />}</Karta>; })}
    {kv.length > 0 && <Karta style={{ paddingBottom: 4 }}><T v="h2">Вашите плащания</T><View>{kv.slice(0, 12).map((x, i) => <Red key={x.nomer} ik="receipt" t={`Квитанция № ${x.nomer}`} pod={`${pokazhiData(x.data)}, ${p.s.obekti.find((o) => o.id === x.obekt)?.ime}`} dyasno={format(x.suma)} znak={x.storno ? ['zle', 'Сторнирана'] : undefined} posleden={i === Math.min(kv.length, 12) - 1} onPress={() => nav.navigate('MoyaKvitantsiya', { nomer: x.nomer })} />)}</View></Karta>}
    <Karta style={{ paddingVertical: 4 }}><Red ik="chart-column" t="Разходи на входа" pod="Къде отиват парите" onPress={() => nav.navigate('RazhodiVhod')} /><Red ik="file-text" t="Месечни отчети" pod={p.pari.otcheti.length ? `Последният е за ${pokazhiPeriod(p.pari.otcheti[0].period)}` : 'Още няма публикуван'} posleden onPress={() => nav.navigate('Otcheti')} /></Karta>
    <View style={{ flexDirection: 'row', gap: 12 }}>{Object.keys(FONDOVE).map((f) => <Karta key={f} vid={f === 'remont' ? 'pyasak' : 'nebe'} style={{ flex: 1 }}><T v="s">Фонд „{FONDOVE[f]}“</T><T v="sredno">{format(p.pari.fondove[f])}</T></Karta>)}</View>
    <List otvoren={kak} zatvori={() => setKak(false)} zaglavie="Как се плаща"><Kontakti /></List>
  </Ekran>;
}
const Redove = ({ redove }) => <View>{redove.map((r, i) => <Red key={i} t={r.period ? golyama(pokazhiPeriod(r.period)) : r.nachislenie === null ? 'Предплатено' : 'Старо задължение'} pod={FOND[r.fond]} dyasno={format(r.suma)} posleden={i === redove.length - 1} />)}</View>;
export function MoyaKvitantsiya() {
  const { p } = useDanni(), { nomer } = useRoute().params, k = (p.pari.kvitantsii ?? []).find((x) => x.nomer === nomer);
  if (!k) return <Ekran><Prazno ik="receipt" t="Квитанцията не се вижда от Вашия профил" /></Ekran>;
  return <Ekran><T v="h1">Квитанция № {k.nomer}</T>{k.storno && <Znak st={['zle', 'Сторнирана']} />}<Karta vid="sin"><T v="s">{p.s.obekti.find((o) => o.id === k.obekt)?.ime}, {pokazhiData(k.data)}</T><T v="chislo">{format(k.suma)}</T><T>{MESTA[k.myasto]}</T></Karta><Karta><T v="h2">За какво</T><Redove redove={k.redove} /></Karta><T v="s">Квитанцията в PDF касиерът праща по имейл.</T></Ekran>;
}
export function RazhodiVhod() {
  const { p } = useDanni(), mes = [...new Set(p.pari.razhodi.map((r) => periodNa(r.data)))], [m, setM] = useState(mes[0]), r = p.pari.razhodi.filter((x) => periodNa(x.data) === m), pl = r.filter((x) => x.st === 'platen');
  if (!m) return <Ekran><Prazno ik="chart-column" t="Още няма одобрени разходи" pod="Излизат тук, щом домоуправителят ги одобри." /></Ekran>;
  const obshto = sbor(pl, (x) => x.suma), po = Object.entries(pl.reduce((a, x) => ({ ...a, [x.vid]: (a[x.vid] ?? 0) + x.suma }), {})).sort((a, b) => b[1] - a[1]);
  return <Ekran><T v="h1">{format(obshto)} за {pokazhiPeriod(m)}</T><Chipove etiket="Месец" izbran={m} onIzbor={setM} izbor={mes.slice(0, 6).map((x) => [x, golyama(pokazhiPeriod(x).split(' ')[0])])} />
    {po.length > 0 && <Karta><T v="h2">По вид</T>{po.map(([v, n]) => <View key={v} style={{ gap: 6 }}><View style={{ flexDirection: 'row', gap: 12 }}><T style={{ flex: 1 }}>{vid(v)}</T><T b>{format(n)}</T></View><Lineyka x={n / po[0][1]} /></View>)}</Karta>}
    <Karta style={{ paddingBottom: 4 }}><T v="h2">По документи</T><View>{r.map((x, i) => <Red key={x.id} t={x.dostavchik} pod={`${x.dokument}, ${pokazhiData(x.data)}`} dyasno={format(x.suma)} znak={x.st === 'platen' ? undefined : ['chaka', 'Чака плащане']} posleden={i === r.length - 1} />)}</View></Karta></Ekran>;
}
export function Otcheti() {
  const d = useDanni(), { p } = d, a = useDeystvie(), pdf = usePdf(), [koy, setKoy] = useState(null);
  const otvori = (period) => { setKoy(period); a.pravi(async () => { const o = await cheti(`v/${d.v.id}/otchet?period=${period}`); await pdf.spodeli(String(otchetList(o.es, o.otchet, d.ePrimer)), `Отчет ${period}`); }); };
  return <Ekran><T v="h1">Месечни отчети</T><T tih>Публикуваният отчет е заключен: месецът вече не се променя.</T><Greshka t={a.greshka} />
    {p.pari.otcheti.length ? <Karta style={{ paddingVertical: 4 }}>{p.pari.otcheti.map((x, i) => <Red key={x.period} ik="file-text" t={golyama(pokazhiPeriod(x.period))} pod={a.zaeto && koy === x.period ? 'Отваря се' : `Публикуван на ${pokazhiData(x.data)}`} posleden={i === p.pari.otcheti.length - 1} onPress={a.zaeto ? undefined : () => otvori(x.period)} />)}</Karta> : <Prazno ik="file-text" t="Още няма публикуван отчет" pod="Излиза след края на месеца." />}{pdf.skrit}</Ekran>;
}

// ---- касата
const dalgat = (k, dnes) => k.obekti.map((o) => { const z = dalzhi(k, o.id); return { o, vs: sbor(z, (x) => x.ostatak), pros: sbor(z.filter((x) => x.padezh < dnes), (x) => x.ostatak) }; });
function Kasa() {
  const d = useDanni(), nav = useNavigation(), { kasa: k, dnes } = d, r = useMemo(() => dalgat(k, dnes), [k, dnes]), vs = sbor(r, (x) => x.vs), chaka = [...k.razhodi.values()].filter((x) => x.st === (d.rolyaKasa === 'kasier' ? 'odobren' : 'chaka')).length;
  const posledni = [...k.plashtaniya].reverse().slice(0, 5);
  return <Ekran gore><T v="h1">Каса</T>
    {d.rolyaKasa === 'kasier' && <Kopche t="Приемете плащане" ik="plus" onPress={() => nav.navigate('Dalzhat', { plashtane: true })} />}
    <Karta vid="sin"><T v="s">В касата и по сметките</T><T v="chislo">{format(saldo(k))}</T>{Object.keys(MESTA).map((m) => <View key={m} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><T>{MESTA[m]}</T><T b>{format(saldo(k, { myasto: m }))}</T></View>)}</Karta>
    <Karta style={{ paddingVertical: 4 }}><Red ik="wallet" t="Кой дължи" pod={vs ? `Общо ${format(vs)}` : 'Всички са платили'} onPress={() => nav.navigate('Dalzhat')} /><Red ik="receipt" t="Разходи" pod={chaka ? `${broy(chaka, 'чака', 'чакат')} ${d.rolyaKasa === 'kasier' ? 'плащане' : 'одобрение'}` : 'Няма чакащи'} onPress={() => nav.navigate('Razhodi')} /><Red ik="file-text" t="Месечни отчети" posleden onPress={() => nav.navigate('Otcheti')} /></Karta>
    <Karta style={{ paddingBottom: 4 }}><T v="h2">Последни плащания</T><View>{posledni.map((x, i) => <Red key={x.nomer} t={k.obekti.find((o) => o.id === x.obekt)?.ime} pod={`№ ${x.nomer}, ${pokazhiData(x.data)}`} dyasno={format(x.suma)} znak={x.storno ? ['zle', 'Сторнирана'] : undefined} posleden={i === posledni.length - 1} onPress={() => nav.navigate('Kvitantsiya', { nomer: x.nomer })} />)}{!posledni.length && <T tih style={{ paddingBottom: 12 }}>Още няма плащания.</T>}</View></Karta>
    <T v="s">Настройките, банковите извлечения, протоколите и приключването на касата се правят от сайта.</T></Ekran>;
}
export function Dalzhat() {
  const d = useDanni(), nav = useNavigation(), { plashtane } = useRoute().params ?? {}, a = useDeystvie(), [f, setF] = useState(plashtane ? 'vsichki' : 'pros'), [t, setT] = useState(''), [sig, setSig] = useState(false), { kasa: k, dnes } = d;
  const vs = useMemo(() => dalgat(k, dnes), [k, dnes]), r = vs.filter((x) => (f === 'pros' ? x.pros > 0 : f === 'dalzhat' ? x.vs > 0 : true) && x.o.ime.toLowerCase().includes(t.trim().toLowerCase())), pros = vs.filter((x) => x.pros > 0), mozhe = ['domoupravitel', 'kasier'].includes(d.rolyaKasa);
  const napomni = () => a.pravi(async () => {
    let n = 0, x, parvi; do { x = await prati(`v/${d.v.id}/napomni`, { prosrocheni: true }); parvi ??= x; n += x.prateni; } while (x.ostavat && x.prateni);
    setSig(false); d.kazhi(x.demo ? `В примера писма не се пращат. Тук биха тръгнали ${n}.` : n ? `Изпратени са ${broy(n, 'писмо', 'писма')}.` : parvi.veche ? 'Днес вече са получили писмо.' : 'Няма на кого да се прати: хората нямат имейл.');
  });
  return <Ekran dolu={!plashtane && mozhe && pros.length > 0 ? <Kopche t="Напомнете на закъснелите" ik="mail" onPress={() => setSig(true)} /> : null}><T v="h1">{plashtane ? 'Кой плаща' : pros.length ? `${broy(pros.length, 'обект закъснява', 'обекта закъсняват')}` : 'Никой не закъснява'}</T>{!plashtane && pros.length > 0 && <T tih>Общо {format(sbor(pros, (x) => x.pros))} с минал падеж.</T>}
    {plashtane || k.obekti.length > 15 ? <Pole etiket="Търсете обект" value={t} onChangeText={setT} /> : null}
    {!plashtane && <Chipove etiket="Кои обекти" izbran={f} onIzbor={setF} izbor={[['pros', 'Просрочени'], ['dalzhat', 'Дължат'], ['vsichki', 'Всички']]} />}
    {r.length ? <Karta style={{ paddingVertical: 4 }}>{r.map((x, i) => <Red key={x.o.id} t={x.o.ime} pod={x.pros ? `Просрочени ${format(x.pros)}` : x.vs ? 'В срок' : 'Няма задължения'} dyasno={x.vs ? format(x.vs) : undefined} posleden={i === r.length - 1} onPress={() => nav.navigate(plashtane ? 'Priemi' : 'Obekt', { id: x.o.id })} />)}</Karta> : <Prazno ik="check" t="Няма такива обекти" />}
    <List otvoren={sig} zatvori={() => setSig(false)} zaglavie="Напомняне по имейл"><T>Всеки с достъп до {broy(pros.length, 'обекта', 'обекта')} с просрочени такси ще получи писмо колко дължи. Най-много едно на ден.</T><Greshka t={a.greshka} /><Kopche t="Изпратете напомнянето" zaeto={a.zaeto} onPress={napomni} /></List></Ekran>;
}
export function Obekt() {
  const d = useDanni(), nav = useNavigation(), { id } = useRoute().params, a = useDeystvie(), { kasa: k, dnes } = d, o = k.obekti.find((x) => x.id === id), z = dalzhi(k, id), vs = sbor(z, (x) => x.ostatak), pl = [...k.plashtaniya].reverse().filter((x) => x.obekt === id).slice(0, 8), av = avans(k, id, 'poddrazhka') + avans(k, id, 'remont'), mozhe = ['domoupravitel', 'kasier'].includes(d.rolyaKasa);
  const napomni = () => a.pravi(async () => { const x = await prati(`v/${d.v.id}/napomni`, { obekt: id }); d.kazhi(x.demo ? 'В примера писма не се пращат.' : x.prateni ? 'Напомнянето е изпратено.' : x.veche ? 'Днес вече е пратено писмо за този обект.' : 'Никой с достъп до обекта няма имейл.'); });
  return <Ekran dolu={(d.rolyaKasa === 'kasier' || (mozhe && vs > 0)) ? <>{d.rolyaKasa === 'kasier' && <Kopche t="Приемете плащане" onPress={() => nav.navigate('Priemi', { id })} />}{vs > 0 && <Kopche t="Напомнете по имейл" ik="mail" vid={d.rolyaKasa === 'kasier' ? 'vtoro' : 'glavno'} zaeto={a.zaeto} onPress={napomni} />}</> : null}>
    <T v="h1">{o?.ime}</T><Karta vid={vs ? 'sin' : 'nebe'}><T v="s">{vs ? 'Дължи' : 'Задължения'}</T><T v="chislo">{vs ? format(vs) : 'Няма'}</T>{av > 0 && <T>Предплатени {format(av)}</T>}</Karta><Greshka t={a.greshka} />
    {z.length > 0 && <Karta style={{ paddingBottom: 4 }}><T v="h2">Задължения</T><Zadalzheniya spisak={z} dnes={dnes} /></Karta>}
    {pl.length > 0 && <Karta style={{ paddingBottom: 4 }}><T v="h2">Плащания</T><View>{pl.map((x, i) => <Red key={x.nomer} ik="receipt" t={`Квитанция № ${x.nomer}`} pod={pokazhiData(x.data)} dyasno={format(x.suma)} znak={x.storno ? ['zle', 'Сторнирана'] : undefined} posleden={i === pl.length - 1} onPress={() => nav.navigate('Kvitantsiya', { nomer: x.nomer })} />)}</View></Karta>}</Ekran>;
}
/** Плащане на място: сумата е попълнена, а отдолу се вижда за какво отива. */
export function Priemi() {
  const d = useDanni(), nav = useNavigation(), { id } = useRoute().params, a = useDeystvie(), { kasa: k } = d, o = k.obekti.find((x) => x.id === id), dalg = sbor(dalzhi(k, id), (x) => x.ostatak);
  const [t, setT] = useState(dalg ? format(dalg).replace(/[^\d,]/g, '') : ''), [myasto, setMyasto] = useState('kasa'), [platets, setPlatets] = useState(''), [pismo, setPismo] = useState(true);
  let suma = null; try { suma = procheti(t); } catch { /* още се пише */ }
  const redove = suma > 0 ? predlozhi(k, id, suma) : [];
  const priemi = () => a.pravi(async () => { if (!(suma > 0)) throw new Error('Въведете сума като 24,00.'); const r = await d.zapishiK({ tip: 'plashtane', obekt: id, myasto, suma, platets }); d.kazhi(`Плащането е записано. Квитанция № ${r.zapis.nomer}.`); nav.replace('Kvitantsiya', { nomer: r.zapis.nomer, prati: pismo }); });
  return <Ekran bezObnovyavane dolu={<><Greshka t={a.greshka} /><Kopche t={suma > 0 ? `Приемете ${format(suma)}` : 'Приемете плащането'} zaeto={a.zaeto} spryano={!(suma > 0)} onPress={priemi} /></>}>
    <T v="h1">Плащане от {o?.ime}</T><T tih>{dalg ? `Дължи ${format(dalg)}` : 'Няма задължения, сумата остава предплатена.'}</T>
    <Pole etiket="Сума в евро" value={t} onChangeText={setT} keyboardType="decimal-pad" style={{ maxWidth: 260 }} /><View style={{ gap: 8 }}><T v="h3">Къде влизат парите</T><Chipove etiket="Къде влизат парите" izbran={myasto} onIzbor={setMyasto} izbor={Object.entries(MESTA)} /></View><Pole etiket="Кой плаща (по желание)" value={platets} onChangeText={setPlatets} maxLength={80} />
    {redove.length > 0 && <Karta style={{ paddingBottom: 4 }}><T v="h2">За какво отиват</T><Redove redove={redove} /></Karta>}
    <Otmetka t="Изпратете квитанцията по имейл" pod="На хората с достъп до обекта" vkl={pismo} onSmyana={setPismo} /></Ekran>;
}
export function Kvitantsiya() {
  const d = useDanni(), { nomer, prati: sled } = useRoute().params, a = useDeystvie(), pdf = usePdf(), { kasa: k } = d, x = k.plashtaniya.find((y) => y.nomer === nomer), mozhe = ['domoupravitel', 'kasier'].includes(d.rolyaKasa), [prateno, setPrateno] = useState(false);
  const html = () => String(kvitantsiyaList(k.es, k.obekti.find((o) => o.id === x.obekt), x, k.nachisleniya, d.ePrimer));
  const izprati = () => a.pravi(async () => { const r = await prati(`v/${d.v.id}/kvitantsiya`, { nomer, pdf: d.ePrimer ? '' : await pdf.napravi(html(), `Квитанция № ${nomer}`) }); setPrateno(true); d.kazhi(r.demo ? 'В примера писма не се пращат.' : `Квитанцията е изпратена до ${r.prateni === 1 ? 'един човек' : `${r.prateni} души`}.`); });
  const purvo = useState(() => ({ da: Boolean(sled) }))[0];
  pdf.kogatoGotov(() => { if (purvo.da) { purvo.da = false; izprati(); } });
  if (!x) return <Ekran><Prazno ik="receipt" t="Няма такава квитанция" /></Ekran>;
  return <Ekran dolu={<View style={{ flexDirection: 'row', gap: 10 }}>{mozhe && <Kopche t={prateno ? 'Изпратена' : 'По имейл'} ik={prateno ? 'check' : 'mail'} malko style={{ flex: 1 }} spryano={prateno} zaeto={a.zaeto} onPress={izprati} />}<Kopche t="PDF" ik="download" vid="vtoro" malko style={{ flex: 1 }} spryano={a.zaeto} onPress={() => a.pravi(() => pdf.spodeli(html(), `Квитанция № ${nomer}`))} /></View>}>
    <T v="h1">Квитанция № {nomer}</T>{x.storno && <Znak st={['zle', `Сторнирана с № ${x.storno.nomer}`]} />}
    <Karta vid="sin"><T v="s">{k.obekti.find((o) => o.id === x.obekt)?.ime}{x.platets ? `, ${x.platets}` : ''}</T><T v="chislo">{format(x.suma)}</T><T>{pokazhiData(x.data)}, {MESTA[x.myasto]}</T></Karta><Greshka t={a.greshka} /><Karta style={{ paddingBottom: 4 }}><T v="h2">За какво</T><Redove redove={x.redove} /></Karta>{pdf.skrit}</Ekran>;
}

const STR = { chaka: ['chaka', 'Чака одобрение'], odobren: ['chaka', 'Чака плащане'], platen: ['ok', 'Платен'], otkazan: ['zle', 'Отказан'], storniran: ['zle', 'Сторниран'] };
export function Razhodi() {
  const d = useDanni(), k = d.kasa, a = useDeystvie(), vs = [...k.razhodi.values()].reverse(), moya = d.rolyaKasa === 'kasier' ? 'odobren' : 'chaka', [f, setF] = useState('moi'), r = f === 'moi' ? vs.filter((x) => ['chaka', 'odobren'].includes(x.st)).sort((x, y) => (y.st === moya) - (x.st === moya)) : vs.slice(0, 40), [izb, setIzb] = useState(null), [otkaz, setOtkaz] = useState(false), [prichina, setPrichina] = useState(''), x = izb && k.razhodi.get(izb), n = vs.filter((y) => y.st === moya).length;
  const mesta = x ? (x.fond === 'remont' ? ['smetka_remont'] : ['kasa', SMETKA_NA.poddrazhka]) : [], [ot, setOt] = useState('kasa');
  const otvori = (y) => { a.setGreshka(''); setOtkaz(false); setPrichina(''); setOt(y.fond === 'remont' ? 'smetka_remont' : 'smetka_poddrazhka'); setIzb(y.id); };
  const zap = (kom, t) => a.pravi(async () => { await d.zapishiK(kom); setIzb(null); d.kazhi(t); });
  return <Ekran><T v="h1">{n ? `${broy(n, 'разход чака', 'разхода чакат')} ${moya === 'odobren' ? 'плащане' : 'одобрение'}` : moya === 'odobren' ? 'Няма разходи за плащане' : 'Няма разходи за одобрение'}</T><Chipove etiket="Кои разходи" izbran={f} onIzbor={setF} izbor={[['moi', 'Чакащи'], ['vsichki', 'Последни']]} />
    {r.length ? <Karta style={{ paddingVertical: 4 }}>{r.map((y, i) => <Red key={y.id} t={y.dostavchik} pod={`${vid(y.vid)}, ${pokazhiData(y.data)}`} dyasno={format(y.suma)} znak={STR[y.st]} posleden={i === r.length - 1} onPress={() => otvori(y)} />)}</Karta> : <Prazno ik="receipt" t="Всички разходи са обработени" />}
    <List otvoren={Boolean(x)} zatvori={() => setIzb(null)} zaglavie={x?.dostavchik ?? ''}>{x && <><T v="chislo">{format(x.suma)}</T><Znak st={STR[x.st]} /><T>{vid(x.vid)}</T><T tih>{x.dokument}, {pokazhiData(x.data)}{'\n'}Фонд „{FONDOVE[x.fond]}“{x.reshenie ? `\n${x.reshenie}` : ''}</T>
      {d.rolyaKasa === 'domoupravitel' && x.st === 'chaka' && (otkaz ? <><Pole etiket="Защо се отказва" visoko value={prichina} onChangeText={setPrichina} /><Greshka t={a.greshka} /><Kopche t="Откажете разхода" vid="opasno" zaeto={a.zaeto} onPress={() => zap({ tip: 'reshenie_razhod', razhod: x.id, odobren: false, prichina }, 'Разходът е отказан.')} /></> : <><Greshka t={a.greshka} /><Kopche t="Одобрете" ik="check" zaeto={a.zaeto} onPress={() => zap({ tip: 'reshenie_razhod', razhod: x.id, odobren: true }, 'Разходът е одобрен.')} /><Kopche t="Откажете" vid="vtoro" onPress={() => setOtkaz(true)} /></>)}
      {d.rolyaKasa === 'kasier' && x.st === 'odobren' && <><Chipove etiket="Откъде се плаща" izbran={ot} onIzbor={setOt} izbor={mesta.map((m) => [m, MESTA[m]])} /><Greshka t={a.greshka} /><Kopche t="Отбележете като платен" zaeto={a.zaeto} onPress={() => zap({ tip: 'plati_razhod', razhod: x.id, myasto: ot }, 'Разходът е платен.')} /></>}</>}</List></Ekran>;
}
