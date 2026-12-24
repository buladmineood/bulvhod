// Складът на примера: в самия Durable Object. Истински входове тук не се пазят.
export class Lokalen {
  constructor(storage) {
    this.sql = storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS kasa (n INTEGER PRIMARY KEY, zapis TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS portal (id INTEGER PRIMARY KEY CHECK (id = 1), s TEXT NOT NULL);
    `);
  }
  async zaredi() {
    const [p] = this.sql.exec('SELECT s FROM portal').toArray();
    return p ? { portal: JSON.parse(p.s), kasa: this.sql.exec('SELECT zapis FROM kasa ORDER BY n').toArray().map((r) => JSON.parse(r.zapis)) } : null;
  }
  /** Вика се вътре в транзакция. */
  zapishi(pred, sled) {
    for (const z of sled.kasa.slice(pred?.kasa.length ?? 0)) this.sql.exec('INSERT INTO kasa (n, zapis) VALUES (?, ?)', z.n, JSON.stringify(z));
    this.sql.exec('INSERT INTO portal (id, s) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET s = excluded.s', JSON.stringify(sled.portal));
  }
  iztriy() { this.sql.exec('DELETE FROM kasa'); this.sql.exec('DELETE FROM portal'); }
  chakat() { return 0; }
  async prati() {}
}
