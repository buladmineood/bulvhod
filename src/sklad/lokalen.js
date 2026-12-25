// Складът на примера: в самия Durable Object. Истински входове тук не се пазят.
export class Lokalen {
  constructor(storage) {
    this.sql = storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS kasa (n INTEGER PRIMARY KEY, zapis TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS moduli (n INTEGER PRIMARY KEY, zapis TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS portal (id INTEGER PRIMARY KEY CHECK (id = 1), s TEXT NOT NULL);
    `);
  }
  #dnevnik(koy) { return this.sql.exec(`SELECT zapis FROM ${koy} ORDER BY n`).toArray().map((r) => JSON.parse(r.zapis)); }
  async zaredi() {
    const [p] = this.sql.exec('SELECT s FROM portal').toArray();
    return p ? { portal: JSON.parse(p.s), kasa: this.#dnevnik('kasa'), moduli: this.#dnevnik('moduli') } : null;
  }
  /** Вика се вътре в транзакция. */
  zapishi(pred, sled) {
    for (const koy of ['kasa', 'moduli']) for (const z of (sled[koy] ?? []).slice(pred?.[koy]?.length ?? 0)) this.sql.exec(`INSERT INTO ${koy} (n, zapis) VALUES (?, ?)`, z.n, JSON.stringify(z));
    this.sql.exec('INSERT INTO portal (id, s) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET s = excluded.s', JSON.stringify(sled.portal));
  }
  iztriy() { for (const t of ['kasa', 'moduli', 'portal']) this.sql.exec(`DELETE FROM ${t}`); }
  chakat() { return 0; }
  async prati() {}
}
