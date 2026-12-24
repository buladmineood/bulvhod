// Microsoft Graph: вход на приложението, повторение при натоварване и пакети от заявки.
const ADRES = 'https://graph.microsoft.com/v1.0';
const OPITI = 3, NAY_DALGO_CHAKANE = 5_000;
const VREMENNI = [429, 500, 502, 503, 504];
const chakay = (ms) => new Promise((r) => setTimeout(r, ms));

/** Съобщението е за дневника на Cloudflare: код и адрес, без съдържание. */
export class GreshkaGraph extends Error {
  constructor(status, kod, kade) { super(`Microsoft Graph ${status} ${kod} (${kade})`); this.status = status; }
}

export class Graph {
  #token = null;
  constructor(env) { this.env = env; }

  async #vzemiToken() {
    if (this.#token?.do > Date.now()) return this.#token.t;
    const { SP_TENANT, SP_KLIENT, SP_TAYNA } = this.env;
    if (!SP_TENANT || !SP_KLIENT || !SP_TAYNA) throw new GreshkaGraph(0, 'липсват SP_TENANT, SP_KLIENT и SP_TAYNA', 'вход');
    const r = await fetch(`https://login.microsoftonline.com/${SP_TENANT}/oauth2/v2.0/token`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: SP_KLIENT, client_secret: SP_TAYNA, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
    });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) throw new GreshkaGraph(r.status, x.error ?? '', 'вход');
    this.#token = { t: x.access_token, do: Date.now() + (x.expires_in - 300) * 1000 };
    return this.#token.t;
  }

  async zayavka(metod, pat, telo) {
    const kade = `${metod} ${pat.replace(/\?.*/, '').replace(/^https:\/\/[^/]+/, '')}`;
    for (let opit = 1; ; opit++) {
      let r;
      try {
        r = await fetch(pat.startsWith('https://') ? pat : ADRES + pat, {
          method: metod, headers: { Authorization: `Bearer ${await this.#vzemiToken()}`, ...(telo && { 'Content-Type': 'application/json' }) }, body: telo && JSON.stringify(telo),
        });
      } catch (g) {
        if (g instanceof GreshkaGraph) throw g;
        if (opit === OPITI) throw new GreshkaGraph(0, 'няма връзка', kade);
        await chakay(opit * 300);
        continue;
      }
      if (r.ok) return r.status === 204 || r.status === 202 ? null : r.json(); // без съдържание
      if (r.status === 401) this.#token = null;
      const pak = Number(r.headers.get('Retry-After')) * 1000 || opit * 500;
      const x = await r.json().catch(() => null);
      if (opit === OPITI || !(VREMENNI.includes(r.status) || r.status === 401) || pak > NAY_DALGO_CHAKANE) throw new GreshkaGraph(r.status, x?.error?.code ?? '', kade);
      await chakay(pak);
    }
  }

  /** До 20 заявки наведнъж. Връща отговорите по реда на заявките, и неуспешните. */
  async paket(zayavki) {
    if (zayavki.length === 0) return [];
    const { responses } = await this.zayavka('POST', '/$batch', {
      requests: zayavki.map(({ metod, pat, telo }, i) => ({ id: String(i), method: metod, url: pat, ...(telo && { headers: { 'Content-Type': 'application/json' }, body: telo }) })),
    });
    return zayavki.map((_, i) => responses.find((r) => r.id === String(i)) ?? { status: 0, body: null });
  }

  async vsichki(pat) {
    const redove = [];
    for (let sledvasht = pat; sledvasht;) {
      const x = await this.zayavka('GET', sledvasht);
      redove.push(...x.value);
      sledvasht = x['@odata.nextLink'];
    }
    return redove;
  }
}
