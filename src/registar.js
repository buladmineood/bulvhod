// Профилите: еднократни кодове, пароли, Google и Microsoft, сесии и кой имейл към кои входове води.
// Пазят се само отпечатъци на кодовете, паролите и сесиите. Правата във входа не са тук: всеки вход ги проверява сам.
import { DurableObject } from 'cloudflare:workers';

const MIN = 60_000, CHAS = 60 * MIN;
export const SESIYA_MS = 12 * CHAS;
const KOD_MS = 10 * MIN, OPITI = 5, KODOVE_NA_CHAS = 5, KODOVE_OT_MREZHA = 30, OPITI_PAROLA = 10, OPITI_OT_MREZHA = 60;
const SKORO_MS = 15 * MIN; // докога след влизане с код може да се сложи нова парола

const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const slucheen = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
function shestTsifri() {
  const granitsa = 4_294_000_000; // без изместване към по-малките числа
  let x;
  do { [x] = crypto.getRandomValues(new Uint32Array(1)); } while (x >= granitsa);
  return String(x % 1_000_000).padStart(6, '0');
}

export class Registar extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS dostap (imeyl TEXT, vhod TEXT, PRIMARY KEY (imeyl, vhod));
      CREATE TABLE IF NOT EXISTS saytove (vhod TEXT PRIMARY KEY, sayt TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS kodove (imeyl TEXT PRIMARY KEY, hash TEXT, do INTEGER, opiti INTEGER, prozorets INTEGER, broy INTEGER);
      CREATE TABLE IF NOT EXISTS profili (imeyl TEXT PRIMARY KEY, ime TEXT NOT NULL DEFAULT '', parola TEXT);
      CREATE TABLE IF NOT EXISTS vlizaniya (hash TEXT PRIMARY KEY, imeyl TEXT NOT NULL, nachin TEXT NOT NULL, ot INTEGER NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS identichnosti (klyuch TEXT PRIMARY KEY, imeyl TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS chakashti (hash TEXT PRIMARY KEY, danni TEXT NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS granitsi (klyuch TEXT PRIMARY KEY, broy INTEGER NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS operatori (imeyl TEXT PRIMARY KEY);
      DROP TABLE IF EXISTS sesii;
    `);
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
  /** Брои опит. false, когато са станали твърде много за периода. */
  dopuska(klyuch, nay, ms) {
    const sega = Date.now(), [r] = this.sql.exec('SELECT broy, do FROM granitsi WHERE klyuch = ?', klyuch).toArray();
    const broy = r && r.do > sega ? r.broy + 1 : 1;
    this.sql.exec('INSERT OR REPLACE INTO granitsi VALUES (?, ?, ?)', klyuch, broy, broy === 1 ? sega + ms : r.do);
    if (broy === 1) this.sql.exec('DELETE FROM granitsi WHERE do < ?', sega);
    return broy <= nay;
  }

  // ---- код по имейл
  /** Кодът за изпращане или null, ако са поискани твърде много. Непознат имейл също получава код: така се прави профил. */
  async novKod(imeyl, { ip = null, bezGranitsa = false } = {}) {
    const kod = shestTsifri(), h = await hash(`${imeyl}|${kod}`), sega = Date.now();
    if (ip && !this.dopuska(`kod|${ip}`, KODOVE_OT_MREZHA, CHAS)) return null;
    const [r] = this.sql.exec('SELECT prozorets, broy FROM kodove WHERE imeyl = ?', imeyl).toArray();
    const sashtiya = r && sega - r.prozorets < CHAS;
    if (sashtiya && r.broy >= KODOVE_NA_CHAS && !bezGranitsa) return null;
    this.sql.exec('INSERT OR REPLACE INTO kodove VALUES (?, ?, ?, 0, ?, ?)', imeyl, h, sega + KOD_MS, sashtiya ? r.prozorets : sega, sashtiya ? r.broy + 1 : 1);
    return kod;
  }
  /** Нова сесия или null. Всеки опит се брои преди сравнението. */
  async vlez(imeyl, kod) {
    const h = await hash(`${imeyl}|${kod}`), sega = Date.now();
    this.sql.exec('UPDATE kodove SET opiti = opiti + 1 WHERE imeyl = ?', imeyl);
    const [r] = this.sql.exec('SELECT hash, do, opiti FROM kodove WHERE imeyl = ?', imeyl).toArray();
    if (!r?.hash || r.do < sega || r.opiti > OPITI || r.hash !== h) return null;
    this.sql.exec('UPDATE kodove SET hash = NULL WHERE imeyl = ?', imeyl); // кодът важи веднъж
    return this.sesiya(imeyl, 'kod');
  }

  // ---- парола
  /** Записаният отпечатък за сравнение. `spryan`: твърде много опити, остава влизането с код. */
  zaParola(imeyl, ip) {
    if ((ip && !this.dopuska(`parola|${ip}`, OPITI_OT_MREZHA, 15 * MIN)) || !this.dopuska(`parola|${imeyl}`, OPITI_PAROLA, 15 * MIN)) return { spryan: true };
    return { parola: this.sql.exec('SELECT parola FROM profili WHERE imeyl = ?', imeyl).toArray()[0]?.parola ?? null };
  }
  vernaParola(imeyl) { this.sql.exec('DELETE FROM granitsi WHERE klyuch = ?', `parola|${imeyl}`); return this.sesiya(imeyl, 'parola'); }
  /** Новата парола прекратява другите сесии. */
  async smeniParola(imeyl, otpechatak, token) {
    const h = await hash(token);
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('INSERT INTO profili (imeyl, parola) VALUES (?, ?) ON CONFLICT (imeyl) DO UPDATE SET parola = excluded.parola', imeyl, otpechatak);
      this.sql.exec('DELETE FROM vlizaniya WHERE imeyl = ? AND hash <> ?', imeyl, h);
    });
  }

  // ---- Google и Microsoft
  /** Кратък запис за едно влизане отвън. Взима се веднъж. */
  async zapomni(danni) {
    const t = slucheen(), h = await hash(t), sega = Date.now();
    this.sql.exec('DELETE FROM chakashti WHERE do < ?', sega);
    this.sql.exec('INSERT INTO chakashti VALUES (?, ?, ?)', h, JSON.stringify(danni), sega + KOD_MS);
    return t;
  }
  async vzemi(t) {
    const h = await hash(t), [r] = this.sql.exec('DELETE FROM chakashti WHERE hash = ? RETURNING danni, do', h).toArray();
    return r && r.do > Date.now() ? JSON.parse(r.danni) : null;
  }
  svarzaniyat(klyuch) { return this.sql.exec('SELECT imeyl FROM identichnosti WHERE klyuch = ?', klyuch).toArray()[0]?.imeyl ?? null; }
  svarzhi(klyuch, imeyl) { this.sql.exec('INSERT OR REPLACE INTO identichnosti VALUES (?, ?)', klyuch, imeyl); }

  // ---- сесии
  async sesiya(imeyl, nachin, ime = '') {
    const token = slucheen(), ht = await hash(token), sega = Date.now();
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("INSERT INTO profili (imeyl, ime) VALUES (?, ?) ON CONFLICT (imeyl) DO UPDATE SET ime = CASE WHEN ime = '' THEN excluded.ime ELSE ime END", imeyl, ime);
      this.sql.exec('DELETE FROM vlizaniya WHERE do < ?', sega);
      this.sql.exec('INSERT INTO vlizaniya VALUES (?, ?, ?, ?, ?)', ht, imeyl, nachin, sega, sega + SESIYA_MS);
    });
    return token;
  }
  async koy(token) {
    const h = await hash(token), sega = Date.now();
    const [r] = this.sql.exec('SELECT v.imeyl, v.nachin, v.ot, p.ime, p.parola FROM vlizaniya v JOIN profili p ON p.imeyl = v.imeyl WHERE v.hash = ? AND v.do > ?', h, sega).toArray();
    if (!r) return null;
    // Паролата сама не стига за операторския панел.
    return { imeyl: r.imeyl, ime: r.ime, nachin: r.nachin, imaParola: Boolean(r.parola), skoro: r.nachin !== 'parola' && sega - r.ot < SKORO_MS, operator: this.eOperator(r.imeyl), silno: r.nachin !== 'parola' };
  }
  async izlez(token) { const h = await hash(token); this.sql.exec('DELETE FROM vlizaniya WHERE hash = ?', h); }

  // ---- оператори на БУЛАДМИН: първите са в тайната OPERATORI, останалите се добавят от панела
  #postoyanni() { return String(this.env.OPERATORI ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean); }
  eOperator(imeyl) { return this.#postoyanni().includes(imeyl) || this.sql.exec('SELECT 1 FROM operatori WHERE imeyl = ?', imeyl).toArray().length > 0; }
  operatori() { const p = this.#postoyanni(); return [...p.map((imeyl) => ({ imeyl, postoyanen: true })), ...this.sql.exec('SELECT imeyl FROM operatori ORDER BY imeyl').toArray().filter((x) => !p.includes(x.imeyl))]; }
  operator(imeyl, dobavi) { this.sql.exec(dobavi ? 'INSERT OR IGNORE INTO operatori VALUES (?)' : 'DELETE FROM operatori WHERE imeyl = ?', imeyl); }
}
