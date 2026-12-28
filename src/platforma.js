// Всички етажни собствености в платформата: регистрация, сайтове, заявки за достъп и абонамент.
// Данните на самия вход са в Vhod; тук е само това, което трябва, за да се намери и таксува.
import { DurableObject } from 'cloudflare:workers';
import { dnesVSofia, pokazhiData } from '../public/kasa/src/dati.js';
import { format } from '../public/kasa/src/pari.js';
import { Greshka as GreshkaAbonament, nivoNa, pozvoleno, sastoyanie, sastoyanieNa, sazday, uvedomleniya, zaIzdavane } from '../public/abonament/src/abonament.js';
import { Greshka, iska, tekst } from '../public/portal/src/greshka.js';
import { dokumenti } from './cloud.js';
import { otDanni } from './start.js';
import * as pisma from './pisma.js';
import { obekt } from './obekti.js';
import { Graph } from './sklad/graph.js';
import { stapka } from './sklad/nov-sayt.js';
import { srok, rabotni } from '../public/obshto/rabotno.js';
import { VIDOVE as VIDOVE_ZAPITVANE } from '../public/obshto/zapitvaniya.js';

const REGISTRATSII = 3, ZAYAVKI = 10;
const V_CLOUD_NAVEDNAZH = 40; // останалите документи тръгват при следващия запис или на другия ден
const PROVERKA = 10_000, NAY_RYADKO = 60 * 60_000; // колко често се следи новият сайт
const mesets = (d) => new Date(Date.parse(d) - 30 * 86_400_000).toISOString().slice(0, 10);
const zaTarsene = (t) => t.toLowerCase().replace(/[„“"'.,№]/g, ' ').replace(/\s+/g, ' ').trim();
const noviyatId = () => `es-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')}`;
const KAKVO = { iskane: 'издаде фактура', plateno: 'отбеляза плащане', storno: 'върна плащане', kreditno: 'издаде кредитно известие', proben: 'удължи пробния период', podarak: 'подари месеци', uslovie: 'смени условието за цената', kupuvach: 'поправи данните за фактурата', obekti: 'смени броя обекти', plan: 'смени начина на плащане', nivo: 'смени плана', prekrati: 'спря подновяването', vazobnovi: 'пусна подновяването', nastroyki: 'смени цените и сроковете', firma: 'смени данните на фирмата' };
const otkaz = (g) => {
  if (g instanceof Greshka || g instanceof GreshkaAbonament) return { status: 422, greshka: g.message };
  console.error('Платформа:', g?.stack);
  return { status: 400, greshka: 'Данните са непълни. Презаредете страницата и опитайте пак.' };
};

export class Platforma extends DurableObject {
  #red = Promise.resolve();
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS es (id TEXT PRIMARY KEY, ime TEXT NOT NULL, adres TEXT NOT NULL, tarsene TEXT NOT NULL, identifikator TEXT NOT NULL, upravitel TEXT NOT NULL, podal TEXT NOT NULL, st TEXT NOT NULL, sayt TEXT, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS saytove (es TEXT PRIMARY KEY, url TEXT NOT NULL, stapka TEXT, koga INTEGER NOT NULL DEFAULT 0, neuspeshni INTEGER NOT NULL DEFAULT 0, greshka TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS zayavki (id INTEGER PRIMARY KEY AUTOINCREMENT, es TEXT NOT NULL, imeyl TEXT NOT NULL, ime TEXT NOT NULL, obekt TEXT NOT NULL, rolya TEXT NOT NULL, belezhka TEXT NOT NULL, st TEXT NOT NULL, prichina TEXT NOT NULL DEFAULT '', data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS abonament (n INTEGER PRIMARY KEY, zapis TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS cloud (klyuch TEXT PRIMARY KEY, zapisano TEXT, greshka TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS pisma (klyuch TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS belezhki (n INTEGER PRIMARY KEY AUTOINCREMENT, es TEXT NOT NULL, koga TEXT NOT NULL, koy TEXT NOT NULL, tekst TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS zapitvaniya (n INTEGER PRIMARY KEY AUTOINCREMENT, es TEXT, imeyl TEXT NOT NULL, ime TEXT NOT NULL, vid TEXT NOT NULL, zaglavie TEXT NOT NULL, kade TEXT NOT NULL, st TEXT NOT NULL, poel TEXT, koga INTEGER NOT NULL, srok INTEGER NOT NULL, parvi INTEGER, resheno INTEGER, dostapDo TEXT);
      CREATE TABLE IF NOT EXISTS otgovori (n INTEGER PRIMARY KEY AUTOINCREMENT, zapitvane INTEGER NOT NULL, koga INTEGER NOT NULL, koy TEXT NOT NULL, ekip INTEGER NOT NULL, tekst TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS zhurnal (n INTEGER PRIMARY KEY AUTOINCREMENT, koga TEXT NOT NULL, koy TEXT NOT NULL, kakvo TEXT NOT NULL, es TEXT);
    `);
  }
  #vsichki(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  #podred(f) { const r = this.#red.then(f); this.#red = r.catch(() => {}); return r; }
  zhurnal(koy, kakvo, es = null) { this.sql.exec('INSERT INTO zhurnal (koga, koy, kakvo, es) VALUES (?, ?, ?, ?)', new Date().toISOString(), koy, kakvo, es); }
  /** true само първия път. Пази от повторно писмо при повторена заявка. */
  vednazh(klyuch) { return this.#vsichki('INSERT OR IGNORE INTO pisma VALUES (?, ?) RETURNING 1 AS x', klyuch, dnesVSofia()).length > 0; }

  // ---- етажните собствености
  /** Входът тръгва веднага, с пробен период. Одобрение не се чака. */
  registrirai(imeyl, k) {
    return this.#podred(async () => {
      try {
        const dnes = dnesVSofia(), danni = structuredClone(k.danni);
        const upravlenie = danni?.izbori?.find((i) => i.organ === 'upravlenie');
        const glaven = upravlenie?.vid === 'savet' ? upravlenie.chlenove?.find((c) => c.predsedatel) : upravlenie?.chlenove?.[0];
        iska(glaven, 'Въведете кой управлява входа.');
        glaven.imeyl = imeyl; // регистрира се само от свое име
        iska(k.saglasen === true, 'Потвърдете, че сте избрани да управлявате този вход.');
        iska(k.usloviya === true && k.dogovor === true, 'Приемете условията и договора за личните данни от името на етажната собственост.');
        const { portal } = otDanni(danni, dnes), { es } = portal;
        for (const x of ['ime', 'adres']) tekst(es[x], 'Въведете име и адрес на етажната собственост.');
        iska(es.ime.length <= 120 && es.adres.length <= 200, 'Името или адресът е твърде дълъг.');
        iska(this.#vsichki('SELECT 1 FROM es WHERE podal = ? AND data > ?', imeyl, mesets(dnes)).length < REGISTRATSII, `От един профил се регистрират до ${REGISTRATSII} етажни собствености на месец. За повече пишете на БУЛАДМИН.`);
        const veche = this.#vsichki("SELECT ime FROM es WHERE st = 'aktivna' AND (tarsene = ? OR (identifikator <> '' AND identifikator = ? AND ime = ?))", zaTarsene(`${es.ime} ${es.adres}`), es.identifikator, es.ime)[0];
        iska(!veche, 'Тази етажна собственост вече е регистрирана. Намерете я от профила си и поискайте достъп. Ако не я е регистрирал домоуправителят, пишете на БУЛАДМИН.');

        const id = noviyatId();
        const abonament = this.#noviyat({ tip: 'vhod', vhod: id, ime: es.ime, eik: String(k.eik ?? '').trim(), adres: es.adres, mol: glaven.ime, obekti: portal.obekti.length, plan: k.plan, nivo: k.nivo ?? 'osnoven' }, { rolya: 'buladmin', koy: 'Регистрация', dnes });
        const v = obekt(this.ctx.exports, 'Vhod', id), r = await v.zapochni(danni);
        if (r.greshka) return r;
        const registar = obekt(this.ctx.exports, 'Registar', 'registar');
        await registar.obnovi(id, await v.imeyli());
        await registar.priemi(imeyl, ['usloviya', 'dogovor'], id);
        this.ctx.storage.transactionSync(() => {
          this.sql.exec("INSERT INTO es VALUES (?, ?, ?, ?, ?, ?, ?, 'aktivna', NULL, ?)", id, es.ime, es.adres, zaTarsene(`${es.ime} ${es.adres}`), es.identifikator, glaven.ime, imeyl, dnes);
          this.sql.exec('INSERT INTO saytove (es, url) VALUES (?, ?)', id, `https://${this.env.SP_DOMEYN}/sites/bulvhod-${id}`);
          this.#dobavi(abonament);
          this.zhurnal(imeyl, 'Регистрация', id);
        });
        await this.ctx.storage.setAlarm(Date.now() + 100);
        return { ok: true, id, ime: es.ime, adres: es.adres, probenDo: abonament.probenDo };
      } catch (g) { return otkaz(g); }
    });
  }
  /** Вход, започнат със скрипта за администратора. */
  dobaviEs({ id, ime, adres, identifikator, upravitel, podal, obekti, sayt }) {
    if (this.#vsichki('SELECT 1 FROM es WHERE id = ?', id).length) return;
    const dnes = dnesVSofia(), a = this.#noviyat({ tip: 'vhod', vhod: id, ime, adres, mol: upravitel, obekti, plan: 'mesechen', nivo: 'osnoven' }, { rolya: 'buladmin', koy: 'Скрипт', dnes });
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO es VALUES (?, ?, ?, ?, ?, ?, ?, 'aktivna', ?, ?)", id, ime, adres, zaTarsene(`${ime} ${adres}`), identifikator, upravitel, podal, sayt, dnes);
      this.#dobavi(a);
    });
  }
  /** Само това, по което човек познава сградата си. */
  tarsi(q) {
    const dumi = zaTarsene(String(q ?? '')).split(' ').filter(Boolean).slice(0, 6);
    if (dumi.join('').length < 3) return [];
    return this.#vsichki(`SELECT id, ime, adres, upravitel FROM es WHERE st = 'aktivna'${' AND instr(tarsene, ?) > 0'.repeat(dumi.length)} ORDER BY ime LIMIT 20`, ...dumi);
  }
  spryana(id) { return this.#vsichki("SELECT 1 FROM es WHERE id = ? AND st = 'spryana'", id).length > 0; }
  smeniSt(id, st, koy) {
    if (!this.#vsichki('UPDATE es SET st = ? WHERE id = ? RETURNING id', st, id).length) return { status: 404, greshka: 'Няма такава етажна собственост.' };
    this.zhurnal(koy, st === 'spryana' ? 'Спря достъпа' : 'Пусна достъпа', id);
    return { ok: true };
  }

  // ---- сайтовете в SharePoint
  /**
   * Прави отделен сайт за всеки нов вход и прехвърля данните му там. Дотогава входът работи от Durable Object.
   * Един вход на събуждане; нови регистрации не чакат Microsoft.
   */
  async alarm() {
    if (!this.env.SAYTOVE) return;
    const sega = Date.now();
    const x = this.#vsichki('SELECT s.*, e.ime FROM saytove s JOIN es e ON e.id = s.es WHERE e.sayt IS NULL AND s.koga <= ? ORDER BY s.koga, s.es LIMIT 1', sega)[0];
    if (x) {
      const pred = x.stapka && JSON.parse(x.stapka);
      try {
        if (!this.env.SP_DOMEYN || !this.env.SP_SOBSTVENIK) throw new Error('липсват SP_DOMEYN и SP_SOBSTVENIK');
        this.graph ??= new Graph(this.env);
        const s = await stapka(this.graph, { url: x.url, ime: `БулВход, ${x.ime}`, sobstvenik: this.env.SP_SOBSTVENIK }, pred, sega);
        if (s.sayt) {
          const r = await obekt(this.ctx.exports, 'Vhod', x.es).svarzhi(s.sayt, null, { samoPrazen: true });
          if (r.greshka) throw new Error(r.greshka);
          await obekt(this.ctx.exports, 'Registar', 'registar').zapishiSayt(x.es, s.sayt);
          this.sql.exec('UPDATE es SET sayt = ? WHERE id = ?', s.sayt, x.es);
          this.sql.exec("UPDATE saytove SET stapka = NULL, greshka = '' WHERE es = ?", x.es);
        } else this.sql.exec("UPDATE saytove SET stapka = ?, koga = ?, neuspeshni = 0, greshka = '' WHERE es = ?", JSON.stringify(s), sega + PROVERKA, x.es);
      } catch (g) {
        console.error('Сайт за', x.es, g?.message);
        this.sql.exec('UPDATE saytove SET stapka = ?, koga = ?, neuspeshni = neuspeshni + 1, greshka = ? WHERE es = ?', g?.otnachalo ? null : x.stapka, sega + Math.min(NAY_RYADKO, 30_000 * 2 ** x.neuspeshni), String(g?.message).slice(0, 300), x.es);
      }
    }
    const { koga } = this.#vsichki('SELECT min(s.koga) AS koga FROM saytove s JOIN es e ON e.id = s.es WHERE e.sayt IS NULL')[0];
    if (koga !== null) await this.ctx.storage.setAlarm(Math.max(Date.now() + 100, koga));
  }
  /** От панела: опитва пак веднага, например след поправено право. */
  async opitaySayt(id) {
    this.sql.exec('UPDATE saytove SET koga = 0, neuspeshni = 0 WHERE es = ?', id);
    await this.ctx.storage.setAlarm(Date.now() + 100);
    return { ok: true };
  }

  // ---- заявки от собственици
  zayavi(imeyl, k) {
    try {
      const es = this.#vsichki("SELECT id, ime FROM es WHERE id = ? AND st = 'aktivna'", String(k.es ?? ''))[0];
      iska(es, 'Изберете етажната собственост от списъка.');
      const x = { ime: tekst(k.ime, 'Въведете трите си имена.').slice(0, 120), obekt: tekst(k.obekt, 'Въведете обекта, например „Ап. 7“.').slice(0, 60), belezhka: String(k.belezhka ?? '').trim().slice(0, 500) };
      iska(['sobstvenik', 'polzvatel'].includes(k.rolya), 'Изберете собственик или ползвател.');
      const chakat = this.#vsichki("SELECT es, obekt FROM zayavki WHERE imeyl = ? AND st = 'chaka'", imeyl);
      iska(!chakat.some((z) => z.es === es.id && zaTarsene(z.obekt) === zaTarsene(x.obekt)), 'Вече сте изпратили заявка за този обект. Домоуправителят трябва да я разгледа.');
      iska(chakat.length < ZAYAVKI, 'Имате твърде много чакащи заявки.');
      this.sql.exec("INSERT INTO zayavki (es, imeyl, ime, obekt, rolya, belezhka, st, data) VALUES (?, ?, ?, ?, ?, ?, 'chaka', ?)", es.id, imeyl, x.ime, x.obekt, k.rolya, x.belezhka, dnesVSofia());
      return { ok: true, es: es.ime, id: es.id, ime: x.ime, obekt: x.obekt };
    } catch (g) { return otkaz(g); }
  }
  moite(imeyl) { return this.#vsichki("SELECT z.id, z.obekt, z.st, z.prichina, z.data, e.ime AS es FROM zayavki z JOIN es e ON e.id = z.es WHERE z.imeyl = ? AND z.st <> 'prieta' ORDER BY z.id DESC LIMIT 20", imeyl); }
  zayavki(es) { return this.#vsichki("SELECT id, imeyl, ime, obekt, rolya, belezhka, data FROM zayavki WHERE es = ? AND st = 'chaka' ORDER BY id", es); }
  /** Приема се само заявката на човека, който е получил достъпа. */
  prieta(es, id, imeyl) { this.sql.exec("UPDATE zayavki SET st = 'prieta' WHERE es = ? AND id = ? AND imeyl = ? AND st = 'chaka'", es, Number(id), imeyl); }
  otkazhiZayavka(es, id, prichina) {
    try {
      const p = tekst(prichina, 'Напишете причина. Човекът ще я види.').slice(0, 500);
      const z = this.#vsichki("UPDATE zayavki SET st = 'otkazana', prichina = ? WHERE es = ? AND id = ? AND st = 'chaka' RETURNING imeyl, obekt", p, es, Number(id))[0];
      iska(z, 'Тази заявка вече не чака.');
      return { ok: true, ...z, prichina: p, es: this.#vsichki('SELECT ime FROM es WHERE id = ?', es)[0]?.ime ?? '' };
    } catch (g) { return otkaz(g); }
  }

  // ---- абонаментът
  #dnevnik() { return this.#vsichki('SELECT zapis FROM abonament ORDER BY n').map((r) => JSON.parse(r.zapis)); }
  #noviyat(k, o) { return sazday(this.#dnevnik(), k, { vhod: null, ...o }); }
  #dobavi(z) { this.sql.exec('INSERT INTO abonament VALUES (?, ?)', z.n, JSON.stringify(z)); }
  /** Записите са един след друг: докато Cloud дава номер, друг запис не бива да влезе по средата. */
  abonamentZapis(k, { rolya, koy, vhod = null }) {
    return this.#podred(async () => {
      try {
        let z = this.#noviyat(k, { rolya, koy, vhod, dnes: dnesVSofia() });
        const izdava = ['iskane', 'kreditno'].includes(z.tip);
        if (izdava && this.env.CLOUD) z = await this.#sNomerOtCloud(z);
        this.#dobavi(z);
        if (rolya === 'buladmin') this.zhurnal(koy, `Абонамент: ${KAKVO[z.tip] ?? z.tip}`, z.vhod ?? sastoyanie(this.#dnevnik()).iskaniya.get(z.iskane)?.vhod ?? null);
        if (['plateno', 'storno'].includes(z.tip)) this.ctx.waitUntil(this.podredi());
        return { ok: true, zapis: z.n, dnevnik: rolya === 'buladmin' ? this.#dnevnik() : this.abonamentNa(vhod) };
      } catch (g) { return otkaz(g); }
    });
  }

  // ---- фактурите в Cloud (cloud.buladmin.eu), в профила на БУЛАДМИН
  /**
   * Фактурата първо влиза в Cloud и взима номер от общата поредица на фирмата, после се записва тук.
   * Ако Cloud не отговори, не се издава нищо. Повторният опит намира същия документ по ключа му и пази номера.
   */
  async #sNomerOtCloud(z) {
    await this.#vCloud(); // по-старите документи първо, за да са в поредицата
    const dnevnik = this.#dnevnik(), predi = dokumenti(sastoyanie(dnevnik));
    const nov = (x) => [...dokumenti(sastoyanie([...dnevnik, x])).values()].find((d) => !predi.has(d.klyuch));
    const d = nov(z);
    let r;
    try { r = await this.env.CLOUD.zapishi({ ...d, nomer: null, nayMalko: d.nomer }); } catch (g) {
      console.error('Cloud:', g?.message);
      throw new Greshka('Cloud не отговаря, затова документът не е издаден. Опитайте пак след няколко минути.');
    }
    iska(!r.greshka, `Документът не е издаден. Отговорът от Cloud: ${r.greshka}`);
    const gotov = z.tip === 'kreditno' ? { ...z, nomer: r.nomer } : { ...z, faktura: { ...z.faktura, nomer: r.nomer } };
    this.#otbelezhi(nov(gotov));
    return gotov;
  }
  #otbelezhi(d) { this.sql.exec("INSERT INTO cloud VALUES (?, ?, '') ON CONFLICT (klyuch) DO UPDATE SET zapisano = excluded.zapisano, greshka = ''", d.klyuch, JSON.stringify(d)); }
  /** Праща документите, които ги няма в Cloud или са се променили оттогава (платени, с върнато плащане). */
  async #vCloud() {
    if (!this.env.CLOUD) return;
    const zapisani = new Map(this.#vsichki('SELECT klyuch, zapisano FROM cloud').map((r) => [r.klyuch, r.zapisano]));
    const chakat = [...dokumenti(sastoyanie(this.#dnevnik())).values()].filter((d) => zapisani.get(d.klyuch) !== JSON.stringify(d));
    let nyamaVrazka = false; // без връзка не се опитва всеки документ поотделно
    for (const d of chakat.slice(0, V_CLOUD_NAVEDNAZH)) {
      let greshka = 'Cloud не отговаря.';
      if (!nyamaVrazka) try { greshka = (await this.env.CLOUD.zapishi(d)).greshka ?? ''; } catch (g) { console.error('Cloud:', g?.message); nyamaVrazka = true; }
      if (greshka) this.sql.exec('INSERT INTO cloud VALUES (?, NULL, ?) ON CONFLICT (klyuch) DO UPDATE SET greshka = excluded.greshka', d.klyuch, greshka);
      else this.#otbelezhi(d);
    }
  }
  podredi() { return this.#podred(() => this.#vCloud()); }
  /** Документите, чийто запис в Cloud не е минал: [{ nomer, greshka }]. */
  izvanCloud() {
    const d = dokumenti(sastoyanie(this.#dnevnik()));
    return this.#vsichki("SELECT klyuch, greshka FROM cloud WHERE greshka <> ''").filter((r) => d.has(r.klyuch)).map((r) => ({ nomer: d.get(r.klyuch).nomer, greshka: r.greshka }));
  }
  /** Само записите за един вход и общите цени, без имената на операторите. */
  abonamentNa(vhod) {
    const iskaniya = new Set();
    return this.#dnevnik().filter((z) => { if (z.tip === 'iskane' && z.vhod === vhod) iskaniya.add(z.nomer); return ['nastroyki', 'firma'].includes(z.tip) || z.vhod === vhod || (z.tip !== 'iskane' && iskaniya.has(z.iskane)); })
      .map((z) => { if (z.rolya !== 'buladmin') return z; const { prichina, ...x } = z; return { ...x, koy: 'БУЛАДМИН', ...(z.tip === 'kreditno' && { prichina }) }; });
  }
  /** Дните и цените, които се виждат преди регистрация. */
  usloviya() { const { iban, ...n } = sastoyanie(this.#dnevnik()).nastroyki; return n; }
  /** Може ли входът да записва в касата. Без абонамент е само примерът. */
  mozheDaZapisva(vhod) {
    const s = sastoyanie(this.#dnevnik());
    return !s.vhodove.has(vhod) || pozvoleno(sastoyanieNa(s, vhod, dnesVSofia()), 'zapis');
  }

  /** Планът определя границите. Примерът и входовете без абонамент имат всичко. */
  nivoNa(vhod) { const s = sastoyanie(this.#dnevnik()); return s.vhodove.has(vhod) ? nivoNa(s, vhod, dnesVSofia()) : 'profesionalen'; }

  // ---- запитвания към екипа
  novoZapitvane(imeyl, ime, k, { es = null, mozheDostap = false } = {}) {
    try {
      iska(Object.hasOwn(VIDOVE_ZAPITVANE, String(k.vid)), 'Изберете за какво става дума.');
      const zaglavie = tekst(k.zaglavie, 'Напишете накратко за какво пишете.').slice(0, 120), opisanie = tekst(k.tekst, 'Опишете какво се случва.') && String(k.tekst).trim().slice(0, 4000), sega = Date.now();
      iska(this.#vsichki("SELECT 1 FROM zapitvaniya WHERE imeyl = ? AND koga > ?", imeyl, sega - 86_400_000).length < 5, 'Днес вече изпратихте пет запитвания. Допълнете някое от тях.');
      const dostapDo = es && mozheDostap && k.dostap === true ? new Date(sega + 7 * 86_400_000).toISOString().slice(0, 10) : null;
      return this.ctx.storage.transactionSync(() => {
        const { n } = this.#vsichki('INSERT INTO zapitvaniya (es, imeyl, ime, vid, zaglavie, kade, st, koga, srok, dostapDo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING n', es, imeyl, ime, k.vid, zaglavie, String(k.kade ?? '').slice(0, 120), 'novo', sega, srok(sega), dostapDo)[0];
        this.#otgovor(n, imeyl, 0, opisanie);
        if (dostapDo) this.zhurnal(imeyl, `Разреши достъп на екипа до ${pokazhiData(dostapDo)}`, es);
        return { ok: true, n, zaglavie, srok: srok(sega) };
      });
    } catch (g) { return otkaz(g); }
  }
  #otgovor(n, koy, ekip, t) { this.sql.exec('INSERT INTO otgovori (zapitvane, koga, koy, ekip, tekst) VALUES (?, ?, ?, ?, ?)', n, Date.now(), koy, ekip, t); }
  #zapitvane(x, zaEkipa) {
    const { imeyl, poel, ...o } = x, e = x.es && this.ima(x.es);
    return { ...o, vhod: e?.ime ?? '', ...(zaEkipa && { imeyl, poel, nivo: x.es && this.nivoNa(x.es) }), otgovori: this.#vsichki('SELECT koga, koy, ekip, tekst FROM otgovori WHERE zapitvane = ? ORDER BY n', x.n).map((y) => ({ ...y, koy: y.ekip && !zaEkipa ? 'БУЛАДМИН' : y.ekip ? y.koy : x.ime })) };
  }
  moiteZapitvaniya(imeyl) { return this.#vsichki('SELECT * FROM zapitvaniya WHERE imeyl = ? ORDER BY n DESC LIMIT 50', imeyl).map((x) => this.#zapitvane(x, false)); }
  zapitvaniyata() {
    const ot = Date.now() - 90 * 86_400_000, x = this.#vsichki("SELECT * FROM zapitvaniya WHERE st <> 'resheno' OR koga > ? ORDER BY st = 'resheno', parvi IS NOT NULL, srok LIMIT 300", ot), parvi = x.filter((y) => y.parvi).map((y) => rabotni(y.koga, y.parvi));
    return { zapitvaniya: x.map((y) => this.#zapitvane(y, true)), sredno: parvi.length ? Math.round(parvi.reduce((a, b) => a + b, 0) / parvi.length) : null };
  }
  /** `ekip` е имейлът на оператора или null, когато пише самият човек. */
  otgovori(n, k, { imeyl, ekip = null }) {
    try {
      const x = this.#vsichki('SELECT * FROM zapitvaniya WHERE n = ?', Number(n))[0], sega = Date.now();
      iska(x && (ekip || x.imeyl === imeyl), 'Няма такова запитване.');
      if (ekip && k.deystvie === 'poemi') { this.sql.exec("UPDATE zapitvaniya SET poel = ?, st = CASE WHEN st = 'novo' THEN 'raboti' ELSE st END WHERE n = ?", ekip, x.n); return { ok: true }; }
      if (k.deystvie === 'resheno') { iska(x.st !== 'resheno', 'Запитването вече е решено.'); this.sql.exec("UPDATE zapitvaniya SET st = 'resheno', resheno = ?, dostapDo = NULL, parvi = coalesce(parvi, ?) WHERE n = ?", sega, ekip ? sega : null, x.n); if (!String(k.tekst ?? '').trim()) return { ok: true, n: x.n, zaglavie: x.zaglavie, komu: ekip ? x.imeyl : null, tekst: '', resheno: true }; }
      const t = tekst(k.tekst, 'Напишете отговора.') && String(k.tekst).trim().slice(0, 4000);
      this.#otgovor(x.n, ekip ?? imeyl, ekip ? 1 : 0, t);
      if (k.deystvie !== 'resheno') this.sql.exec(ekip ? "UPDATE zapitvaniya SET st = 'chaka', parvi = coalesce(parvi, ?), poel = coalesce(poel, ?) WHERE n = ?" : "UPDATE zapitvaniya SET st = CASE WHEN poel IS NULL THEN 'novo' ELSE 'raboti' END, resheno = NULL WHERE n = ?", ...(ekip ? [sega, ekip] : []), x.n);
      return { ok: true, n: x.n, zaglavie: x.zaglavie, komu: ekip ? x.imeyl : null, poel: x.poel, tekst: t, resheno: k.deystvie === 'resheno' };
    } catch (g) { return otkaz(g); }
  }
  /** Домоуправителят е разрешил на екипа да влезе, със срок. */
  razreshen(es) { return this.#vsichki("SELECT 1 FROM zapitvaniya WHERE es = ? AND dostapDo >= ? AND st <> 'resheno' LIMIT 1", es, dnesVSofia()).length > 0; }
  otnemiDostap(es, imeyl) { this.sql.exec('UPDATE zapitvaniya SET dostapDo = NULL WHERE es = ?', es); this.zhurnal(imeyl, 'Спря достъпа на екипа', es); return { ok: true }; }

  // ---- справка по искане за лични данни
  /** `vhodove` е { вход: от коя дата е човекът там }. Журналът на входа отпреди него не го засяга. */
  lichniDanni(imeyl, vhodove) {
    const ime = (es) => (es ? this.ima(es)?.ime ?? es : null), zapitvaniya = this.#vsichki('SELECT n, vid, koga FROM zapitvaniya WHERE imeyl = ? ORDER BY n DESC', imeyl);
    return {
      zayavki: this.#vsichki('SELECT es, ime, obekt, st, data FROM zayavki WHERE imeyl = ? ORDER BY id DESC', imeyl).map(({ es, ...z }) => ({ ...z, vhod: ime(es) })),
      zapitvaniya, otgovori: zapitvaniya.flatMap((z) => this.#vsichki('SELECT zapitvane, koga, koy, ekip FROM otgovori WHERE zapitvane = ?', z.n)),
      zhurnal: this.#vsichki('SELECT koga, koy, kakvo, es FROM zhurnal ORDER BY n').filter((z) => z.koy === imeyl || z.kakvo.split(/[\s:]+/).includes(imeyl) || (z.es && Object.hasOwn(vhodove, z.es) && z.koga.slice(0, 10) >= (vhodove[z.es] ?? '')))
        .map(({ es, ...z }) => ({ ...z, vhod: ime(es) })),
    };
  }

  // ---- панелът на операторите
  ima(id) { return this.#vsichki('SELECT id, ime, adres, upravitel, podal FROM es WHERE id = ?', id)[0] ?? null; }
  belezhka(es, koy, t) {
    try {
      this.sql.exec('INSERT INTO belezhki (es, koga, koy, tekst) VALUES (?, ?, ?, ?)', es, new Date().toISOString(), koy, tekst(t, 'Напишете бележката.').slice(0, 1000));
      return { ok: true, belezhki: this.belezhki(es) };
    } catch (g) { return otkaz(g); }
  }
  belezhki(es) { return this.#vsichki('SELECT koga, koy, tekst FROM belezhki WHERE es = ? ORDER BY n DESC LIMIT 50', es); }
  istoriya(es) { return this.#vsichki('SELECT koga, koy, kakvo FROM zhurnal WHERE es = ? ORDER BY n DESC LIMIT 50', es); }
  /** Фактура или кредитно известие по номер, за писмото. */
  dokument(nomer) {
    const s = sastoyanie(this.#dnevnik()), k = s.kreditni.get(nomer), i = k?.iskane ?? [...s.iskaniya.values()].find((x) => x.faktura?.nomer === nomer);
    return i ? { vhod: i.vhod, ime: s.vhodove.get(i.vhod).ime, nomer, kam: k ? i.faktura.nomer : null, chaka: i.st === 'chaka', suma: i.smetka.obshto, padezh: i.padezh } : null;
  }
  prateno(nomer) { this.vednazh(`dok|${nomer}`); }
  pregled() {
    return {
      cloud: Boolean(this.env.CLOUD), izvanCloud: this.izvanCloud(),
      prateni: this.#vsichki("SELECT substr(klyuch, 5) AS nomer FROM pisma WHERE klyuch LIKE 'dok|%'").map((r) => r.nomer),
      es: this.#vsichki('SELECT e.id, e.ime, e.adres, e.upravitel, e.podal, e.st, e.data, e.sayt IS NOT NULL AS sayt, s.url, s.greshka FROM es e LEFT JOIN saytove s ON s.es = e.id ORDER BY e.data DESC, e.id'),
      dnevnik: this.#dnevnik(), zhurnal: this.#vsichki('SELECT koga, koy, kakvo, es FROM zhurnal ORDER BY n DESC LIMIT 300'),
    };
  }

  /** Веднъж на ден: писмата за абонамента и за забавени сайтове. */
  async dnevno() {
    // Решените запитвания се пазят 3 години, както пише в „Лични данни“.
    const stari = Date.now() - 3 * 365.25 * 86_400_000;
    this.sql.exec("DELETE FROM otgovori WHERE zapitvane IN (SELECT n FROM zapitvaniya WHERE st = 'resheno' AND resheno < ?)", stari);
    this.sql.exec("DELETE FROM zapitvaniya WHERE st = 'resheno' AND resheno < ?", stari);
    const dnes = dnesVSofia(), s = sastoyanie(this.#dnevnik());
    const TEKST = {
      napomnyane: (u) => ['Абонаментът за БулВход се плаща до 3 дни', [`Сумата е ${format(u.suma)}. Срокът е ${pokazhiData(u.padezh)}`]],
      prosrochen: (u) => ['Абонаментът за БулВход изтече', [`Всичко работи до ${pokazhiData(u.ogranichavaneSled)} След това входът остава само за четене, докато не бъде платен.`]],
      ogranichen: () => ['Входът е само за четене', ['Справките, документите и декларациите работят. Новите такси, плащания и разходи се отключват след плащане.']],
      kray_na_abonamenta: (u) => ['Абонаментът за БулВход приключва', [`Последният ден е ${pokazhiData(u.do)} След това входът остава само за четене.`]],
    };
    for (const u of uvedomleniya(s, dnes)) {
      if (this.#vsichki('SELECT 1 FROM pisma WHERE klyuch = ?', u.klyuch).length) continue;
      const komu = await obekt(this.ctx.exports, 'Vhod', u.vhod).upraviteli();
      const [zaglavie, redove] = TEKST[u.vid](u);
      if (komu.length && await pisma.zaAbonamenta(this.env, komu, { zaglavie, redove: [s.vhodove.get(u.vhod).ime, ...redove], id: u.vhod })) this.vednazh(u.klyuch);
    }
    for (const { id } of this.#vsichki("SELECT id FROM es WHERE st = 'aktivna'")) {
      if (!this.mozheDaZapisva(id)) continue;
      try { await obekt(this.ctx.exports, 'Vhod', id).napomniDnes(id); } catch (g) { console.error('Напомнянията за един вход не тръгнаха:', g?.message); }
    }
    await this.podredi();
    const izvan = this.izvanCloud();
    const izdavane = zaIzdavane(s, dnes).length, bezSayt = this.#vsichki("SELECT count(*) AS n FROM es e JOIN saytove s ON s.es = e.id WHERE e.sayt IS NULL AND s.greshka <> ''")[0].n;
    const redove = [izdavane && `Чакат фактура: ${izdavane}.`, bezSayt && `Сайтът в SharePoint не се създава: ${bezSayt}. Причината е в панела.`, izvan.length && `Не са записани в Cloud: ${izvan.map((x) => x.nomer).join(', ')}. Причината е в панела.`].filter(Boolean);
    const operatori = (await obekt(this.ctx.exports, 'Registar', 'registar').operatori()).map((x) => x.imeyl);
    if (redove.length && operatori.length && !this.#vsichki('SELECT 1 FROM pisma WHERE klyuch = ?', `op|${dnes}`).length && await pisma.zaOperatorite(this.env, operatori, 'БулВход: какво чака днес', redove)) this.vednazh(`op|${dnes}`);
  }
}
