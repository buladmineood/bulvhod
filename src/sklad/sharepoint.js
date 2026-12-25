// Складът на истинските входове: сайтът на етажната собственост в SharePoint.
// Записът първо влиза в опашка в Durable Object, после се прехвърля и се маха от нея.
// Така приетото плащане не се губи, ако SharePoint не отговаря.
import opis from '../../sharepoint/spisatsi.json';
import { Graph, GreshkaGraph } from './graph.js';
import { spisatsi } from './nov-sayt.js';
import { IZTOCHNITSI, otRedove, razlika } from '../redove.js';

const PAKET = 20;
const PRESEN_MS = 10 * 60_000; // след толкова се чете наново, за да се видят и поправки направо в SharePoint
const uspeh = (r) => r.status >= 200 && r.status < 300;

export class SharePoint {
  #spisatsi = null; #sega = null; #zaredeno = 0; #zarezhda = null;
  constructor(storage, env, sayt) {
    this.storage = storage; this.sql = storage.sql; this.sayt = sayt;
    this.graph = new Graph(env);
    this.sql.exec('CREATE TABLE IF NOT EXISTS opashka (id INTEGER PRIMARY KEY AUTOINCREMENT, red TEXT NOT NULL, opit INTEGER NOT NULL DEFAULT 0)');
  }

  async #adres(spisak) {
    if (!this.#spisatsi) {
      const vzemi = async () => new Map((await this.graph.vsichki(`/sites/${this.sayt}/lists?$select=id,displayName`)).map((x) => [x.displayName, x.id]));
      let poIme = await vzemi();
      // Сайт отпреди последните списъци: прави ги само ако входът вече е там, а не при объркан сайт.
      if (poIme.has(opis.spisatsi[0].ime) && opis.spisatsi.some((x) => !poIme.has(x.ime))) { await spisatsi(this.graph, this.sayt); poIme = await vzemi(); }
      const lipsvat = opis.spisatsi.filter((x) => !poIme.has(x.ime)).map((x) => x.ime);
      if (lipsvat.length) throw new GreshkaGraph(404, `липсват списъци: ${lipsvat.join(', ')}`, 'сайт');
      this.#spisatsi = new Map(opis.spisatsi.map((x) => [x.id, poIme.get(x.ime)]));
    }
    return `/sites/${this.sayt}/lists/${this.#spisatsi.get(spisak)}/items`;
  }

  async zaredi() {
    if (this.#sega && (Date.now() - this.#zaredeno < PRESEN_MS || this.chakat())) return this.#sega;
    this.#zarezhda ??= this.#procheti().finally(() => { this.#zarezhda = null; });
    return this.#zarezhda;
  }
  async #procheti() {
    const poleta = {};
    for (const k of IZTOCHNITSI) { // един по един: SharePoint ограничава едновременните заявки
      const redove = await this.graph.vsichki(`${await this.#adres(k)}?$expand=fields&$top=1000`);
      poleta[k] = new Map(redove.map((x) => [x.fields.Klyuch, x.fields]));
    }
    // Каквото още чака в опашката, е по-ново от прочетеното.
    for (const { red } of this.sql.exec('SELECT red FROM opashka ORDER BY id').toArray()) {
      const x = JSON.parse(red);
      poleta[x.spisak]?.set(x.klyuch, x.poleta);
    }
    this.#sega = otRedove(Object.fromEntries(Object.entries(poleta).map(([k, m]) => [k, [...m.values()]])));
    this.#zaredeno = Date.now();
    return this.#sega;
  }

  // ---- прикачените файлове: в библиотеката на сайта
  #pat(f) { return `/sites/${this.sayt}/drive/root:/${encodeURIComponent('БулВход, файлове')}/${encodeURIComponent(`${f.id}-${f.ime.replace(/["*:<>?/\\|#%]/g, '_')}`)}:/content`; }
  kachiFayl(f, danni) { return this.graph.kachi(this.#pat(f), danni, f.vid); }
  svaliFayl(f) { return this.graph.svali(this.#pat(f)); }

  /** Вика се вътре в транзакция. */
  zapishi(pred, sled) { for (const r of razlika(pred, sled)) this.sql.exec('INSERT INTO opashka (red) VALUES (?)', JSON.stringify(r)); }
  prieto(sled) { this.#sega = sled; this.#zaredeno = Date.now(); }
  chakat() { return this.sql.exec('SELECT COUNT(*) AS n FROM opashka').one().n; }

  /** Прехвърля опашката. Спира при първата грешка; останалото чака следващия опит. */
  async prati() {
    for (;;) {
      const klyuchove = new Set(), paket = [];
      for (const r of this.sql.exec('SELECT id, red, opit FROM opashka ORDER BY id LIMIT ?', PAKET).toArray()) {
        const x = { ...r, red: JSON.parse(r.red) }, k = `${x.red.spisak}|${x.red.klyuch}`;
        if (klyuchove.has(k)) break; // втора промяна на същия ред е за следващия пакет
        klyuchove.add(k); paket.push(x);
      }
      if (paket.length === 0) return;
      // Ако отговор се изгуби, редът може вече да е записан: при втори опит първо се търси.
      const novi = paket.filter((x) => x.red.nov && x.opit === 0), drugi = paket.filter((x) => !novi.includes(x));
      this.storage.transactionSync(() => { for (const x of paket) this.sql.exec('UPDATE opashka SET opit = opit + 1 WHERE id = ?', x.id); });
      const provaleni = await this.#dobavi(novi);
      const greshki = await this.#obnovi([...provaleni, ...drugi]);
      if (greshki.length) throw greshki[0];
    }
  }
  #gotovo(x) { this.sql.exec('DELETE FROM opashka WHERE id = ?', x.id); }
  async #dobavi(redove) {
    const otg = await this.graph.paket(await Promise.all(redove.map(async ({ red }) => ({ metod: 'POST', pat: await this.#adres(red.spisak), telo: { fields: red.poleta } }))));
    const ne = [];
    otg.forEach((r, i) => { if (uspeh(r)) this.#gotovo(redove[i]); else ne.push(redove[i]); });
    return ne;
  }
  async #obnovi(redove) {
    const ima = await this.graph.paket(await Promise.all(redove.map(async ({ red }) => ({
      metod: 'GET', pat: `${await this.#adres(red.spisak)}?$select=id&$filter=${encodeURIComponent(`fields/Klyuch eq '${red.klyuch.replaceAll("'", "''")}'`)}`,
    }))));
    const losh = ima.find((r) => !uspeh(r));
    if (losh) return [new GreshkaGraph(losh.status, losh.body?.error?.code ?? '', 'търсене')];
    const zayavki = await Promise.all(redove.map(async ({ red }, i) => {
      const id = ima[i].body.value[0]?.id, a = await this.#adres(red.spisak);
      return id ? { metod: 'PATCH', pat: `${a}/${id}/fields`, telo: red.poleta } : { metod: 'POST', pat: a, telo: { fields: red.poleta } };
    }));
    const greshki = [];
    (await this.graph.paket(zayavki)).forEach((r, i) => { if (uspeh(r)) this.#gotovo(redove[i]); else greshki.push(new GreshkaGraph(r.status, r.body?.error?.code ?? '', redove[i].red.spisak)); });
    return greshki;
  }
}
