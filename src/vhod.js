// Един вход = един Durable Object. Всички промени минават оттук една по една,
// затова поредните номера на квитанциите не могат да се повторят.
import { DurableObject } from 'cloudflare:workers';
import { sastoyanie, Greshka as GreshkaKasa } from '../public/kasa/src/dnevnik.js';
import { dnesVSofia } from '../public/kasa/src/dati.js';
import { primer as primerKasa } from '../public/kasa/src/primer.js';
import { roliNa, Greshka } from '../public/portal/src/portal.js';
import { primer as primerPortal } from '../public/portal/src/primer.js';
import { posledenIzbor } from '../public/portal/src/organi.js';
import { deystva, moga } from '../public/portal/src/prava.js';
import { obobshteno } from '../public/portal/src/moduli/obobshteno.js';
import { imaDostap, izgledPortal, rolyaVKasata, publikuvanOtchet, zapisiNaPomoshtnika } from '../public/portal/src/izgled.js';
import { vPortala, vKasata, vModulite, dokumentOt } from '../public/portal/src/zapis.js';
import { sastoyanie as sastoyanieModuli } from '../public/portal/src/moduli/dnevnik.js';
import { primer as primerModuli } from '../public/portal/src/moduli/primer.js';
import { izgledModuli, vizhdaFayl } from '../public/portal/src/moduli/izgled.js';
import { tochno, mig } from '../public/portal/src/moduli/obshto.js';
import { vednaga, otKasata, poChas, razpredeli, zaZatvaryane, krayNaAnketa } from '../public/portal/src/moduli/izvestiya.js';
import { MYASTO, granitsa, otkazZa } from '../public/abonament/src/niva.js';
import { razprati } from './izvestiya.js';
import { obekt } from './obekti.js';
import { broyPoshta, pismaZaDalg, pismoKvitantsiya } from '../public/portal/src/poshta.js';
import * as pisma from './pisma.js';
import { otDanni } from './start.js';
import { vavVhoda } from './obrabotvane.js';
import { Lokalen } from './sklad/lokalen.js';
import { SharePoint } from './sklad/sharepoint.js';
import { GreshkaGraph } from './sklad/graph.js';

const NYAMA = { status: 403, greshka: 'Нямате достъп до този вход.' };
const NE_OTGOVARYA = { status: 503, greshka: 'Данните на входа временно не са достъпни. Опитайте след минута.' };
const NAY_RYADKO = 60 * 60_000;
const DNI_NAZAD = 7, NA_DEN = 30; // дневните напомняния: колко стар падеж и колко писма наведнъж
const PISHAT = ['kasier', 'domoupravitel'];
const MB = 1024 * 1024, PARCHE = 1.5 * MB, MAKS_FAYL = 5 * MB; // редът в SQLite е до 2 MB
const VIDOVE_FAYL = [['application/pdf', [0x25, 0x50, 0x44, 0x46]], ['image/jpeg', [0xff, 0xd8, 0xff]], ['image/png', [0x89, 0x50, 0x4e, 0x47]], ['image/webp', [0x52, 0x49, 0x46, 0x46]]];
const GOST = { id: 'gost', ime: 'Подаден от стикер' }, SISTEMA = { id: 'sistema', ime: 'БулВход' };
const faylovete = (d) => (Array.isArray(d?.faylove) ? d.faylove.map((f) => f.id) : []);

const primeren = () => { const portal = primerPortal(), kasa = primerKasa(); return { portal, kasa, moduli: primerModuli(portal, kasa).moduli }; };

export class Vhod extends DurableObject {
  #red = Promise.resolve();
  #neuspeshni = 0;
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS klyuchove (klyuch TEXT PRIMARY KEY, rezultat TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS nastroyki (ime TEXT PRIMARY KEY, stoynost TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tayni (anketa INTEGER NOT NULL, otgovor INTEGER NOT NULL, broy INTEGER NOT NULL, PRIMARY KEY (anketa, otgovor));
      CREATE TABLE IF NOT EXISTS faylove (id TEXT PRIMARY KEY, ime TEXT NOT NULL, vid TEXT NOT NULL, razmer INTEGER NOT NULL, koy TEXT NOT NULL, koga INTEGER NOT NULL, prikachen INTEGER NOT NULL DEFAULT 0, prehvarlen INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS parcheta (fayl TEXT NOT NULL, n INTEGER NOT NULL, danni BLOB NOT NULL, PRIMARY KEY (fayl, n));
    `);
    const [r] = this.sql.exec("SELECT stoynost FROM nastroyki WHERE ime = 'sayt'").toArray();
    this.#izberiSklad(r?.stoynost);
  }
  #izberiSklad(sayt) { this.sayt = sayt ?? null; this.sklad = sayt ? new SharePoint(this.ctx.storage, this.env, sayt) : new Lokalen(this.ctx.storage); }

  /** Записите вървят един след друг, макар че между тях се чака SharePoint. */
  #podred(f) {
    const r = this.#red.then(f);
    this.#red = r.catch(() => {});
    return r;
  }
  #otkaz(g) {
    if (g instanceof Greshka || g instanceof GreshkaKasa) return { status: 422, greshka: g.message };
    if (g instanceof GreshkaGraph) { console.error(g.message); return NE_OTGOVARYA; }
    console.error('Отказана заявка', g?.stack); // без съдържанието ѝ: в нея може да има лични данни
    return { status: 400, greshka: 'Данните са непълни. Презаредете страницата и опитайте пак.' };
  }
  /** `koy` е имейлът на влезлия или { operator } за човек от БУЛАДМИН, проверен от Worker-а. */
  #chovek(s, koy, dnes) {
    if (koy?.operator) return s ? { id: `op:${koy.operator}`, ime: `БУЛАДМИН, ${koy.operator}` } : null;
    const p = s?.hora.find((x) => x.imeyl === koy);
    return p && imaDostap(s, p.id, dnes) ? p : null;
  }
  async #cheti(imeyl, f) {
    try {
      const x = await this.sklad.zaredi(), dnes = dnesVSofia();
      const p = this.#chovek(x?.portal, imeyl, dnes);
      return p ? f(x, p, dnes) : NYAMA;
    } catch (g) { return this.#otkaz(g); }
  }

  /** Повторена заявка със същия ключ връща първия резултат и не записва втори път. */
  #vednazh(imeyl, klyuch, pravi) {
    return this.#podred(async () => {
      try {
        const k = `${imeyl?.operator ? `op:${imeyl.operator}` : imeyl}|${klyuch}`;
        const pred = await this.sklad.zaredi();
        const [r] = this.sql.exec('SELECT rezultat FROM klyuchove WHERE klyuch = ?', k).toArray();
        if (r) return JSON.parse(r.rezultat);
        const dnes = dnesVSofia(), p = this.#chovek(pred?.portal, imeyl, dnes);
        if (!p) throw new Greshka(NYAMA.greshka);
        const { sled, rezultat, zapishi } = pravi(pred, p, dnes);
        this.#zapazi(pred, sled, () => { this.sql.exec('INSERT INTO klyuchove (klyuch, rezultat) VALUES (?, ?)', k, JSON.stringify(rezultat)); zapishi?.(); });
        await this.#prati();
        return rezultat;
      } catch (g) { return this.#otkaz(g); }
    });
  }
  #zapazi(pred, sled, oshte = () => {}) {
    this.ctx.storage.transactionSync(() => { this.sklad.zapishi(pred, sled); oshte(); });
    this.sklad.prieto?.(sled);
  }
  async #prati() {
    try { await this.sklad.prati(); await this.#pratiFaylove(); this.#neuspeshni = 0; } catch (g) {
      // Записът е приет и стои в опашката; прехвърля се, когато SharePoint отговори.
      console.error('Чака SharePoint:', g instanceof GreshkaGraph ? g.message : g?.stack);
      await this.#sabudi(Date.now() + Math.min(NAY_RYADKO, 30_000 * 2 ** this.#neuspeshni++));
    }
  }
  /** Будилникът е един: остава по-ранният час. */
  async #sabudi(koga) { const ima = await this.ctx.storage.getAlarm(); if (ima === null || ima > koga || ima < Date.now()) await this.ctx.storage.setAlarm(koga); }
  async alarm() { await this.#podred(() => this.#prati()); await this.#podred(() => this.#poChas()).catch((g) => console.error('Напомнянията чакат:', g?.message)); }

  // ---- модулите: сигнали, събрания, анкети, договори, деловодство
  #tayni() { const t = {}; for (const r of this.sql.exec('SELECT * FROM tayni').toArray()) (t[r.anketa] ??= [])[r.otgovor] = r.broy; return t; }
  #izgledM(x, p, nivo) {
    const sega = new Date();
    return izgledModuli(sastoyanieModuli(x.moduli ?? []), { portal: x.portal, kasa: sastoyanie(x.kasa), p, dnes: dnesVSofia(sega), sega, nivo, tayni: this.#tayni() });
  }
  async moduli(imeyl, nivo) { return this.#cheti(imeyl, (x, p) => ({ ...this.#izgledM(x, p, nivo), chakat: this.sklad.chakat() })); }

  /** Връща { n, izvestiya }. Известията са за Worker-а; в повторена заявка ги няма, за да не тръгнат пак. */
  async zapishiModul(imeyl, k, klyuch, nivo) {
    let izvestiya = [];
    const r = await this.#vednazh(imeyl, klyuch, (pred, p, dnes) => {
      const x = this.#noviyModul(pred, k, p, dnes, { nivo });
      izvestiya = x.izvestiya;
      return x;
    });
    if (!r.greshka) await this.#nasrochi();
    return r.greshka ? r : { ...r, es: izvestiya.length ? (await this.sklad.zaredi()).portal.es.ime : '', izvestiya };
  }
  /** Към запис се прикачат само файлове, които същият човек току-що е качил. Връща отбелязването им. */
  #prikachi(id, p) {
    for (const x of id) if (!this.sql.exec('SELECT 1 FROM faylove WHERE id = ? AND koy = ? AND prikachen = 0', x, p.id).toArray().length) throw new Greshka('Файлът не е качен докрай. Изберете го пак.');
    return () => { for (const x of id) this.sql.exec('UPDATE faylove SET prikachen = 1 WHERE id = ?', x); };
  }
  #noviyModul(pred, k, p, dnes, oshte = {}) {
    const { zapis: z, taen } = vModulite(pred, k, p, dnes, new Date(), { tayni: this.#tayni(), ...oshte });
    const sled = { ...pred, moduli: [...(pred.moduli ?? []), z] }, prikacheni = [...new Set([...faylovete(z.d), ...faylovete(z.dok)])];
    const otbelezhi = this.#prikachi(prikacheni, p), zapishi = () => {
      if (taen) this.sql.exec('INSERT INTO tayni VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET broy = broy + 1', taen.anketa, taen.otgovor);
      otbelezhi();
    };
    return { sled, zapishi, rezultat: { n: z.n }, izvestiya: vednaga(sastoyanieModuli(sled.moduli), z, pred.portal, dnes) };
  }
  /** Сигнал от стикер, без профил. Кодът на мястото е проверен тук, а броят опити от Worker-а. */
  signalOtGost(kod, k) {
    return this.#podred(async () => {
      try {
        const pred = await this.sklad.zaredi(), m = pred && this.#myasto(pred, kod);
        if (!m) return { status: 404, greshka: 'Този стикер вече не важи.' };
        const x = this.#noviyModul(pred, { tip: 'signal_nov', vid: 'povreda', opisanie: k.opisanie, myasto: m.id, gost: { ime: k.ime, telefon: k.telefon } }, GOST, dnesVSofia(), { gost: true });
        this.#zapazi(pred, x.sled, x.zapishi);
        await this.#prati();
        return { ok: true, nomer: x.sled.moduli.at(-1).dok.nomer, es: pred.portal.es.ime, izvestiya: x.izvestiya };
      } catch (g) { return this.#otkaz(g); }
    });
  }
  #myasto(x, kod) { return sastoyanieModuli(x.moduli ?? []).mesta.find((y) => y.kod === kod && !y.mahnato); }
  async stikar(kod) {
    try {
      const x = await this.sklad.zaredi(), m = x && this.#myasto(x, kod);
      return m ? { vhod: x.portal.es.ime, myasto: m.ime, chesti: m.chesti, otvoreni: sastoyanieModuli(x.moduli).signali.filter((y) => y.myasto === m.id && y.st !== 'reshen').length } : { status: 404, greshka: 'Този стикер вече не важи.' };
    } catch (g) { return this.#otkaz(g); }
  }
  /** Проверка на издаден документ по кода му: без имена. */
  async spravka(kod) {
    try {
      const x = await this.sklad.zaredi(), d = x && sastoyanieModuli(x.moduli ?? []).spravki.find((y) => y.kod === kod);
      return d ? { vhod: x.portal.es.ime, nomer: d.nomer, den: d.den, obekt: d.obektIme, suma: d.redove.reduce((s, r) => s + r.suma, 0), anuliran: Boolean(d.anuliran) } : { status: 404, greshka: 'Няма издаден документ с този код.' };
    } catch (g) { return this.#otkaz(g); }
  }

  // ---- прикачени файлове: първо тук, после в библиотеката на сайта
  async kachiFayl(imeyl, ime, danni, nivo) {
    return this.#cheti(imeyl, (_, p) => {
      const b = new Uint8Array(danni), vid = VIDOVE_FAYL.find(([, z]) => z.every((y, i) => b[i] === y))?.[0];
      if (!vid) throw new Greshka('Прикачват се PDF и снимки: JPG, PNG или WebP.');
      if (b.length > MAKS_FAYL) throw new Greshka('Файлът е над 5 MB.');
      const zaeto = this.sql.exec('SELECT coalesce(sum(razmer), 0) AS s FROM faylove').one().s;
      if (zaeto + b.length > MYASTO[nivo] * MB) throw new Greshka(`Мястото за файлове във Вашия план, ${MYASTO[nivo] / 1024} GB, е запълнено.`);
      if (this.sql.exec('SELECT count(*) AS n FROM faylove WHERE koy = ? AND prikachen = 0', p.id).one().n >= 20) throw new Greshka('Имате много качени файлове, които не са към запис. Опитайте утре.');
      const id = [...crypto.getRandomValues(new Uint8Array(16))].map((y) => 'abcdefghijkmnpqrstuvwxyz23456789'[y % 32]).join('');
      this.ctx.storage.transactionSync(() => {
        this.sql.exec('INSERT INTO faylove (id, ime, vid, razmer, koy, koga) VALUES (?, ?, ?, ?, ?, ?)', id, String(ime).trim().slice(0, 120) || 'Файл', vid, b.length, p.id, Date.now());
        for (let n = 0; n * PARCHE < b.length; n++) this.sql.exec('INSERT INTO parcheta VALUES (?, ?, ?)', id, n, b.slice(n * PARCHE, (n + 1) * PARCHE).buffer);
      });
      return { id, ime: String(ime).trim().slice(0, 120) || 'Файл' };
    });
  }
  async fayl(imeyl, id, nivo) {
    const r = await this.#cheti(imeyl, (x, p) => ({ vizhda: vizhdaFayl(this.#izgledM(x, p, nivo), id) }));
    if (r.greshka) return r;
    const [f] = r.vizhda ? this.sql.exec('SELECT id, ime, vid, prehvarlen FROM faylove WHERE id = ?', id).toArray() : [];
    if (!f) return { status: 404, greshka: 'Няма такъв файл.' };
    try { return { ime: f.ime, vid: f.vid, danni: f.prehvarlen ? await this.sklad.svaliFayl(f) : this.#danni(id) }; } catch (g) { return this.#otkaz(g); }
  }
  #danni(id) {
    const p = this.sql.exec('SELECT danni FROM parcheta WHERE fayl = ? ORDER BY n', id).toArray().map((r) => new Uint8Array(r.danni)), b = new Uint8Array(p.reduce((s, x) => s + x.length, 0));
    p.reduce((kade, x) => { b.set(x, kade); return kade + x.length; }, 0);
    return b.buffer;
  }
  async #pratiFaylove() {
    if (!this.sayt) return;
    for (const f of this.sql.exec('SELECT id, ime, vid FROM faylove WHERE prikachen = 1 AND prehvarlen = 0 LIMIT 5').toArray()) {
      await this.sklad.kachiFayl(f, this.#danni(f.id));
      this.ctx.storage.transactionSync(() => { this.sql.exec('UPDATE faylove SET prehvarlen = 1 WHERE id = ?', f.id); this.sql.exec('DELETE FROM parcheta WHERE fayl = ?', f.id); });
    }
  }

  // ---- напомнянията по час
  /** Номерът на входа идва от Worker-а: будилникът го няма откъде да вземе. */
  async zapomniId(id) { if (this.id !== id) { this.sql.exec("INSERT OR REPLACE INTO nastroyki VALUES ('id', ?)", id); this.id = id; await this.#nasrochi(); } }
  #idTuk() { return (this.id ??= this.sql.exec("SELECT stoynost FROM nastroyki WHERE ime = 'id'").toArray()[0]?.stoynost ?? null); }
  #prateno(klyuch) { return this.sql.exec('SELECT 1 FROM klyuchove WHERE klyuch = ?', `izv|${klyuch}`).toArray().length > 0; }
  async #planirano(x, nivo) {
    const sega = tochno(Date.now()), m = sastoyanieModuli(x.moduli ?? []);
    return { m, sega, r: razpredeli(poChas(m, sastoyanie(x.kasa), x.portal, sega, { avtomatichno: granitsa(nivo, 'avtomatichno') > 0 }), sega, (k) => this.#prateno(k)) };
  }
  async #nasrochi() {
    try {
      const x = await this.sklad.zaredi();
      if (!x || !this.#idTuk()) return;
      const { m, sega, r } = await this.#planirano(x, 'profesionalen'), sledvashto = [r.sledvashto, krayNaAnketa(m, sega)].filter(Boolean).sort()[0];
      if (r.sega.length || zaZatvaryane(m, sega).length) await this.#sabudi(Date.now() + 1000);
      else if (sledvashto) await this.#sabudi(mig(sledvashto) + 1000);
    } catch (g) { console.error('Следващото напомняне не е насрочено:', g?.message); }
  }
  async #poChas() {
    const id = this.#idTuk();
    let x = await this.sklad.zaredi();
    if (!x || !id) return;
    // Недоприкачените файлове се махат след ден.
    for (const { id: f } of this.sql.exec('SELECT id FROM faylove WHERE prikachen = 0 AND koga < ?', Date.now() - 86_400_000).toArray()) { this.sql.exec('DELETE FROM parcheta WHERE fayl = ?', f); this.sql.exec('DELETE FROM faylove WHERE id = ?', f); }
    const platforma = obekt(this.ctx.exports, 'Platforma', 'platforma'), nivo = await platforma.nivoNa(id);
    for (const anketa of zaZatvaryane(sastoyanieModuli(x.moduli ?? []), tochno(Date.now()))) {
      const n = this.#noviyModul(x, { tip: 'anketa_rezultat', id: anketa }, SISTEMA, dnesVSofia(), { nivo, sistema: true });
      this.#zapazi(x, n.sled, n.zapishi);
      await razprati(this.env, this.ctx.exports, { id, es: x.portal.es.ime, hora: x.portal.hora }, n.izvestiya);
      x = n.sled;
    }
    await this.#prati();
    const { r } = await this.#planirano(x, nivo);
    for (const i of (await platforma.mozheDaZapisva(id)) ? r.sega : []) {
      if (!(await razprati(this.env, this.ctx.exports, { id, es: x.portal.es.ime, hora: x.portal.hora }, [i]))) { await this.#sabudi(Date.now() + 30 * 60_000); return; }
      this.sql.exec('INSERT OR IGNORE INTO klyuchove (klyuch, rezultat) VALUES (?, ?)', `izv|${i.klyuch}`, 'true');
    }
    await this.#nasrochi();
  }

  // ---- за Worker-а
  async koy(imeyl) {
    return this.#cheti(imeyl, ({ portal: s }, p, dnes) => ({ ime: p.ime, vhod: s.es.ime, roli: roliNa(s, p.id, dnes), kasa: rolyaVKasata(s, p.id, dnes), kani: moga(s, p.id, 'hora.kani', { dnes }) }));
  }
  /** Редът на входа в общото табло; само за този, който го управлява. */
  async obobshteno(imeyl) {
    return this.#cheti(imeyl, (x, p, dnes) => (moga(x.portal, p.id, 'organi.zapishi', { dnes }) ? { vhod: x.portal.es.ime, ...obobshteno({ portal: x.portal, kasa: sastoyanie(x.kasa), m: sastoyanieModuli(x.moduli ?? []), p, dnes }) } : NYAMA));
  }
  /** Имейлите по номер на човек, за известията. */
  async horata() { return (await this.sklad.zaredi())?.portal.hora ?? []; }
  async imeyli() { return (await this.sklad.zaredi())?.portal.hora.map((x) => x.imeyl).filter(Boolean) ?? []; }

  /** Данните на един човек, за справката по искане за лични данни. */
  async lichniDanni(imeyl) { try { const x = await this.sklad.zaredi(); return x && vavVhoda(x, imeyl); } catch (g) { return this.#otkaz(g); } }

  /** Имейлите на тези, които управляват сега: за заявките и абонамента. */
  async upraviteli() {
    try {
      const s = (await this.sklad.zaredi())?.portal, i = s && posledenIzbor(s, 'upravlenie');
      return i ? i.chlenove.filter((c) => c.imeyl && (i.vid !== 'savet' || c.predsedatel)).map((c) => c.imeyl) : [];
    } catch (g) { this.#otkaz(g); return []; }
  }
  /** Данните за нова покана по номера на достъпа. */
  async pokana(imeyl, vrazka) {
    return this.#cheti(imeyl, ({ portal: s }, p, dnes) => {
      if (!moga(s, p.id, 'hora.kani', { dnes })) return NYAMA;
      const x = s.vrazki.find((y) => y.id === vrazka && y.obekt !== null && (y.do == null || y.do >= dnes)), c = x && s.hora.find((y) => y.id === x.potrebitel);
      return c && !c.imeyl ? { status: 422, greshka: 'Човекът е без имейл. Добавете го от „Хора и достъп“.' } : c ? { imeyl: c.imeyl, ime: c.ime, es: s.es.ime, adres: s.es.adres, obekt: s.obekti.find((o) => o.id === x.obekt).ime, rolya: x.rolya } : { status: 404, greshka: 'Няма такъв достъп.' };
    });
  }

  /** Хората с достъп сега: по един ред с първия им обект, за покани и за състоянието на профила. */
  async hora(imeyl) {
    return this.#cheti(imeyl, ({ portal: s }, p, dnes) => {
      if (!moga(s, p.id, 'hora.kani', { dnes })) return NYAMA;
      const sega = s.vrazki.filter((x) => x.obekt !== null && (x.do == null || x.do >= dnes));
      return { hora: s.hora.filter((x) => x.imeyl).map((x) => { const v = sega.find((y) => y.potrebitel === x.id); return { id: x.id, imeyl: x.imeyl, vrazka: v?.id ?? null }; }) };
    });
  }

  async portal(imeyl) {
    return this.#cheti(imeyl, (x, p, dnes) => ({ ...izgledPortal(x.portal, p.id, dnes, sastoyanie(x.kasa)), chakat: this.sklad.chakat() }));
  }
  /** Публикуван отчет, за всеки с достъп до входа. */
  async otchet(imeyl, period) {
    return this.#cheti(imeyl, (x) => {
      const o = publikuvanOtchet(x.kasa, sastoyanie(x.kasa), period);
      return o ? { es: { ime: x.portal.es.ime, adres: x.portal.es.adres }, ...o } : { status: 404, greshka: 'Отчетът за този месец не е публикуван.' };
    });
  }
  async kasa(imeyl) {
    return this.#cheti(imeyl, ({ portal: s, kasa }, p, dnes) => {
      const rolya = rolyaVKasata(s, p.id, dnes);
      return rolya ? { rolya, ...(rolya === 'pomoshtnik' && { mozhe: zapisiNaPomoshtnika(s, p.id, dnes) }), dnevnik: kasa, poshta: PISHAT.includes(rolya) ? broyPoshta(s, dnes) : {}, chakat: this.sklad.chakat() } : { status: 403, greshka: 'Касата е за касиера, домоуправителя и контрольора.' };
    });
  }

  /** Какво да пише в писмата. Имейлите стигат само до Worker-а, не и до екрана. */
  async pismaZaDalg(imeyl, koi) {
    return this.#cheti(imeyl, ({ portal: s, kasa }, p, dnes) => (PISHAT.includes(rolyaVKasata(s, p.id, dnes)) ? pismaZaDalg(s, sastoyanie(kasa), koi, dnes) : NYAMA));
  }
  async pismoKvitantsiya(imeyl, nomer) {
    return this.#cheti(imeyl, ({ portal: s, kasa }, p, dnes) => (PISHAT.includes(rolyaVKasata(s, p.id, dnes)) ? pismoKvitantsiya(s, sastoyanie(kasa), nomer, dnes) ?? { status: 404, greshka: 'Няма такава квитанция.' } : NYAMA));
  }
  /** Сутринта след падежа, ако домоуправителят го е включил. По едно писмо за човек и падеж; ако ден се пропусне, тръгва до седмица. */
  async napomniDnes(id) {
    const x = await this.sklad.zaredi(), k = x && sastoyanie(x.kasa), dnes = dnesVSofia();
    if (!k?.napomnyaniya) return 0;
    const ot = new Date(Date.parse(dnes) - DNI_NAZAD * 86_400_000).toISOString().slice(0, 10), r = pismaZaDalg(x.portal, k, { prosrocheni: true, ot }, dnes);
    let prateni = 0;
    for (const c of r.hora) {
      const klyuch = `napomnyane|${c.imeyl}|${c.obekti.map((o) => `${o.id}:${o.padezh}`).join(',')}`;
      if (prateni === NA_DEN) break;
      if (this.sql.exec('SELECT 1 FROM klyuchove WHERE klyuch = ?', klyuch).toArray().length) continue;
      if (!(await pisma.zaDalg(this.env, c, { ...r, id }))) break; // пощата не работи, утре пак
      this.sql.exec('INSERT OR IGNORE INTO klyuchove (klyuch, rezultat) VALUES (?, ?)', klyuch, 'true');
      prateni++;
    }
    return prateni;
  }

  /** Декларацията и отчетът влизат и в деловодството, в същия запис. */
  #sDokument(sled, k, p, dnes) {
    const d = dokumentOt(sled.portal, k);
    if (!d) return { sled };
    const { zapis } = vModulite(sled, d, p, dnes, new Date(), { sistema: true });
    return { sled: { ...sled, moduli: [...(sled.moduli ?? []), zapis] }, zapishi: this.#prikachi(faylovete(zapis.dok), p) };
  }
  zapishiPortal(imeyl, k, klyuch, nivo = 'profesionalen') {
    return this.#vednazh(imeyl, klyuch, (pred, p, dnes) => {
      if (k?.tip === 'pomoshtnik') {
        const drugi = new Set(pred.portal.vrazki.filter((x) => x.rolya === 'pomoshtnik' && deystva(x, dnes) && x.potrebitel !== k.potrebitel).map((x) => x.potrebitel)).size;
        if (drugi >= granitsa(nivo, 'pomoshtnitsi')) throw new Greshka(otkazZa('pomoshtnitsi', drugi + 1));
      }
      return { ...this.#sDokument({ ...pred, ...vPortala(pred, k, p, dnes) }, k, p, dnes), rezultat: { ok: true } };
    });
  }
  async zapishiKasa(imeyl, k, klyuch, ot) {
    let izvestiya = [];
    const r = await this.#vednazh(imeyl, klyuch, (pred, p, dnes) => {
      const z = vKasata(pred, k, p, dnes);
      izvestiya = otKasata(z, pred.portal, dnes);
      return { ...this.#sDokument({ ...pred, kasa: [...pred.kasa, z] }, k, p, dnes), rezultat: { n: z.n } }; // само номер: личните данни са в склада
    });
    if (r.greshka) return r;
    return this.#cheti(imeyl, ({ kasa, portal }) => ({ zapis: kasa[r.n - 1], novi: kasa.slice(ot), chakat: this.sklad.chakat(), es: portal.es.ime, izvestiya }));
  }

  /** Какво вижда платформата за входа, когато е започнат от скрипта. */
  async zaPlatformata() {
    const { portal: s } = await this.sklad.zaredi(), c = posledenIzbor(s, 'upravlenie').chlenove;
    const glaven = c.find((x) => x.predsedatel) ?? c[0];
    return { ime: s.es.ime, adres: s.es.adres, identifikator: s.es.identifikator, obekti: s.obekti.length, upravitel: glaven.ime, podal: glaven.imeyl };
  }

  // ---- начало на вход
  /** Входът от регистрация започва тук и се прехвърля в SharePoint, щом има сайт за него. */
  zapochni(danni) {
    return this.#podred(async () => {
      try {
        if (await this.sklad.zaredi()) throw new Greshka('Този вход вече е започнат.');
        this.#zapazi(null, otDanni(danni, dnesVSofia()));
        return { ok: true };
      } catch (g) { return this.#otkaz(g); }
    });
  }
  /** Свързва сайта. Ако в него вече има вход, той се отваря; иначе започва от данните. */
  svarzhi(sayt, danni, { samoPrazen = false } = {}) {
    return this.#podred(async () => {
      try {
        if (this.sayt && this.sayt !== sayt) throw new Greshka('Този вход вече е свързан с друг сайт.');
        const sklad = new SharePoint(this.ctx.storage, this.env, sayt);
        const ima = await sklad.zaredi();
        if (ima && samoPrazen && this.sayt !== sayt) throw new Greshka('В този сайт вече има друг вход.');
        const tuk = this.sayt ? null : await this.sklad.zaredi();
        const sled = ima ? null : tuk && danni !== 'primer' ? tuk : danni === 'primer' ? primeren() : otDanni(danni, dnesVSofia());
        this.ctx.storage.transactionSync(() => {
          if (!this.sayt) this.sklad.iztriy();
          this.sql.exec("INSERT OR REPLACE INTO nastroyki VALUES ('sayt', ?)", sayt);
          if (sled) sklad.zapishi(null, sled);
        });
        this.sayt = sayt;
        this.sklad = sklad;
        if (sled) { sklad.prieto(sled); await this.#prati(); }
        return { ok: true, nov: Boolean(sled), chakat: sklad.chakat() };
      } catch (g) {
        const r = this.#otkaz(g);
        return g instanceof GreshkaGraph ? { ...r, greshka: g.message } : r; // това го чете само администраторът
      }
    });
  }
  /** Само за примерния вход, докато е локален. */
  nachalo() {
    return this.#podred(async () => {
      if (!this.env.PRIMER) return NYAMA;
      if (this.sayt) return { status: 422, greshka: 'Примерът е в SharePoint. Там записи не се трият.' };
      this.ctx.storage.transactionSync(() => {
        this.sklad.iztriy();
        for (const t of ['klyuchove', 'tayni', 'faylove', 'parcheta']) this.sql.exec(`DELETE FROM ${t}`);
        this.sklad.zapishi(null, primeren());
      });
      return { ok: true };
    });
  }
}
