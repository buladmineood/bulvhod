// Сградите от отворените данни на АГКК. По един обект за населено място и един, „spisak“, за това кои места са внесени.
// Данните се качват с kadastar/vnesi.js. Имена на собственици няма.
import { DurableObject } from 'cloudflare:workers';

const TABLITSA = (t) => `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, adres TEXT NOT NULL, tarsene TEXT NOT NULL, vhodove TEXT NOT NULL, broy INTEGER NOT NULL, etazhi INTEGER NOT NULL, vid TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, kontur TEXT NOT NULL, obekti TEXT NOT NULL)`;
const KRATKO = 'id, adres, vhodove, broy, etazhi, vid, lat, lng, kontur';
const NAY_MNOGO = 40, NA_KARTATA = 300;
const chetlivo = ({ vhodove, kontur, obekti, ...x }) => ({ ...x, vhodove: JSON.parse(vhodove), kontur: JSON.parse(kontur), ...(obekti && { obekti: JSON.parse(obekti) }) });

export class Kadastar extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
  }
  #ima(t) { return this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", t).toArray().length > 0; }

  // ---- населено място
  /** Новите данни се събират отделно и заменят старите наведнъж, когато са пристигнали всички. */
  vnesi(seans, redove) {
    this.ctx.storage.transactionSync(() => {
      if (!this.#ima('vnasyane') || this.sql.exec('SELECT seans FROM vnasyane').toArray()[0]?.seans !== seans) {
        this.sql.exec('DROP TABLE IF EXISTS novi; DROP TABLE IF EXISTS vnasyane; CREATE TABLE vnasyane (seans TEXT NOT NULL)');
        this.sql.exec('INSERT INTO vnasyane VALUES (?)', seans);
      }
      this.sql.exec(TABLITSA('novi'));
      for (const r of redove) this.sql.exec(`INSERT OR REPLACE INTO novi VALUES (${Array(11).fill('?').join(', ')})`, r.id, r.adres, r.tarsene, JSON.stringify(r.vhodove), r.obekti.length, r.etazhi, r.vid, r.lat, r.lng, JSON.stringify(r.kontur), JSON.stringify(r.obekti));
    });
    return { ok: true };
  }
  zavarshi(seans, broy) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.#ima('vnasyane') || this.sql.exec('SELECT seans FROM vnasyane').one().seans !== seans) return { status: 409, greshka: 'Друго внасяне е започнало след това.' };
      const { n } = this.sql.exec('SELECT count(*) AS n FROM novi').one();
      if (!n || n !== broy) return { status: 409, greshka: `Пристигнали са ${n} от ${broy} сгради. Старите данни остават.` };
      this.sql.exec('DROP TABLE IF EXISTS sgradi; ALTER TABLE novi RENAME TO sgradi; CREATE INDEX sgradi_myasto ON sgradi (lat, lng); DROP TABLE vnasyane');
      return { ok: true, broy: n };
    });
  }
  /** Думите се търсят от началото им, а числата цели: „8“ не намира „18“ и „80“. */
  tarsi(q) {
    const dumi = String(q ?? '').toLowerCase().replace(/(^|\s)вх(од)?\.?\s*[а-я0-9]+(?=\s|$)/g, ' ').replace(/([а-я])(\d)/g, '$1 $2').replace(/[„“"'.,№()]/g, (x) => (x === '.' ? '.' : ' ')).split(/\s+/).filter(Boolean).slice(0, 8);
    const [id] = dumi.filter((d) => /^\d{5}\.\d+\.\d+/.test(d));
    if (id) return this.#kratko('id = ? OR id LIKE ?', [id, `${id}.%`], NAY_MNOGO);
    const chisti = dumi.flatMap((d) => d.split('.')).filter((d) => d && !['ул', 'бул', 'гр', 'с', 'жк', 'ж', 'к', 'кв', 'бл', 'вх', 'пл'].includes(d));
    if (chisti.join('').length < 1) return [];
    return this.#kratko(chisti.map(() => 'instr(tarsene, ?) > 0').join(' AND '), chisti.map((d) => (/^\d/.test(d) ? ` ${d} ` : ` ${d}`)), NAY_MNOGO);
  }
  vKvadrat([yug, zapad, sever, iztok]) { return this.#kratko('lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?', [yug, sever, zapad, iztok], NA_KARTATA); }
  #kratko(kade, a, n) { return this.#ima('sgradi') ? this.sql.exec(`SELECT ${KRATKO} FROM sgradi WHERE ${kade} ORDER BY adres, id LIMIT ${n}`, ...a).toArray().map(chetlivo) : []; }
  sgrada(id) {
    const x = this.#ima('sgradi') && this.sql.exec(`SELECT ${KRATKO}, obekti FROM sgradi WHERE id = ?`, id).toArray()[0];
    return x ? chetlivo(x) : { status: 404, greshka: 'Тази сграда я няма в данните от кадастъра.' };
  }

  // ---- „spisak“
  #naseleni() { this.sql.exec('CREATE TABLE IF NOT EXISTS naseleni (ekatte TEXT PRIMARY KEY, ime TEXT NOT NULL, obshtina TEXT NOT NULL, broy INTEGER NOT NULL, kam TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL)'); }
  zapishiNaseleno(x) { this.#naseleni(); this.sql.exec('INSERT OR REPLACE INTO naseleni VALUES (?, ?, ?, ?, ?, ?, ?)', x.ekatte, x.ime, x.obshtina, x.broy, x.kam, x.lat, x.lng); }
  naseleni() { return this.#ima('naseleni') ? this.sql.exec('SELECT * FROM naseleni ORDER BY broy DESC').toArray() : []; }
  ima(ekatte) { return this.#ima('naseleni') && this.sql.exec('SELECT 1 FROM naseleni WHERE ekatte = ?', ekatte).toArray().length > 0; }
}
