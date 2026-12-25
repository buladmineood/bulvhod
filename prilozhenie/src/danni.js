// Състоянието на приложението: кой е влязъл, кой вход гледа и последните данни, които остават и без мрежа.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { cheti, prati, kachi, pusniPrimer, ePrimer } from './vrazka';
import { sastoyanie } from '../../public/kasa/src/dnevnik.js';
import { dnesVSofia } from '../../public/kasa/src/dati.js';
import { moga } from '../../public/portal/src/prava.js';
import { sledi, neSledi } from './izvestiya';
import { zavarshi, zabraviProbata } from './vlez';
import { izchistiSnimki } from './snimki';
import { statistika } from './nativno';

const K = createContext(null);
export const useDanni = () => useContext(K);

const NASTROYKI = 'nastroyki', PAMET = 'danni|', OPASHKA = 'opashka', ZAKLYUCHVA = 2 * 60_000;
const vzemi = async (k) => { try { return JSON.parse(await AsyncStorage.getItem(k)); } catch { return null; } };
const slozhi = (k, x) => AsyncStorage.setItem(k, JSON.stringify(x)).catch(() => {});
/** Само тези записи може да изчакат мрежата: не местят пари и не са глас. */
export const CHAKAT_MREZHA = ['signal_nov', 'signal_otgovor', 'signal_iaz'];

export function Danni({ children }) {
  const [faza, setFaza] = useState('zarezhda'), [az, setAz] = useState(null), [x, setX] = useState(null);
  const [bezMrezha, setBezMrezha] = useState(false), [obnovyava, setObnovyava] = useState(false), [nastroyki, setNastroyki] = useState({}), [opashka, setOpashka] = useState([]), [izv, setIzv] = useState(null), [vest, setVest] = useState(null);
  const tek = useRef({}), klyuchove = useRef(new Map()), izpraznyava = useRef(false), vreme = useRef(0);
  tek.current = { az, x, nastroyki, opashka, faza };

  const kazhi = useCallback((tekst, vid = 'ok') => setVest({ tekst, vid, n: Date.now() }), []);
  const nastroy = useCallback((p) => { const n = { ...tek.current.nastroyki, ...p }; tek.current.nastroyki = n; setNastroyki(n); if (!ePrimer()) slozhi(NASTROYKI, n); }, []);

  /** Изчиства всичко лично от телефона. */
  const zabravi = useCallback(async () => {
    try { const k = (await AsyncStorage.getAllKeys()).filter((y) => y.startsWith(PAMET) || [OPASHKA, NASTROYKI, 'az'].includes(y)); if (k.length) await AsyncStorage.multiRemove(k); } catch { /* няма какво да се изтрие */ }
    await neSledi(); await izchistiSnimki();
    tek.current.opashka = [];
    setNastroyki({}); setOpashka([]); setAz(null); setX(null); setIzv(null); setBezMrezha(false);
  }, []);

  /** Грешка, която сменя екрана: изтекла сесия, чакан код или нови условия. Връща true, ако е такава. */
  const zaVhoda = useCallback(async (g) => {
    if (g.kod) { setFaza('kod'); return true; }
    if (g.usloviya) { setFaza('usloviya'); return true; }
    if (g.status === 401) { await zabravi(); setFaza('vhod'); return true; }
    return false;
  }, [zabravi]);

  const zaredi = useCallback(async (v) => {
    const [p, m, kasa, z] = await Promise.all([cheti(`v/${v.id}/portal`), cheti(`v/${v.id}/moduli`), v.kasa ? cheti(`v/${v.id}/kasa`) : null, v.kani ?? ePrimer() ? cheti(`v/${v.id}/zayavki`).catch(() => null) : null]);
    const nov = { id: v.id, p, m, kasa, zayavki: z?.zayavki ?? [], ot: Date.now() };
    if (!ePrimer()) slozhi(PAMET + v.id, nov);
    return nov;
  }, []);

  /** Пита сървъра за всичко. Без мрежа остават последните данни. */
  const obnovi = useCallback(async (koy = null) => {
    setObnovyava(true);
    try {
      const a = await cheti('az'), v = a.vhodove.find((y) => y.id === (koy ?? tek.current.nastroyki.vhod)) ?? a.vhodove[0];
      setAz(a);
      if (!ePrimer()) slozhi('az', a);
      if (!v) { setX(null); setFaza('bezvhod'); return; }
      const nov = await zaredi(v);
      setX(nov); setBezMrezha(false); setFaza((f) => (f === 'zaklyucheno' ? f : 'gotovo'));
      if (tek.current.nastroyki.vhod !== v.id) nastroy({ vhod: v.id });
      if (!ePrimer()) cheti('izvestiya').then(setIzv).catch(() => {});
    } catch (g) {
      if (await zaVhoda(g)) return;
      if (tek.current.x) { setBezMrezha(Boolean(g.mrezha)); if (!g.mrezha) kazhi(g.message, 'zle'); } else setFaza('greshka');
    } finally { setObnovyava(false); }
  }, [zaredi, nastroy, kazhi, zaVhoda]);

  const klyuchZa = (t) => { if (!klyuchove.current.has(t)) klyuchove.current.set(t, Crypto.randomUUID()); return klyuchove.current.get(t); };
  /** Праща команда. Изгубен отговор и повторно натискане пращат същия ключ, затова сървърът не записва два пъти. */
  const zapishi = useCallback(async (kade, komanda, oshte = {}) => {
    const { x: s } = tek.current, t = `${s.id}|${kade}|${JSON.stringify(komanda)}`, klyuch = klyuchZa(t);
    let r;
    try { r = await prati(`v/${s.id}/${kade}`, { komanda, klyuch, ...(kade === 'kasa' && { ot: s.kasa.dnevnik.length }), ...oshte }); } catch (g) { if (!(await zaVhoda(g))) throw g; throw Object.assign(new Error('Влезте отново, за да продължите.'), { status: 401 }); }
    klyuchove.current.delete(t);
    if (r.bezDostap) { await obnovi(); return r; }
    const nov = kade === 'kasa' ? { ...tek.current.x, kasa: { ...tek.current.x.kasa, dnevnik: [...s.kasa.dnevnik, ...r.novi], chakat: r.chakat } } : { ...tek.current.x, [kade === 'portal' ? 'p' : 'm']: r };
    tek.current.x = nov; setX(nov);
    if (!ePrimer()) slozhi(PAMET + s.id, nov);
    // Плащането сменя и задълженията в портала, а достъпът и модулите.
    if (kade !== 'moduli') zaredi((tek.current.az?.vhodove ?? []).find((v) => v.id === s.id)).then((y) => { if (tek.current.x?.id === y.id) setX(y); }).catch(() => {});
    return r;
  }, [obnovi, zaredi, zaVhoda]);

  // ---- записите, които чакат мрежа
  const smeniOpashka = (o) => { tek.current.opashka = o; setOpashka(o); slozhi(OPASHKA, o); };
  const izpratiOpashka = useCallback(async () => {
    if (izpraznyava.current || ePrimer()) return;
    izpraznyava.current = true;
    let prateni = 0;
    try {
      while (tek.current.opashka.length) {
        let [z] = tek.current.opashka;
        try {
          // Качената снимка се помни, за да не се качва втори път.
          for (const uri of [...z.snimki]) {
            const f = await kachi(z.vhod, uri);
            z = { ...z, snimki: z.snimki.filter((y) => y !== uri), faylove: [...z.faylove, f] };
            smeniOpashka(tek.current.opashka.map((y) => (y.klyuch === z.klyuch ? z : y)));
          }
          const r = await prati(`v/${z.vhod}/moduli`, { komanda: { ...z.komanda, ...(z.faylove.length && { faylove: z.faylove }) }, klyuch: z.klyuch });
          if (tek.current.x?.id === z.vhod) setX((y) => ({ ...y, m: r }));
          prateni++;
        } catch (g) {
          if (g.mrezha || g.status >= 500 || g.status === 429 || (await zaVhoda(g))) break; // ще се опита пак
          kazhi(`Записът „${z.ime}“ не беше приет: ${g.message}`, 'zle');
        }
        smeniOpashka(tek.current.opashka.filter((y) => y.klyuch !== z.klyuch));
      }
    } finally { izpraznyava.current = false; }
    if (prateni) kazhi(prateni === 1 ? 'Чакащият запис е изпратен.' : `Изпратени са ${prateni} чакащи записа.`);
  }, [kazhi, zaVhoda]);

  /** Записва в модулите. Със снимки първо ги качва. Връща 'chaka', ако записът е останал на телефона. */
  const zapishiM = useCallback(async (komanda, { snimki = [], ime = '' } = {}) => {
    const s = tek.current.x, klyuch = klyuchZa(`red|${s.id}|${JSON.stringify(komanda)}`), faylove = [];
    try {
      for (const uri of snimki) faylove.push(await kachi(s.id, uri));
      await zapishi('moduli', faylove.length ? { ...komanda, faylove } : komanda, { klyuch });
      return 'ok';
    } catch (g) {
      if (!g.mrezha || !CHAKAT_MREZHA.includes(komanda.tip) || ePrimer()) throw g;
      smeniOpashka([...tek.current.opashka.filter((y) => y.klyuch !== klyuch), { klyuch, vhod: s.id, komanda, snimki: snimki.slice(faylove.length), faylove, ime, koga: Date.now() }]);
      setBezMrezha(true);
      return 'chaka';
    }
  }, [zapishi]);

  // Статистиката върви само със съгласие и спира с излизането от профила.
  useEffect(() => { statistika(nastroyki.statistika === true && !ePrimer()); }, [nastroyki.statistika]);

  // ---- вход и изход
  const vlyazah = useCallback(async () => { setFaza('zarezhda'); vreme.current = Date.now(); zabraviProbata(); await obnovi(); }, [obnovi]);
  // Връщане от браузъра или от връзка в писмо, и когато приложението е било спряно междувременно.
  useEffect(() => {
    const vrashtane = (u) => zavarshi(u).then((da) => { if (!da) return; if (ePrimer()) pusniPrimer(null); return vlyazah(); }).catch((g) => kazhi(g.message, 'zle'));
    Linking.getInitialURL().then((u) => u && vrashtane(u)).catch(() => {});
    const s = Linking.addEventListener('url', ({ url }) => vrashtane(url));
    return () => s.remove();
  }, [vlyazah, kazhi]);
  const izlez = useCallback(async () => {
    if (ePrimer()) { pusniPrimer(null); setNastroyki({}); setAz(null); setX(null); setIzv(null); setFaza('zarezhda'); return trugni(); }
    await prati('izlez').catch(() => {});
    await zabravi(); setFaza('vhod');
  }, [zabravi]);
  const primer = useCallback(async (rolya) => { pusniPrimer(rolya); tek.current.nastroyki = {}; tek.current.x = null; setX(null); setNastroyki({}); setFaza('zarezhda'); await obnovi(); }, [obnovi]);
  const smeniVhod = useCallback(async (id) => {
    const p = await vzemi(PAMET + id);
    nastroy({ vhod: id });
    if (p) setX(p); else { tek.current.x = null; setX(null); setFaza('zarezhda'); }
    await obnovi(id);
  }, [nastroy, obnovi]);
  const otklyuchi = useCallback(() => { vreme.current = Date.now(); setFaza(tek.current.x ? 'gotovo' : 'zarezhda'); obnovi().then(izpratiOpashka); }, [obnovi, izpratiOpashka]);

  async function trugni() {
    const [n, a, o] = await Promise.all([vzemi(NASTROYKI), vzemi('az'), vzemi(OPASHKA)]);
    tek.current.nastroyki = n ?? {}; tek.current.opashka = o ?? [];
    setNastroyki(n ?? {}); setOpashka(o ?? []);
    if (!a) return obnovi();
    const p = n?.vhod && (await vzemi(PAMET + n.vhod));
    setAz(a);
    if (p) { tek.current.x = p; setX(p); }
    if (n?.otpechatak) return setFaza('zaklyucheno');
    if (p) setFaza('gotovo');
    await obnovi(); izpratiOpashka();
  }
  useEffect(() => { trugni(); }, []);

  // Излязло от екрана за повече от две минути, приложението се заключва; при връщане се обновява.
  useEffect(() => {
    const s = AppState.addEventListener('change', (st) => {
      if (st !== 'active') { if (st === 'background') vreme.current = Date.now(); return; }
      const { faza: f, nastroyki: n } = tek.current, minalo = Date.now() - vreme.current;
      if (f !== 'gotovo') return;
      if (n.otpechatak && minalo > ZAKLYUCHVA) return setFaza('zaklyucheno');
      if (minalo > 30_000) obnovi().then(izpratiOpashka); else izpratiOpashka();
    });
    return () => s.remove();
  }, [obnovi, izpratiOpashka]);

  const iska = faza === 'gotovo' && Boolean(nastroyki.izvestiya) && !ePrimer();
  useEffect(() => { if (iska) sledi(); }, [iska]);

  const kasa = useMemo(() => (x?.kasa ? sastoyanie(x.kasa.dnevnik) : null), [x?.kasa]);
  const v = az?.vhodove.find((y) => y.id === x?.id) ?? null, dnes = x?.m?.dnes && ePrimer() ? x.m.dnes : dnesVSofia();
  const mozheP = (d) => Boolean(x) && moga(x.p.s, x.p.koy, d, { dnes });
  const vsichko = {
    faza, setFaza, az, v, p: x?.p, m: x?.m, kasa, rolyaKasa: x?.kasa?.rolya ?? null, zayavki: x?.zayavki ?? [], setZayavki: (z) => setX((y) => ({ ...y, zayavki: z })), ot: x?.ot, dnes, mozheP,
    bezMrezha, obnovyava, obnovi, nastroyki, nastroy, opashka: opashka.filter((y) => y.vhod === x?.id), izv, setIzv, vest, kazhi, setVest,
    zapishiP: (k, o) => zapishi('portal', k, o), zapishiK: (k) => zapishi('kasa', k), zapishiM, vlyazah, izlez, primer, smeniVhod, otklyuchi, ePrimer: ePrimer(),
  };
  return <K.Provider value={vsichko}>{children}</K.Provider>;
}
