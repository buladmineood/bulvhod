// Имитация на Microsoft Graph: списъци, уникален ключ, страници, пакети и сривове по поръчка.
import { env } from 'cloudflare:workers';
import opis from '../../sharepoint/spisatsi.json';

const SAYT = (pat) => `test.sharepoint.com,${pat.replace(/\W/g, '').padEnd(8, '0').slice(-8)}-0000-4000-8000-000000000000,00000000-0000-4000-8000-000000000001`;

// Като Microsoft: пуска само с верен подпис от сертификата.
async function verenPodpis(telo, kade) {
  const ot = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  const x = new URLSearchParams(String(telo)), [a, b, p] = x.get('client_assertion').split('.');
  const [h, c] = [a, b].map((s) => JSON.parse(new TextDecoder().decode(ot(s)))), sega = Date.now() / 1000;
  const k = await crypto.subtle.importKey('jwk', JSON.parse(env.PROBA_JAVEN), { name: 'RSA-PSS', hash: 'SHA-256' }, false, ['verify']);
  return !x.has('client_secret') && h.alg === 'PS256' && h['x5t#S256'] === 'test-otpechatak' && c.aud === kade && c.iss === 'test-klient' && c.sub === c.iss && c.nbf <= sega && c.exp > sega
    && crypto.subtle.verify({ name: 'RSA-PSS', saltLength: 32 }, k, ot(p), new TextEncoder().encode(`${a}.${b}`));
}

export function graph() {
  const g = { saytove: new Map(), zayavki: 0, spryan: false, izgubiOtgovor: 0, ogranichi: 0, otkazhiRed: null, pisma: [], faylove: new Map(), telefoni: [], otkazhiPisma: false, noviSaytove: [], bavenSayt: 0, bezSazdavane: false };
  g.nov = (sayt) => g.saytove.set(sayt, new Map(opis.spisatsi.map((x) => [x.ime, []])));
  g.redove = (sayt, ime) => g.saytove.get(sayt).get(ime);
  const otg = (status, body, headers) => ({ status, body, headers });
  let id = 0;

  function edna(metod, url, telo) {
    const u = new URL(url, 'https://graph.microsoft.com/v1.0/');
    const poPat = /^\/v1\.0\/sites\/test\.sharepoint\.com:(\/sites\/[\w-]+)$/.exec(decodeURIComponent(u.pathname));
    if (poPat) {
      const x = SAYT(poPat[1]);
      if (!g.saytove.has(x) || g.bavenSayt-- > 0) return otg(403, { error: { code: 'accessDenied' } });
      return otg(200, { id: x });
    }
    const m = /\/sites\/([^/]+)\/lists(?:\/([^/]+)\/items(?:\/(\d+)\/fields)?)?$/.exec(decodeURIComponent(u.pathname));
    const s = m && g.saytove.get(m[1]);
    if (!s) return otg(403, { error: { code: 'accessDenied' } });
    if (!m[2] && metod === 'POST') {
      const { ime } = opis.spisatsi.find((x) => x.ime === telo.displayName);
      if (s.has(ime) || !telo.columns.find((c) => c.name === 'Klyuch').enforceUniqueValues) return otg(409, { error: { code: 'nameAlreadyExists' } });
      s.set(ime, []);
      return otg(201, {});
    }
    if (!m[2]) return otg(200, { value: [...s.keys()].map((ime) => ({ id: `L-${opis.spisatsi.find((x) => x.ime === ime).id}`, displayName: ime })) });
    const { ime } = opis.spisatsi.find((x) => `L-${x.id}` === m[2]);
    const r = s.get(ime);
    const dalgo = Object.entries(telo?.fields ?? telo ?? {}).some(([k, x]) => typeof x === 'string' && !k.startsWith('Zapis') && x.length > 255);
    if (dalgo || (metod !== 'GET' && g.otkazhiRed === ime)) return otg(400, { error: { code: 'invalidRequest' } });
    if (metod === 'POST') {
      if (r.some((x) => x.fields.Klyuch === telo.fields.Klyuch)) return otg(400, { error: { code: 'invalidRequest' } });
      r.push({ id: String(++id), fields: { ...telo.fields } });
      return otg(201, { id: String(id) });
    }
    if (metod === 'PATCH') { Object.assign(r.find((x) => x.id === m[3]).fields, telo); return otg(200, {}); }
    const f = /^fields\/Klyuch eq '(.*)'$/.exec(u.searchParams.get('$filter') ?? '');
    if (f) return otg(200, { value: r.filter((x) => x.fields.Klyuch === f[1].replaceAll("''", "'")) });
    const ot = Number(u.searchParams.get('$skiptoken') ?? 0), STR = 7; // къса страница, за да се минава по nextLink
    if (ot + STR < r.length) u.searchParams.set('$skiptoken', ot + STR);
    return otg(200, { value: structuredClone(r.slice(ot, ot + STR)), ...(ot + STR < r.length && { '@odata.nextLink': u.href }) });
  }
  g.fetch = async (vhod, init = {}) => {
    const url = String(vhod?.url ?? vhod);
    if (url.startsWith('https://login.microsoftonline.com/test-tenant/')) return await verenPodpis(init.body, url) ? Response.json({ access_token: 'token', expires_in: 3600 }) : Response.json({ error: 'invalid_client' }, { status: 401 });
    if (url.startsWith('https://svalyane.test/')) return init.headers ? Response.json({}, { status: 400 }) : new Response(g.faylove.get(decodeURIComponent(url.slice(22))));
    if (/^https:\/\/(fcm\.googleapis\.com)\//.test(url)) { g.telefoni.push({ url, ...init }); return new Response(null, { status: url.endsWith('mahnat') ? 410 : 201 }); }
    if (!url.startsWith('https://graph.microsoft.com/')) throw new Error(`Неочаквана заявка към ${url}`);
    if (init.headers?.Authorization !== 'Bearer token') return Response.json({}, { status: 401 });
    g.zayavki++;
    if (g.spryan) return Response.json({ error: { code: 'serviceNotAvailable' } }, { status: 503, headers: { 'Retry-After': '60' } });
    if (g.ogranichi > 0) { g.ogranichi--; return Response.json({ error: { code: 'activityLimitReached' } }, { status: 429, headers: { 'Retry-After': '0.01' } }); }
    const fayl = /\/drive\/root:\/(.+):\/content$/.exec(decodeURIComponent(url));
    if (fayl) {
      if (init.method === 'PUT') { g.faylove.set(fayl[1], init.body); return Response.json({}, { status: 201 }); }
      return new Response(null, { status: 302, headers: { Location: `https://svalyane.test/${encodeURIComponent(fayl[1])}` } });
    }
    const telo = init.body ? JSON.parse(init.body) : undefined;
    if (url.endsWith('/$batch')) {
      if (telo.requests.length > 20) return Response.json({ error: { code: 'badRequest' } }, { status: 400 });
      const responses = telo.requests.map((r) => ({ id: r.id, ...edna(r.method, `https://graph.microsoft.com/v1.0${r.url}`, r.body) })).reverse(); // редът не е гарантиран
      if (g.izgubiOtgovor > 0) { g.izgubiOtgovor--; return Response.json({ error: { code: 'gatewayTimeout' } }, { status: 504, headers: { 'Retry-After': '60' } }); }
      return Response.json({ responses });
    }
    if (url.endsWith('/sendMail')) {
      if (g.otkazhiPisma || !url.endsWith('/users/no-reply@bulvhod.eu/sendMail')) return Response.json({ error: { code: 'ErrorAccessDenied' } }, { status: 403 });
      g.pisma.push(telo);
      return new Response(null, { status: 202 });
    }
    if (url === 'https://graph.microsoft.com/beta/sites') {
      if (g.bezSazdavane) return Response.json({ error: { code: 'accessDenied' } }, { status: 403 });
      g.noviSaytove.push(telo);
      g.saytove.set(SAYT(new URL(telo.webUrl).pathname), new Map());
      return new Response(null, { status: 202, headers: { Location: 'https://graph.microsoft.com/beta/sites/getOperationStatus(operationId=1)' } });
    }
    if (url.includes('getOperationStatus')) return Response.json({ status: 'running' });
    const r = edna(init.method ?? 'GET', url, telo);
    return Response.json(r.body, { status: r.status });
  };
  return g;
}
