// Сградите от отворените данни на АГКК. По един обект за населено място и един, „spisak“, за това кои места са внесени.
// Данните се качват с kadastar/vnesi.js. Имена на собственици няма.
// Сградите са на пакети в един ред, а търсенето е в паметта: Cloudflare брои всеки прочетен и записан ред, а София е с десетки хиляди сгради.
import { DurableObject } from 'cloudflare:workers';

const PAKET = 100_000, NAY_MNOGO = 40, NA_KARTATA = 300, REDOVE = 5, KOLONI = 7;
const kratko = ({ obekti, tarsene, ...x }) => ({ ...x, broy: obekti.length });
const BEZ = new Set(['ул', 'бул', 'гр', 'с', 'жк', 'ж', 'к', 'кв', 'пл']);
/** Думите на адреса. „Младост1“ и „Люлин-3“ са две думи; „бл“ остава, за да се различи блок от номер. */
const dumiNa = (t) => t.toLowerCase().replace(/([а-я])-?(\d)/g, '$1 $2').replace(/[„“"'.,№()]/g, ' ').split(/\s+/).filter((d) => d && !BEZ.has(d));
const poAdres = new Intl.Collator('bg', { numeric: true }).compare;

export class Kadastar extends DurableObject {
  #indeks = null; // [{ id, adres, tarsene, lat, lng, n }], n е пакетът
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
  }
  #ima(t) { return this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", t).toArray().length > 0; }

  // ---- населено място
  /** Новите данни се събират отделно и заменят старите наведнъж, когато са пристигнали всички. Повторена партида не се брои два пъти. */
  vnesi(seans, partida, redove) {
    this.ctx.storage.transactionSync(() => {
      if (!this.#ima('vnasyane') || this.sql.exec('SELECT seans FROM vnasyane').toArray()[0]?.seans !== seans) {
        this.sql.exec('DROP TABLE IF EXISTS novi; DROP TABLE IF EXISTS vnasyane; CREATE TABLE vnasyane (seans TEXT NOT NULL); CREATE TABLE novi (n INTEGER PRIMARY KEY, broy INTEGER NOT NULL, indeks TEXT NOT NULL, danni TEXT NOT NULL)');
        this.sql.exec('INSERT INTO vnasyane VALUES (?)', seans);
      }
      let i = 0, paket = [], golemina = 0;
      const zapishi = () => {
        if (paket.length) this.sql.exec('INSERT OR REPLACE INTO novi VALUES (?, ?, ?, ?)', partida * 1000 + i++, paket.length, JSON.stringify(paket.map((s) => [s.id, s.adres, s.tarsene, s.lat, s.lng])), JSON.stringify(paket));
        paket = []; golemina = 0;
      };
      for (const s of redove) {
        const n = JSON.stringify(s).length;
        if (golemina + n > PAKET) zapishi();
        paket.push(s); golemina += n;
      }
      zapishi();
    });
    return { ok: true };
  }
  zavarshi(seans, broy) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.#ima('vnasyane') || this.sql.exec('SELECT seans FROM vnasyane').one().seans !== seans) return { status: 409, greshka: 'Друго внасяне е започнало след това.' };
      const { n } = this.sql.exec('SELECT coalesce(sum(broy), 0) AS n FROM novi').one();
      if (!n || n !== broy) return { status: 409, greshka: `Пристигнали са ${n} от ${broy} сгради. Старите данни остават.` };
      this.sql.exec('DROP TABLE IF EXISTS paketi; DROP TABLE IF EXISTS sgradi; ALTER TABLE novi RENAME TO paketi; DROP TABLE vnasyane');
      this.#indeks = null;
      return { ok: true, broy: n };
    });
  }
  #vsichki() {
    return (this.#indeks ??= this.#ima('paketi') ? this.sql.exec('SELECT n, indeks FROM paketi').toArray().flatMap(({ n, indeks }) => JSON.parse(indeks).map(([id, adres, tarsene, lat, lng]) => ({ id, adres, tarsene: ` ${dumiNa(tarsene.replace(` ${id.replaceAll('.', ' ')} `, ' ')).join(' ')} `, lat, lng, n }))) : []);
  }
  #tseli(namereni) {
    const paketi = new Map([...new Set(namereni.map((x) => x.n))].map((n) => [n, new Map(JSON.parse(this.sql.exec('SELECT danni FROM paketi WHERE n = ?', n).one().danni).map((s) => [s.id, s]))]));
    return namereni.map((x) => paketi.get(x.n).get(x.id));
  }
  /** Думите се търсят от началото им, а числата цели: „8“ не намира „18“ и „80“. */
  tarsi(q) {
    const tekst = String(q ?? ''), id = /\d{5}\.\d+\.\d+(\.\d+)?/.exec(tekst)?.[0];
    const dumi = dumiNa(tekst.toLowerCase().replace(/(^|[\s,])вх(од)?\.?\s*[а-я0-9]+(?=[\s,]|$)/g, ' ')).slice(0, 8);
    const tarseni = dumi.filter((d) => d !== 'бл').map((d) => (/^\d/.test(d) ? ` ${d} ` : ` ${d}`));
    if (!id && !tarseni.length) return [];
    const namereni = this.#vsichki().filter(id ? (s) => s.id === id || s.id.startsWith(`${id}.`) : (s) => tarseni.every((d) => s.tarsene.includes(d)));
    // Най-горе са адресите, в които въведеното стои едно до друго: „Витоша 1“ е улицата, а не районът.
    const dvoyki = dumi.slice(1).map((d, i) => `${dumi[i]} ${d} `), tochnost = new Map(namereni.map((s) => [s, dvoyki.filter((d) => s.tarsene.includes(d)).length]));
    return this.#tseli(namereni.sort((x, y) => tochnost.get(y) - tochnost.get(x) || poAdres(x.adres, y.adres)).slice(0, NAY_MNOGO)).map(kratko);
  }
  /** Сградите в изгледа, а когато са твърде много за рисуване, броят им по части: { grupi: [[ширина, дължина, брой]] }. */
  vKvadrat([yug, zapad, sever, iztok]) {
    const vatre = this.#vsichki().filter((s) => s.lat >= yug && s.lat <= sever && s.lng >= zapad && s.lng <= iztok);
    if (vatre.length <= NA_KARTATA) return { sgradi: this.#tseli(vatre).map(kratko) };
    const kletki = new Map(), nom = (x, ot, do_, n) => Math.min(n - 1, Math.floor(((x - ot) / (do_ - ot)) * n));
    for (const s of vatre) {
      const k = nom(s.lat, yug, sever, REDOVE) * KOLONI + nom(s.lng, zapad, iztok, KOLONI), g = kletki.get(k) ?? [0, 0, 0];
      g[0] += s.lat; g[1] += s.lng; g[2]++;
      kletki.set(k, g);
    }
    return { sgradi: [], grupi: [...kletki.values()].map(([lat, lng, n]) => [lat / n, lng / n, n]) };
  }
  sgrada(id) {
    const x = this.#vsichki().find((s) => s.id === id);
    if (!x) return { status: 404, greshka: 'Тази сграда я няма в данните от кадастъра.' };
    const [s] = this.#tseli([x]);
    return { ...kratko(s), obekti: s.obekti };
  }

  // ---- „spisak“
  zapishiNaseleno(x) {
    this.sql.exec('CREATE TABLE IF NOT EXISTS naseleni (ekatte TEXT PRIMARY KEY, ime TEXT NOT NULL, obshtina TEXT NOT NULL, broy INTEGER NOT NULL, kam TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL)');
    this.sql.exec('INSERT OR REPLACE INTO naseleni VALUES (?, ?, ?, ?, ?, ?, ?)', x.ekatte, x.ime, x.obshtina, x.broy, x.kam, x.lat, x.lng);
  }
  naseleni() { return this.#ima('naseleni') ? this.sql.exec('SELECT * FROM naseleni ORDER BY broy DESC').toArray() : []; }
  ima(ekatte) { return this.#ima('naseleni') && this.sql.exec('SELECT 1 FROM naseleni WHERE ekatte = ?', ekatte).toArray().length > 0; }
}
