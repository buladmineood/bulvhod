// Декларацията по чл. 7 ЗУЕС. Проверката е същата като на сайта и на сървъра.
import { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ekran, Karta, T, Kopche, Vrazka, Pole, PoleData, Otmetka, Greshka, Chipove, Znak, Prazno, useDeystvie } from '../chasti';
import { useDanni } from '../danni';
import { moiteObekti } from '../../../public/portal/src/portal.js';
import { POVODI, razdeliIme, proveri } from '../../../public/portal/src/deklaratsii.js';


const chisla = (x) => String(x).replace('.', ','), SPISATSI = ['sasobstvenitsi', 'domakinstvo', 'obitateli'];
/** Започва от последната подадена; без такава от данните за обекта. */
function nachalo(o, chovek, dnes) {
  const posledna = o.deklaratsii.at(-1), p = posledna?.danni;
  if (!p) return { povod: 'pridobivane', vid: 'chovek', ...razdeliIme(chovek), imeyl: chovek?.imeyl ?? '', ot: o.ot ?? dnes, zhivee: true, plosht: chisla(o.plosht ?? ''), prednaznachenie: o.prednaznachenie ?? '', idealni: chisla((o.idealni ?? 0) / 1000), sasobstvenitsi: [], domakinstvo: [], otsastvie: [], obitateli: [], zhivotni: [], deca: '0' };
  const c = JSON.parse(JSON.stringify(p));
  for (const k of SPISATSI) c[k] = c[k].map((r) => (r.firma ? { ...r, firma: r.ime } : { ...r, ...razdeliIme(r) }));
  return { ...c, povod: posledna.st === 'varnata' ? p.povod : 'promyana', vid: p.podatel.vid, ...(p.podatel.vid === 'firma' ? { ime: p.podatel.ime } : razdeliIme(p.podatel)), eik: p.podatel.eik, plosht: chisla(p.plosht), idealni: chisla(p.idealni / 1000), deca: String(p.deca), verno: false };
}
export function Obekti() {
  const d = useDanni(), nav = useNavigation(), moi = moiteObekti(d.p.s, d.p.koy, d.dnes);
  return <Ekran><T v="h1">Декларации за книгата</T><T tih>Подават се до 15 дни от придобиването, отдаването под наем или промяна в живеещите (чл. 7, ал. 3 ЗУЕС).</T>{moi.length ? moi.map((o) => { const p = o.deklaratsii.at(-1); return <Karta key={o.id}><T v="h2">{o.ime}</T><Znak st={[o.deklaratsiya.st, o.deklaratsiya.st === 'ok' ? 'Вписана' : o.deklaratsiya.st === 'chaka' && p ? 'Чака вписване' : p ? 'Върната' : 'Не е подадена']} /><T>{o.deklaratsiya.tekst}</T>{p?.st !== 'podadena' && <Kopche t={!p ? 'Попълнете декларация' : p.st === 'varnata' ? 'Поправете декларацията' : 'Подайте промяна'} vid={o.deklaratsiya.st === 'ok' ? 'vtoro' : 'glavno'} onPress={() => nav.navigate('Deklaratsiya', { obekt: o.id })} />}</Karta>; }) : <Prazno ik="file-text" t="Нямате обект в този вход" />}</Ekran>;
}
const IMENA = [['sobstveno', 'Собствено име'], ['bashtino', 'Бащино име'], ['familno', 'Фамилно име']];
const REDOVE = {
  sasobstvenitsi: ['Съсобственици', '', 'съсобственик', true, [['firma', 'Или фирма']]],
  domakinstvo: ['Домакинство', 'Живеят заедно с Вас, без самите Вас.', 'човек', true, []],
  obitateli: ['Обитатели', 'Наематели и други хора, които живеят тук самостоятелно повече от 30 дни.', 'обитател', true, [['firma', 'Или фирма'], ['domakinstvo', 'Живеят с него (имена, със запетая)'], ['ot', 'Живее от', 'data'], ['do', 'До (ако се е изнесъл)', 'data']]],
  otsastvie: ['Кога обектът не се ползва', 'Виждат го само управителният съвет и контрольорът.', 'отсъствие', false, [['koy', 'Кой'], ['ot', 'От', 'data'], ['do', 'До', 'data']]],
  zhivotni: ['Животни, които се извеждат', '', 'животно', false, [['vid', 'Вид'], ['broy', 'Брой', 'chislo'], ['pasport', 'Паспорт № (за куче)']]],
};
export function Deklaratsiya() {
  const d = useDanni(), nav = useNavigation(), { obekt } = useRoute().params, o = moiteObekti(d.p.s, d.p.koy, d.dnes).find((x) => x.id === obekt), a = useDeystvie();
  const [f, setF] = useState(() => (o ? nachalo(o, d.p.s.hora.find((x) => x.id === d.p.koy), d.dnes) : null));
  if (!f) return <Ekran><Prazno ik="file-text" t="Няма такъв обект" /></Ekran>;
  const sl = (k) => (x) => setF((y) => ({ ...y, [k]: x })), pole = (k) => ({ value: String(f[k] ?? ''), onChangeText: sl(k) }), slR = (k, i, p) => (x) => setF((y) => ({ ...y, [k]: y[k].map((r, n) => (n === i ? { ...r, [p]: x } : r)) }));
  const podai = () => a.pravi(async () => { proveri(f, o.rolya); await d.zapishiP({ tip: 'deklaratsiya', obekt, danni: f }); nav.goBack(); d.kazhi('Декларацията е подадена. Домоуправителят ще я впише в книгата.'); });
  const imenata = (r, sm) => <>{IMENA.map(([p, t]) => <Pole key={p} etiket={t} value={String(r[p] ?? '')} onChangeText={sm(p)} />)}<Otmetka t="Няма бащино име по документ" vkl={Boolean(r.bezBashtino)} onSmyana={sm('bezBashtino')} /></>;
  return <Ekran bezObnovyavane dolu={<><Greshka t={a.greshka} /><Kopche t="Подайте декларацията" zaeto={a.zaeto} onPress={podai} /></>}><T v="h1">Декларация за {o.ime}</T><T tih>За книгата на етажната собственост, по чл. 7, ал. 3 ЗУЕС.</T>
    <Karta><T v="h2">Защо я подавате</T><Chipove etiket="Повод" izbran={f.povod} onIzbor={sl('povod')} izbor={Object.entries(POVODI)} /></Karta>
    <Karta><T v="h2">Обектът</T><Pole etiket="Застроена площ, м²" keyboardType="decimal-pad" {...pole('plosht')} /><Pole etiket="Предназначение" {...pole('prednaznachenie')} /><Pole etiket="Идеални части, %" keyboardType="decimal-pad" pod="Както са в документа за собственост" {...pole('idealni')} /></Karta>
    <Karta><T v="h2">{o.rolya === 'polzvatel' ? 'Ползвател' : 'Собственик'}</T><Chipove etiket="Подавате като" izbran={f.vid} onIzbor={sl('vid')} izbor={[['chovek', 'Човек'], ['firma', 'Фирма']]} />{f.vid === 'firma' ? <><Pole etiket="Наименование" {...pole('ime')} /><Pole etiket="ЕИК или БУЛСТАТ" keyboardType="number-pad" {...pole('eik')} /></> : imenata(f, sl)}
      <PoleData etiket="Ползва обекта от" x={f.ot} onSmyana={sl('ot')} dnes={d.dnes} /><Pole etiket="Имейл за уведомяване (по желание)" keyboardType="email-address" autoCapitalize="none" {...pole('imeyl')} />{f.vid !== 'firma' && <Otmetka t="Живея в този обект" vkl={Boolean(f.zhivee)} onSmyana={sl('zhivee')} />}{o.rolya === 'polzvatel' && <Pole etiket="Уговореното със собственика за общите части" visoko pod="Например кой плаща таксите. Без ЕГН и номер на документ." {...pole('prava')} />}</Karta>
    {Object.entries(REDOVE).filter(([k]) => k !== 'sasobstvenitsi' || o.rolya !== 'polzvatel').map(([k, [zagl, pod, edno, imena, poleta]]) => <Karta key={k}><T v="h2">{zagl}</T>{Boolean(pod) && <T v="s">{pod}</T>}
      {f[k].map((r, i) => <View key={i} style={{ gap: 12, paddingBottom: 8 }}>{imena && imenata(r, (p) => slR(k, i, p))}{poleta.map(([p, t, tip]) => tip === 'data' ? <PoleData key={p} etiket={t} x={r[p] || null} onSmyana={slR(k, i, p)} dnes={d.dnes} /> : <Pole key={p} etiket={t} value={String(r[p] ?? '')} onChangeText={slR(k, i, p)} keyboardType={tip === 'chislo' ? 'number-pad' : 'default'} />)}<Vrazka t={`Махнете ${edno} ${i + 1}`} onPress={() => sl(k)(f[k].filter((_, n) => n !== i))} /></View>)}
      <Vrazka t={`Добавете ${edno}`} onPress={() => sl(k)([...f[k], {}])} /></Karta>)}
    <Karta><T v="h2">За таксата</T><Pole etiket="Деца под 6 години" keyboardType="number-pad" pod="Не се вписва в книгата. За тях не се плаща поддържане (чл. 51, ал. 2)." {...pole('deca')} /></Karta>
    <Otmetka t="Данните са верни" vkl={Boolean(f.verno)} onSmyana={sl('verno')} /><T v="s">Декларацията виждат Вие, управителният съвет, контрольорът и органите по чл. 7, ал. 4 ЗУЕС.</T></Ekran>;
}
