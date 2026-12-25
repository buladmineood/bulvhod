// „Още“: останалите екрани, известията, заявките за достъп и настройките на телефона.
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ekran, Karta, T, Kopche, Vrazka, Pole, PoleData, Otmetka, Greshka, Chipove, Red, Prazno, List, useDeystvie, broy } from '../chasti';
import { useDanni } from '../danni';
import { cheti, prati, SAYT, VERSIYA } from '../vrazka';
import { razreshi, sledi, neSledi } from '../izvestiya';
import { otpechatak, imaZaklyuchvane } from './vlizane';
import { otvorenaZaMen } from './ankety';
import { imaStatistika } from '../nativno';
import { moiteObekti } from '../../../public/portal/src/portal.js';
import { VIDOVE } from '../../../public/portal/src/moduli/izvestiya.js';
import { pokazhiChas, pokazhiData } from '../../../public/kasa/src/dati.js';

export const KAM = { signali: 'Signal', ankety: 'Anketa', sabraniya: 'Sabranie' };
/** Къде води известие: „signali/7“ отваря сигнала, непознатото отваря началото. */
export function otidi(nav, kam, vKasata) {
  const [e, id] = String(kam ?? '').split('/');
  if (KAM[e] && id) return nav.navigate(KAM[e], { id: Number(id) });
  const T_ = { signali: 'Signalite', kalendar: 'Kalendarat', zaemane: 'Zaemane', ankety: 'Ankety', razhodi: vKasata ? 'Razhodi' : 'RazhodiVhod', otcheti: 'Otcheti', moite: 'Moite', deklaratsii: 'Obekti', hora: 'Zayavki' }[e];
  return T_ ? nav.navigate(T_) : nav.navigate('Nachaloto');
}
export function Oshte() {
  const d = useDanni(), nav = useNavigation(), { m, p } = d, moi = moiteObekti(p.s, p.koy, d.dnes), ank = m.ankety.filter(otvorenaZaMen).length, sab = m.sabraniya.filter((x) => x.st === 'pokaneno' && x.data >= d.dnes);
  const sayt = (kam) => Linking.openURL(d.ePrimer ? SAYT : `${SAYT}/${kam}`), upr = d.rolyaKasa === 'domoupravitel';
  return <Ekran gore><T v="h1">Още</T>
    <Karta vid="nebe"><T b>{d.v?.ime}</T><T>{d.v?.roli.join(', ')}</T>{!d.ePrimer && <T>{d.v?.vhod}</T>}{d.ePrimer && <><T v="s">Примерен вход. Хората и сумите са измислени.</T><Kopche t="Излезте от примера" malko onPress={d.izlez} /></>}</Karta>
    <Karta style={{ paddingVertical: 4 }}>
      {upr && <Red ik="users" t="Заявки за достъп" pod={d.zayavki.length ? broy(d.zayavki.length, 'чака', 'чакат') : 'Няма чакащи'} onPress={() => nav.navigate('Zayavki')} />}
      <Red ik="vote" t="Анкети" pod={ank ? 'Чака Вашия глас' : undefined} onPress={() => nav.navigate('Ankety')} />
      {sab.map((x) => <Red key={x.id} ik="gavel" t="Общо събрание" pod={pokazhiData(x.data)} onPress={() => nav.navigate('Sabranie', { id: x.id })} />)}
      {moi.length > 0 && <Red ik="file-text" t="Декларации" pod="За книгата на етажната собственост" onPress={() => nav.navigate('Obekti')} />}
      {d.kasa && moi.length > 0 && <Red ik="wallet" t="Моите задължения" onPress={() => nav.navigate('Moite')} />}
      {d.kasa && <Red ik="chart-column" t="Разходи на входа" onPress={() => nav.navigate('RazhodiVhod')} />}
      {m.zali.some((x) => !x.spryana) && m.granitsi.zaemane > 0 && <Red ik="party-popper" t="Общо помещение" onPress={() => nav.navigate('Zaemane')} />}
      <Red ik="bell" t="Известия" posleden onPress={() => nav.navigate('Izvestiya')} /></Karta>
    <Karta style={{ paddingVertical: 4 }}><Red ik="smartphone" t="Настройки на телефона" pod="Заключване и известия" onPress={() => nav.navigate('Nastroyki')} />{!d.ePrimer && <Red ik="users" t="Още един вход" pod="Поискайте достъп или регистрирайте" onPress={() => nav.navigate('DrugVhod')} />}<Red ik="map" t="Отворете входа на сайта" pod={upr ? 'Настройки, протоколи, извлечения и книга' : 'Документи и профил'} onPress={() => sayt(`portal/?v=${d.v?.id}`)} /><Red ik="shield-check" t="Лични данни" posleden onPress={() => Linking.openURL(`${SAYT}/poveritelnost/`)} /></Karta>
    {!d.ePrimer && <Kopche t="Излезте от профила" ik="log-out" vid="vtoro" onPress={d.izlez} />}<T v="s" style={{ textAlign: 'center' }}>БулВход {VERSIYA}, БУЛАДМИН ЕООД</T></Ekran>;
}

export function Izvestiya() {
  const d = useDanni(), nav = useNavigation(), r = d.izv?.spisak ?? [];
  // Отварянето на списъка ги отбелязва като видени.
  useEffect(() => { if (d.ePrimer) return; cheti('izvestiya').then((x) => { d.setIzv(x); if (x.novi) prati('izvestiya').then(() => d.setIzv({ ...x, novi: 0 })).catch(() => {}); }).catch(() => {}); }, []);
  return <Ekran><T v="h1">Известия</T>{r.length ? <Karta style={{ paddingVertical: 4 }}>{r.map((x, i) => <Red key={x.n} ik={{ signali: 'wrench', ankety: 'vote', sabraniya: 'gavel', pari: 'wallet', sabitiya: 'megaphone' }[x.vid] ?? 'bell'} t={x.zaglavie} pod={`${x.tekst ? `${x.tekst}\n` : ''}${pokazhiChas(x.koga)}`} posleden={i === r.length - 1} onPress={async () => { if (x.vhod !== d.v.id && d.az.vhodove.some((v) => v.id === x.vhod)) await d.smeniVhod(x.vhod); otidi(nav, x.kam, d.az.vhodove.find((v) => v.id === x.vhod)?.kasa); }} />)}</Karta> : <Prazno ik="bell" t={d.ePrimer ? 'В примера няма известия' : 'Още няма известия'} pod="Тук излизат отговорите по сигнали, поканите, новите такси и спиранията." />}</Ekran>;
}

export function Nastroyki() {
  const d = useDanni(), a = useDeystvie(), [bez, setBez] = useState(null), { nastroyki: n } = d;
  useEffect(() => { if (!d.ePrimer) cheti('profil').then((x) => setBez(x.izvestiya)).catch(() => {}); }, []);
  const zaklyuchvane = (vkl) => a.pravi(async () => {
    if (vkl && !(await imaZaklyuchvane())) throw new Error('Телефонът няма заключване. Първо сложете отпечатък или код от настройките му.');
    if (await otpechatak(vkl ? 'Включете заключването на БулВход' : 'Изключете заключването на БулВход')) d.nastroy({ otpechatak: vkl });
  });
  const izv = (vkl) => a.pravi(async () => { if (vkl && !(await razreshi())) throw new Error('Телефонът не разрешава известия от БулВход. Включете ги от настройките му.'); d.nastroy({ izvestiya: vkl }); if (vkl) await sledi(); else await neSledi(); });
  const vid = (k, da) => a.pravi(async () => { const nov = { ...bez, telefon: { ...bez.telefon, [k]: da } }; setBez(nov); setBez((await prati('predpochitaniya', nov)).izvestiya); });
  if (d.ePrimer) return <Ekran><T v="h1">Настройки на телефона</T><Prazno ik="smartphone" t="Включват се с истински профил" /></Ekran>;
  return <Ekran><T v="h1">Настройки на телефона</T><Greshka t={a.greshka} /><Karta><Otmetka t="Заключвайте БулВход" pod="Отваря се с отпечатък, лице или кода на телефона, след като не е ползван две минути." vkl={Boolean(n.otpechatak)} onSmyana={zaklyuchvane} /></Karta>
    <Karta><Otmetka t="Известия на този телефон" pod="Телефонът проверява на около 15 минути. При пестене на батерията може да закъснеят." vkl={Boolean(n.izvestiya)} onSmyana={izv} />{n.izvestiya && bez && <><T v="h3">За какво</T>{Object.entries(VIDOVE).filter(([k]) => k !== 'upravlenie' || d.v?.kasa).map(([k, t]) => <Otmetka key={k} t={t} vkl={bez.telefon?.[k] !== false} onSmyana={(da) => vid(k, da)} />)}</>}</Karta>
    {imaStatistika() && <Karta><Otmetka t="Статистика за ползването" pod="Google Analytics показва кои екрани се ползват и на какви телефони. Имена, имейли, суми и сигнали не се пращат." vkl={n.statistika === true} onSmyana={(da) => d.nastroy({ statistika: da })} /></Karta>}
    <T v="s">Паролата, кодът за вход и писмата по имейл се настройват от профила на сайта.</T><Vrazka t="Отворете профила" onPress={() => Linking.openURL(`${SAYT}/profil/`)} /></Ekran>;
}

export function Zayavki() {
  const d = useDanni(), a = useDeystvie(), [z, setZ] = useState(null), [f, setF] = useState({}), [otk, setOtk] = useState(null), ob = d.p.s.obekti;
  const chisto = (t) => t.toLowerCase().replace(/[^\p{L}\d]/gu, ''), otvori = (x) => { a.setGreshka(''); setF({ obekt: ob.find((o) => chisto(o.ime) === chisto(x.obekt))?.id ?? null, ime: x.ime, rolya: x.rolya, ot: d.dnes }); setZ(x); };
  return <Ekran><T v="h1">{d.zayavki.length ? (d.zayavki.length === 1 ? 'Една заявка за достъп' : `${d.zayavki.length} заявки за достъп`) : 'Няма заявки за достъп'}</T>{d.zayavki.length > 0 && <T tih>Сверете с документа за собственост или договора за наем. Имената и обекта ги е написал човекът.</T>}
    {d.zayavki.map((x) => <Karta key={x.id}><T v="h2">{x.ime}</T><T>Иска достъп като {x.rolya === 'polzvatel' ? 'ползвател' : 'собственик'} на {x.obekt}</T>{Boolean(x.belezhka) && <T tih>{x.belezhka}</T>}<T v="s">{x.imeyl}, {pokazhiData(x.data)}</T><View style={{ flexDirection: 'row', gap: 10 }}><Kopche t="Приемете" malko style={{ flex: 1 }} onPress={() => otvori(x)} /><Kopche t="Откажете" malko vid="vtoro" style={{ flex: 1 }} onPress={() => { a.setGreshka(''); setOtk({ id: x.id, prichina: '' }); }} /></View></Karta>)}
    {!d.zayavki.length && <Prazno ik="users" t="Всички са обработени" />}
    <List otvoren={Boolean(z)} zatvori={() => setZ(null)} zaglavie="Дайте достъп"><T>Човекът е написал обекта като „{z?.obekt}“.</T><Chipove etiket="Обект" izbran={f.obekt} onIzbor={(x) => setF({ ...f, obekt: x })} izbor={ob.map((o) => [o.id, o.ime])} /><Pole etiket="Трите имена" value={f.ime ?? ''} onChangeText={(x) => setF({ ...f, ime: x })} /><Chipove etiket="Качество" izbran={f.rolya} onIzbor={(x) => setF({ ...f, rolya: x })} izbor={[['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']]} /><PoleData etiket="От коя дата" x={f.ot} onSmyana={(x) => setF({ ...f, ot: x })} dnes={d.dnes} /><Greshka t={a.greshka} />
      <Kopche t="Дайте достъп" zaeto={a.zaeto} spryano={!f.obekt} onPress={() => a.pravi(async () => { await d.zapishiP({ ...f, imeyl: z.imeyl, tip: 'dostap' }, { zayavka: z.id }); d.setZayavki(d.zayavki.filter((x) => x.id !== z.id)); setZ(null); d.kazhi('Достъпът е даден, поканата е изпратена.'); })} /></List>
    <List otvoren={Boolean(otk)} zatvori={() => setOtk(null)} zaglavie="Откажете заявката"><Pole etiket="Причина" pod="Човекът ще я получи по имейл." visoko value={otk?.prichina ?? ''} onChangeText={(x) => setOtk({ ...otk, prichina: x })} /><Greshka t={a.greshka} /><Kopche t="Откажете" vid="opasno" zaeto={a.zaeto} onPress={() => a.pravi(async () => { const r = await prati(`v/${d.v.id}/zayavka`, otk); d.setZayavki(r.zayavki); setOtk(null); d.kazhi('Заявката е отказана.'); })} /></List></Ekran>;
}
