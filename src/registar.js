// Входът в платформата: еднократни кодове, сесии и кой имейл към кои входове води.
// Пазят се само отпечатъци на кодовете и сесиите. Правата не са тук: всеки вход ги проверява сам.
import { DurableObject } from 'cloudflare:workers';

const MIN = 60_000;
export const SESIYA_MS = 12 * 60 * MIN;
const KOD_MS = 10 * MIN, OPITI = 5, KODOVE_NA_CHAS = 5;

const hash = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const slucheen = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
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
      CREATE TABLE IF NOT EXISTS sesii (hash TEXT PRIMARY KEY, imeyl TEXT NOT NULL, do INTEGER NOT NULL);
    `);
  }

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

  /** Връща кода за изпращане или null, ако имейлът е непознат или кодовете са твърде много. */
  async novKod(imeyl, bezGranitsa = false) {
    const kod = shestTsifri(), h = await hash(`${imeyl}|${kod}`), sega = Date.now();
    if (this.vhodove(imeyl).length === 0) return null;
    const [r] = this.sql.exec('SELECT prozorets, broy FROM kodove WHERE imeyl = ?', imeyl).toArray();
    const sashtiya = r && sega - r.prozorets < 60 * MIN;
    if (sashtiya && r.broy >= KODOVE_NA_CHAS && !bezGranitsa) return null;
    this.sql.exec('INSERT OR REPLACE INTO kodove VALUES (?, ?, ?, 0, ?, ?)', imeyl, h, sega + KOD_MS, sashtiya ? r.prozorets : sega, sashtiya ? r.broy + 1 : 1);
    return kod;
  }

  /** Нова сесия или null. Всеки опит се брои преди сравнението. */
  async vlez(imeyl, kod) {
    const h = await hash(`${imeyl}|${kod}`), token = slucheen(), ht = await hash(token), sega = Date.now();
    this.sql.exec('UPDATE kodove SET opiti = opiti + 1 WHERE imeyl = ?', imeyl);
    const [r] = this.sql.exec('SELECT hash, do, opiti FROM kodove WHERE imeyl = ?', imeyl).toArray();
    if (!r?.hash || r.do < sega || r.opiti > OPITI || r.hash !== h) return null;
    this.sql.exec('UPDATE kodove SET hash = NULL WHERE imeyl = ?', imeyl); // кодът важи веднъж
    this.sql.exec('DELETE FROM sesii WHERE do < ?', sega);
    this.sql.exec('INSERT INTO sesii VALUES (?, ?, ?)', ht, imeyl, sega + SESIYA_MS);
    return token;
  }
  async koy(token) {
    const h = await hash(token);
    return this.sql.exec('SELECT imeyl FROM sesii WHERE hash = ? AND do > ?', h, Date.now()).toArray()[0]?.imeyl ?? null;
  }
  async izlez(token) { const h = await hash(token); this.sql.exec('DELETE FROM sesii WHERE hash = ?', h); }
}
