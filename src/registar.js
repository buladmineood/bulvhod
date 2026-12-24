// Профилите: връзки по имейл, пароли, Google и Microsoft, сесии и кой имейл към кои входове води.
// Пазят се само отпечатъци на връзките, паролите и сесиите. Правата във входа не са тук: всеки вход ги проверява сам.
import { DurableObject } from 'cloudflare:workers';
import { VERSII } from '../public/obshto/versii.js';
import { ROLI as ROLI_OPERATOR } from '../public/operator/src/prava.js';

const MIN = 60_000, CHAS = 60 * MIN, DEN = 24 * CHAS;
export const SESIYA_MS = 12 * CHAS, ZAPOMNENA_MS = 30 * DEN; // обикновено и със „Запомнете това устройство“
const OTBELYAZVA_MS = 5 * MIN; // колко рядко се записва последното ползване
const VALIDNOST = { aktivirane: DEN, vlizane: CHAS }; // колко важи връзката за нов и за съществуващ профил
const OAUTH_MS = 10 * MIN, VRAZKI_NA_CHAS = 5, VRAZKI_OT_MREZHA = 30, OPITI_PAROLA = 10, OPITI_OT_MREZHA = 60;
const SKORO_MS = 15 * MIN; // докога след влизане с връзка може да се сложи нова парола

const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const slucheen = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');

export class Registar extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS dostap (imeyl TEXT, vhod TEXT, PRIMARY KEY (imeyl, vhod));
      CREATE TABLE IF NOT EXISTS saytove (vhod TEXT PRIMARY KEY, sayt TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS vrazki (hash TEXT PRIMARY KEY, imeyl TEXT NOT NULL, vid TEXT NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS profili (imeyl TEXT PRIMARY KEY, ime TEXT NOT NULL DEFAULT '', parola TEXT);
      CREATE TABLE IF NOT EXISTS vlizaniya (hash TEXT PRIMARY KEY, imeyl TEXT NOT NULL, nachin TEXT NOT NULL, ot INTEGER NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS identichnosti (klyuch TEXT PRIMARY KEY, imeyl TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS chakashti (hash TEXT PRIMARY KEY, danni TEXT NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS granitsi (klyuch TEXT PRIMARY KEY, broy INTEGER NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS operatori (imeyl TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS soglasiya (imeyl TEXT NOT NULL, vid TEXT NOT NULL, versiya INTEGER NOT NULL, koga INTEGER NOT NULL, es TEXT NOT NULL DEFAULT '', PRIMARY KEY (imeyl, vid, versiya, es));
      CREATE TABLE IF NOT EXISTS ustroystva (hash TEXT NOT NULL, imeyl TEXT NOT NULL, posledno INTEGER NOT NULL, PRIMARY KEY (hash, imeyl));
      DROP TABLE IF EXISTS sesii;
      DROP TABLE IF EXISTS kodove;
    `);
    this.#koloni('vlizaniya', { id: 'TEXT', ustroystvo: "TEXT NOT NULL DEFAULT ''", posledno: 'INTEGER NOT NULL DEFAULT 0' });
    this.#koloni('profili', { aktiviran: 'INTEGER', posledno: 'INTEGER', posledenNachin: 'TEXT', parolaOt: 'INTEGER', pismoNovo: 'INTEGER NOT NULL DEFAULT 1' });
    this.#koloni('vrazki', { nachin: "TEXT NOT NULL DEFAULT 'vrazka'", ime: "TEXT NOT NULL DEFAULT ''" });
    this.#koloni('operatori', { rolya: "TEXT NOT NULL DEFAULT 'admin'" }); // добавените преди ролите запазват правата си
    this.sql.exec("UPDATE vlizaniya SET id = lower(hex(randomblob(8))), posledno = ot WHERE id IS NULL");
  }
  /** Нови колони в таблица, в която вече има данни. */
  #koloni(tablitsa, novi) {
    const ima = new Set(this.sql.exec(`PRAGMA table_info(${tablitsa})`).toArray().map((r) => r.name));
    for (const [ime, vid] of Object.entries(novi)) if (!ima.has(ime)) this.sql.exec(`ALTER TABLE ${tablitsa} ADD COLUMN ${ime} ${vid}`);
  }

  // ---- кой имейл към кои входове води
  obnovi(vhod, imeyli) {
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM dostap WHERE vhod = ?', vhod);
      for (const m of imeyli) this.sql.exec('INSERT OR IGNORE INTO dostap VALUES (?, ?)', m, vhod);
    });
  }
  zaetSayt(sayt, vhod) { return this.sql.exec('SELECT 1 FROM saytove WHERE sayt = ? AND vhod <> ?', sayt, vhod).toArray().length > 0; }
  zapishiSayt(vhod, sayt) { this.sql.exec('INSERT OR REPLACE INTO saytove VALUES (?, ?)', vhod, sayt); }
  prazen() { return this.sql.exec('SELECT 1 FROM dostap LIMIT 1').toArray().length === 0; }
  vhodove(imeyl) { return this.sql.exec('SELECT vhod FROM dostap WHERE imeyl = ? ORDER BY vhod', imeyl).toArray().map((r) => r.vhod); }

  // ---- ограничения
  /** Писмото не е тръгнало, значи опитът не се брои. */
  varni(klyuch) { this.sql.exec('UPDATE granitsi SET broy = broy - 1 WHERE klyuch = ? AND broy > 0', klyuch); }
  /** Брои опит. false, когато са станали твърде много за периода. */
  dopuska(klyuch, nay, ms) {
    const sega = Date.now(), [r] = this.sql.exec('SELECT broy, do FROM granitsi WHERE klyuch = ?', klyuch).toArray();
    const broy = r && r.do > sega ? r.broy + 1 : 1;
    this.sql.exec('INSERT OR REPLACE INTO granitsi VALUES (?, ?, ?)', klyuch, broy, broy === 1 ? sega + ms : r.do);
    if (broy === 1) this.sql.exec('DELETE FROM granitsi WHERE do < ?', sega);
    return broy <= nay;
  }

  // ---- връзка по имейл: активира нов профил или пуска в стария, важи веднъж
  /** { t, vid, do } за писмото или null, ако са поискани твърде много. Самият жетон не се пази. */
  async novaVrazka(imeyl, { ip = null, bezGranitsa = false, nachin = 'vrazka', ime = '' } = {}) {
    const t = slucheen(), h = await hash(t), sega = Date.now();
    if (ip && !this.dopuska(`vrazka|${ip}`, VRAZKI_OT_MREZHA, CHAS)) return null;
    if (!bezGranitsa && !this.dopuska(`vrazka|${imeyl}`, VRAZKI_NA_CHAS, CHAS)) return null;
    const vid = this.imaProfil(imeyl) ? 'vlizane' : 'aktivirane', kray = sega + VALIDNOST[vid];
    this.sql.exec('DELETE FROM vrazki WHERE do < ?', sega - 7 * DEN); // изтеклите остават седмица, за да може човекът да поиска нова с едно натискане
    this.sql.exec('INSERT INTO vrazki (hash, imeyl, vid, do, nachin, ime) VALUES (?, ?, ?, ?, ?, ?)', h, imeyl, vid, kray, nachin, ime);
    return { t, vid, do: kray };
  }
  imaProfil(imeyl) { return this.sql.exec('SELECT 1 FROM profili WHERE imeyl = ?', imeyl).toArray().length > 0; }
  /** Само поглежда: програмите, които проверяват връзките в пощата, не я изразходват. */
  async vizhVrazka(t) {
    const h = await hash(t), [r] = this.sql.exec('SELECT v.imeyl, v.vid, v.do, p.parola FROM vrazki v LEFT JOIN profili p ON p.imeyl = v.imeyl WHERE v.hash = ?', h).toArray();
    return r ? { imeyl: r.imeyl, vid: r.vid, do: r.do, vazhi: r.do > Date.now(), imaParola: Boolean(r.parola), usloviya: this.priel(r.imeyl) } : null;
  }
  /** Изразходва връзката и отваря сесия. С нова парола другите сесии спират. null, ако вече не важи. */
  async otvoriVrazka(t, otpechatak = null, otkade = {}) {
    const h = await hash(t), [r] = this.sql.exec('DELETE FROM vrazki WHERE hash = ? AND do > ? RETURNING imeyl, nachin, ime', h, Date.now()).toArray();
    if (!r) return null;
    this.sql.exec('DELETE FROM vrazki WHERE imeyl = ?', r.imeyl); // и по-старите писма спират да важат
    const { token, novo } = await this.sesiya(r.imeyl, r.nachin, r.ime, otkade);
    if (otpechatak) await this.smeniParola(r.imeyl, otpechatak, token);
    return { token, novo, imeyl: r.imeyl };
  }

  // ---- парола
  /** Записаният отпечатък за сравнение. `spryan`: твърде много опити, остава влизането с връзка по имейл. */
  zaParola(imeyl, ip) {
    if ((ip && !this.dopuska(`parola|${ip}`, OPITI_OT_MREZHA, 15 * MIN)) || !this.dopuska(`parola|${imeyl}`, OPITI_PAROLA, 15 * MIN)) return { spryan: true };
    return { parola: this.sql.exec('SELECT parola FROM profili WHERE imeyl = ?', imeyl).toArray()[0]?.parola ?? null };
  }
  vernaParola(imeyl, otkade) { this.sql.exec('DELETE FROM granitsi WHERE klyuch = ?', `parola|${imeyl}`); return this.sesiya(imeyl, 'parola', '', otkade); }
  /** Новата парола прекратява другите сесии. */
  async smeniParola(imeyl, otpechatak, token) {
    const h = await hash(token);
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('INSERT INTO profili (imeyl, parola, parolaOt) VALUES (?, ?, ?) ON CONFLICT (imeyl) DO UPDATE SET parola = excluded.parola, parolaOt = excluded.parolaOt', imeyl, otpechatak, Date.now());
      this.sql.exec('DELETE FROM vlizaniya WHERE imeyl = ? AND hash <> ?', imeyl, h);
    });
  }

  // ---- Google и Microsoft
  /** Кратък запис за едно влизане отвън. Взима се веднъж. */
  async zapomni(danni, ms = OAUTH_MS) {
    const t = slucheen(), h = await hash(t), sega = Date.now();
    this.sql.exec('DELETE FROM chakashti WHERE do < ?', sega);
    this.sql.exec('INSERT INTO chakashti VALUES (?, ?, ?)', h, JSON.stringify(danni), sega + ms);
    return t;
  }
  async vzemi(t) {
    const h = await hash(t), [r] = this.sql.exec('DELETE FROM chakashti WHERE hash = ? RETURNING danni, do', h).toArray();
    return r && r.do > Date.now() ? JSON.parse(r.danni) : null;
  }
  svarzaniyat(klyuch) { return this.sql.exec('SELECT imeyl FROM identichnosti WHERE klyuch = ?', klyuch).toArray()[0]?.imeyl ?? null; }
  svarzhi(klyuch, imeyl) { this.sql.exec('INSERT OR REPLACE INTO identichnosti VALUES (?, ?)', klyuch, imeyl); }
  svarzani(imeyl) { return [...new Set(this.sql.exec('SELECT klyuch FROM identichnosti WHERE imeyl = ?', imeyl).toArray().map((r) => r.klyuch.split('|')[0]))]; }
  razvarzhi(imeyl, dostavchik) { this.sql.exec("DELETE FROM identichnosti WHERE imeyl = ? AND substr(klyuch, 1, ?) = ?", imeyl, dostavchik.length + 1, `${dostavchik}|`); }

  // ---- приети условия
  priel(imeyl, vid = 'usloviya') { return this.sql.exec('SELECT 1 FROM soglasiya WHERE imeyl = ? AND vid = ? AND versiya = ?', imeyl, vid, VERSII[vid].nomer).toArray().length > 0; }
  priemi(imeyl, vidove, es = '') { for (const v of vidove) this.sql.exec('INSERT OR IGNORE INTO soglasiya VALUES (?, ?, ?, ?, ?)', imeyl, v, VERSII[v].nomer, Date.now(), es); }
  prieti(imeyl) { return this.sql.exec('SELECT vid, versiya, koga, es FROM soglasiya WHERE imeyl = ? ORDER BY koga DESC', imeyl).toArray(); }

  // ---- сесии
  /** { token, novo }: `novo` е true, когато профилът се отваря от устройство, от което досега не е влизано. */
  async sesiya(imeyl, nachin, ime = '', { ustroystvo = '', klyuchUstroystvo = null, zapomni = false } = {}) {
    const token = slucheen(), ht = await hash(token), hu = klyuchUstroystvo && (await hash(klyuchUstroystvo)), sega = Date.now();
    const poznati = this.sql.exec('SELECT hash FROM ustroystva WHERE imeyl = ?', imeyl).toArray().map((r) => r.hash);
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO profili (imeyl, ime, aktiviran, posledno, posledenNachin) VALUES (?, ?, ?, ?, ?) ON CONFLICT (imeyl) DO UPDATE SET ime = CASE WHEN ime = '' THEN excluded.ime ELSE ime END, aktiviran = coalesce(aktiviran, excluded.aktiviran), posledno = excluded.posledno, posledenNachin = excluded.posledenNachin", imeyl, ime, sega, sega, nachin);
      this.sql.exec('DELETE FROM vlizaniya WHERE do < ?', sega);
      this.sql.exec('INSERT INTO vlizaniya (hash, imeyl, nachin, ot, do, id, ustroystvo, posledno) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', ht, imeyl, nachin, sega, sega + (zapomni ? ZAPOMNENA_MS : SESIYA_MS), slucheen().slice(0, 16), String(ustroystvo).slice(0, 80), sega);
      if (hu) this.sql.exec('INSERT OR REPLACE INTO ustroystva VALUES (?, ?, ?)', hu, imeyl, sega);
      this.sql.exec('DELETE FROM ustroystva WHERE posledno < ?', sega - 400 * DEN);
    });
    const pismo = this.sql.exec('SELECT pismoNovo FROM profili WHERE imeyl = ?', imeyl).toArray()[0].pismoNovo;
    return { token, novo: Boolean(pismo && hu && poznati.length && !poznati.includes(hu)) };
  }
  async koy(token) {
    const h = await hash(token), sega = Date.now();
    const [r] = this.sql.exec('SELECT v.id, v.imeyl, v.nachin, v.ot, v.posledno, p.ime, p.parola FROM vlizaniya v JOIN profili p ON p.imeyl = v.imeyl WHERE v.hash = ? AND v.do > ?', h, sega).toArray();
    if (!r) return null;
    if (sega - r.posledno > OTBELYAZVA_MS) this.ctx.storage.transactionSync(() => {
      this.sql.exec('UPDATE vlizaniya SET posledno = ? WHERE hash = ?', sega, h);
      this.sql.exec('UPDATE profili SET posledno = ? WHERE imeyl = ?', sega, r.imeyl);
    });
    // Паролата сама не стига за операторския панел.
    return { sesiya: r.id, usloviya: this.priel(r.imeyl), imeyl: r.imeyl, ime: r.ime, nachin: r.nachin, imaParola: Boolean(r.parola), skoro: r.nachin !== 'parola' && sega - r.ot < SKORO_MS, operator: this.rolyaOperator(r.imeyl), silno: r.nachin !== 'parola' };
  }
  sesii(imeyl) { return this.sql.exec('SELECT id, ustroystvo, nachin, ot, posledno, do FROM vlizaniya WHERE imeyl = ? AND do > ? ORDER BY posledno DESC', imeyl, Date.now()).toArray(); }
  /** Излиза от едно устройство или от всички без текущото. */
  krayNaSesiya(imeyl, id, tekushta) { this.sql.exec(`DELETE FROM vlizaniya WHERE imeyl = ? AND ${id ? 'id = ?' : 'id <> ?'}`, imeyl, id ?? tekushta); }
  profil(imeyl) {
    const [p] = this.sql.exec('SELECT imeyl, ime, aktiviran, posledno, posledenNachin, parolaOt, pismoNovo FROM profili WHERE imeyl = ?', imeyl).toArray();
    return { ...p, pismoNovo: Boolean(p.pismoNovo), sesii: this.sesii(imeyl), svarzani: this.svarzani(imeyl), prieti: this.prieti(imeyl) };
  }
  promeniProfil(imeyl, { ime, pismoNovo }) {
    if (ime !== undefined) this.sql.exec('UPDATE profili SET ime = ? WHERE imeyl = ?', ime, imeyl);
    if (pismoNovo !== undefined) this.sql.exec('UPDATE profili SET pismoNovo = ? WHERE imeyl = ?', pismoNovo ? 1 : 0, imeyl);
  }
  /** Профилът изчезва. Остава само записът кои условия са приети, а достъпът до входа е данни на етажната собственост. */
  iztriyProfil(imeyl) {
    this.ctx.storage.transactionSync(() => { for (const t of ['vlizaniya', 'vrazki', 'identichnosti', 'ustroystva', 'operatori', 'profili']) this.sql.exec(`DELETE FROM ${t} WHERE imeyl = ?`, imeyl); });
  }
  /** Докъде е стигнал всеки имейл: активен профил, чакаща или изтекла покана. */
  sastoyaniya(imeyli) {
    return Object.fromEntries(imeyli.map((m) => {
      const [p] = this.sql.exec('SELECT aktiviran, posledno, posledenNachin AS nachin FROM profili WHERE imeyl = ?', m).toArray();
      return [m, { profil: Boolean(p), ...p, pokana: p ? null : this.sql.exec('SELECT max(do) AS do FROM vrazki WHERE imeyl = ?', m).toArray()[0].do }];
    }));
  }
  async izlez(token) { const h = await hash(token); this.sql.exec('DELETE FROM vlizaniya WHERE hash = ?', h); }

  // ---- оператори на БУЛАДМИН: първите са в тайната OPERATORI, останалите се добавят от панела
  #postoyanni() { return String(this.env.OPERATORI ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean); }
  /** Ролята в панела или null. */
  rolyaOperator(imeyl) { return this.#postoyanni().includes(imeyl) ? 'admin' : this.sql.exec('SELECT rolya FROM operatori WHERE imeyl = ?', imeyl).toArray()[0]?.rolya ?? null; }
  operatori() {
    const p = this.#postoyanni(), x = [...p.map((imeyl) => ({ imeyl, rolya: 'admin', postoyanen: true })), ...this.sql.exec('SELECT imeyl, rolya FROM operatori ORDER BY imeyl').toArray().filter((o) => !p.includes(o.imeyl))];
    const st = this.sastoyaniya(x.map((o) => o.imeyl));
    return x.map((o) => ({ ...o, ime: this.sql.exec('SELECT ime FROM profili WHERE imeyl = ?', o.imeyl).toArray()[0]?.ime ?? '', ...st[o.imeyl] }));
  }
  /** Празна роля премахва оператора. */
  operator(imeyl, rolya) {
    if (rolya && !Object.hasOwn(ROLI_OPERATOR, rolya)) throw new Error('непозната роля');
    if (rolya) this.sql.exec('INSERT OR REPLACE INTO operatori (imeyl, rolya) VALUES (?, ?)', imeyl, rolya); else this.sql.exec('DELETE FROM operatori WHERE imeyl = ?', imeyl);
  }
}
