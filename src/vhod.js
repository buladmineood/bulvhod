// Един вход = един Durable Object. Всички промени минават оттук една по една,
// затова поредните номера на квитанциите не могат да се повторят.
import { DurableObject } from 'cloudflare:workers';
import { sastoyanie, Greshka as GreshkaKasa } from '../public/kasa/src/dnevnik.js';
import { dnesVSofia } from '../public/kasa/src/dati.js';
import { primer as primerKasa } from '../public/kasa/src/primer.js';
import { roliNa, Greshka } from '../public/portal/src/portal.js';
import { primer as primerPortal } from '../public/portal/src/primer.js';
import { posledenIzbor } from '../public/portal/src/organi.js';
import { moga } from '../public/portal/src/prava.js';
import { imaDostap, izgledPortal, rolyaVKasata, publikuvanOtchet, zapisiNaPomoshtnika } from '../public/portal/src/izgled.js';
import { vPortala, vKasata } from '../public/portal/src/zapis.js';
import { broyPoshta, pismaZaDalg, pismoKvitantsiya } from '../public/portal/src/poshta.js';
import * as pisma from './pisma.js';
import { otDanni } from './start.js';
import { Lokalen } from './sklad/lokalen.js';
import { SharePoint } from './sklad/sharepoint.js';
import { GreshkaGraph } from './sklad/graph.js';

const NYAMA = { status: 403, greshka: 'Нямате достъп до този вход.' };
const NE_OTGOVARYA = { status: 503, greshka: 'Данните на входа временно не са достъпни. Опитайте след минута.' };
const NAY_RYADKO = 60 * 60_000;
const DNI_NAZAD = 7, NA_DEN = 30; // дневните напомняния: колко стар падеж и колко писма наведнъж
const PISHAT = ['kasier', 'domoupravitel'];

export class Vhod extends DurableObject {
  #red = Promise.resolve();
  #neuspeshni = 0;
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS klyuchove (klyuch TEXT PRIMARY KEY, rezultat TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS nastroyki (ime TEXT PRIMARY KEY, stoynost TEXT NOT NULL);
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
        const { sled, rezultat } = pravi(pred, p, dnes);
        this.#zapazi(pred, sled, () => this.sql.exec('INSERT INTO klyuchove (klyuch, rezultat) VALUES (?, ?)', k, JSON.stringify(rezultat)));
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
    try { await this.sklad.prati(); this.#neuspeshni = 0; } catch (g) {
      // Записът е приет и стои в опашката; прехвърля се, когато SharePoint отговори.
      console.error('Чака SharePoint:', g instanceof GreshkaGraph ? g.message : g?.stack);
      await this.ctx.storage.setAlarm(Date.now() + Math.min(NAY_RYADKO, 30_000 * 2 ** this.#neuspeshni++));
    }
  }
  async alarm() { await this.#podred(() => this.#prati()); }

  // ---- за Worker-а
  async koy(imeyl) {
    return this.#cheti(imeyl, ({ portal: s }, p, dnes) => ({ ime: p.ime, vhod: s.es.ime, roli: roliNa(s, p.id, dnes), kasa: rolyaVKasata(s, p.id, dnes), kani: moga(s, p.id, 'hora.kani', { dnes }) }));
  }
  async imeyli() { return (await this.sklad.zaredi())?.portal.hora.map((x) => x.imeyl) ?? []; }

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
      return c ? { imeyl: c.imeyl, ime: c.ime, es: s.es.ime, adres: s.es.adres, obekt: s.obekti.find((o) => o.id === x.obekt).ime, rolya: x.rolya } : { status: 404, greshka: 'Няма такъв достъп.' };
    });
  }

  /** Хората с достъп сега: по един ред с първия им обект, за покани и за състоянието на профила. */
  async hora(imeyl) {
    return this.#cheti(imeyl, ({ portal: s }, p, dnes) => {
      if (!moga(s, p.id, 'hora.kani', { dnes })) return NYAMA;
      const sega = s.vrazki.filter((x) => x.obekt !== null && (x.do == null || x.do >= dnes));
      return { hora: s.hora.map((x) => { const v = sega.find((y) => y.potrebitel === x.id); return { id: x.id, imeyl: x.imeyl, vrazka: v?.id ?? null }; }) };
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

  zapishiPortal(imeyl, k, klyuch) {
    return this.#vednazh(imeyl, klyuch, (pred, p, dnes) => ({ sled: vPortala(pred, k, p, dnes), rezultat: { ok: true } }));
  }
  async zapishiKasa(imeyl, k, klyuch, ot) {
    const r = await this.#vednazh(imeyl, klyuch, (pred, p, dnes) => {
      const z = vKasata(pred, k, p, dnes);
      return { sled: { ...pred, kasa: [...pred.kasa, z] }, rezultat: { n: z.n } }; // само номер: личните данни са в склада
    });
    if (r.greshka) return r;
    return this.#cheti(imeyl, ({ kasa }) => ({ zapis: kasa[r.n - 1], novi: kasa.slice(ot), chakat: this.sklad.chakat() }));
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
        const sled = ima ? null : tuk && danni !== 'primer' ? tuk : danni === 'primer' ? { portal: primerPortal(), kasa: primerKasa() } : otDanni(danni, dnesVSofia());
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
        this.sql.exec('DELETE FROM klyuchove');
        this.sklad.zapishi(null, { portal: primerPortal(), kasa: primerKasa() });
      });
      return { ok: true };
    });
  }
}
