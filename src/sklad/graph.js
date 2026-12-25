// Microsoft Graph: вход на приложението, повторение при натоварване и пакети от заявки.
const ADRES = 'https://graph.microsoft.com/v1.0';
const OPITI = 3, NAY_DALGO_CHAKANE = 5_000;
const VREMENNI = [429, 500, 502, 503, 504];
const chakay = (ms) => new Promise((r) => setTimeout(r, ms));

const b64url = (x) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Приложението се представя с подпис от своя сертификат. Организацията не допуска приложения с парола. */
export async function podpis({ klient, klyuch: lichen, sertifikat }, kade) {
  const pss = { name: 'RSA-PSS', hash: 'SHA-256' }, sega = Math.floor(Date.now() / 1000);
  const klyuch = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(lichen), (c) => c.charCodeAt(0)), pss, false, ['sign']);
  const t = [{ alg: 'PS256', typ: 'JWT', 'x5t#S256': sertifikat }, { aud: kade, iss: klient, sub: klient, jti: crypto.randomUUID(), nbf: sega - 60, exp: sega + 300 }].map((x) => b64url(JSON.stringify(x))).join('.');
  return `${t}.${b64url(await crypto.subtle.sign({ ...pss, saltLength: 32 }, klyuch, new TextEncoder().encode(t)))}`;
}

/** Съобщението е за дневника на Cloudflare: код и адрес, без съдържание. */
export class GreshkaGraph extends Error {
  constructor(status, kod, kade) { super(`Microsoft Graph ${status} ${kod} (${kade})`); this.status = status; }
}

export class Graph {
  #token = null;
  constructor(env) { this.env = env; }

  async #vzemiToken() {
    if (this.#token?.do > Date.now()) return this.#token.t;
    const { SP_TENANT, SP_KLIENT, SP_KLYUCH, SP_SERTIFIKAT } = this.env;
    if (!SP_TENANT || !SP_KLIENT || !SP_KLYUCH || !SP_SERTIFIKAT) throw new GreshkaGraph(0, 'липсват ключовете за Microsoft 365', 'вход');
    const kade = `https://login.microsoftonline.com/${SP_TENANT}/oauth2/v2.0/token`;
    const r = await fetch(kade, {
      method: 'POST',
      body: new URLSearchParams({ client_id: SP_KLIENT, client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer', client_assertion: await podpis({ klient: SP_KLIENT, klyuch: SP_KLYUCH, sertifikat: SP_SERTIFIKAT }, kade), scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
    });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) throw new GreshkaGraph(r.status, x.error ?? '', 'вход');
    this.#token = { t: x.access_token, do: Date.now() + (x.expires_in - 300) * 1000 };
    return this.#token.t;
  }

  async zayavka(metod, pat, telo, { vid = 'application/json', surovo = false } = {}) {
    const kade = `${metod} ${pat.replace(/\?.*/, '').replace(/^https:\/\/[^/]+/, '')}`;
    for (let opit = 1; ; opit++) {
      let r;
      try {
        r = await fetch(pat.startsWith('https://') ? pat : ADRES + pat, {
          method: metod, headers: { Authorization: `Bearer ${await this.#vzemiToken()}`, ...(telo && { 'Content-Type': vid }) }, body: telo && (vid === 'application/json' ? JSON.stringify(telo) : telo), ...(surovo && { redirect: 'manual' }),
        });
      } catch (g) {
        if (g instanceof GreshkaGraph) throw g;
        if (opit === OPITI) throw new GreshkaGraph(0, 'няма връзка', kade);
        await chakay(opit * 300);
        continue;
      }
      if (surovo && [200, 301, 302, 307].includes(r.status)) return r;
      if (r.status === 202) return r.headers.get('Location'); // приета работа и къде се следи тя
      if (r.ok) return r.status === 204 ? null : r.json();
      if (r.status === 401) this.#token = null;
      const pak = Number(r.headers.get('Retry-After')) * 1000 || opit * 500;
      const x = await r.json().catch(() => null);
      if (opit === OPITI || !(VREMENNI.includes(r.status) || r.status === 401) || pak > NAY_DALGO_CHAKANE) throw new GreshkaGraph(r.status, x?.error?.code ?? '', kade);
      await chakay(pak);
    }
  }

  kachi(pat, danni, vid) { return this.zayavka('PUT', pat, danni, { vid }); }
  /** Файлът идва от друг адрес с временна връзка; жетонът на приложението не отива там. */
  async svali(pat) {
    const r = await this.zayavka('GET', pat, undefined, { surovo: true }), d = r.status === 200 ? r : await fetch(r.headers.get('Location'));
    if (!d.ok) throw new GreshkaGraph(d.status, 'файлът не се отваря', 'файл');
    return d.arrayBuffer();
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
