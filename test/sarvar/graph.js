// Имитация на Microsoft Graph: списъци, уникален ключ, страници, пакети и сривове по поръчка.
import opis from '../../sharepoint/spisatsi.json';

export function graph() {
  const g = { saytove: new Map(), zayavki: 0, spryan: false, izgubiOtgovor: 0, ogranichi: 0, otkazhiRed: null, pisma: [], otkazhiPisma: false };
  g.nov = (sayt) => g.saytove.set(sayt, new Map(opis.spisatsi.map((x) => [x.ime, []])));
  g.redove = (sayt, ime) => g.saytove.get(sayt).get(ime);
  const otg = (status, body, headers) => ({ status, body, headers });
  let id = 0;

  function edna(metod, url, telo) {
    const u = new URL(url, 'https://graph.microsoft.com/v1.0/');
    const m = /\/sites\/([^/]+)\/lists(?:\/([^/]+)\/items(?:\/(\d+)\/fields)?)?$/.exec(decodeURIComponent(u.pathname));
    const s = m && g.saytove.get(m[1]);
    if (!s) return otg(403, { error: { code: 'accessDenied' } });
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
    if (url.startsWith('https://login.microsoftonline.com/test-tenant/')) return Response.json({ access_token: 'token', expires_in: 3600 });
    if (!url.startsWith('https://graph.microsoft.com/')) throw new Error(`Неочаквана заявка към ${url}`);
    if (init.headers?.Authorization !== 'Bearer token') return Response.json({}, { status: 401 });
    g.zayavki++;
    if (g.spryan) return Response.json({ error: { code: 'serviceNotAvailable' } }, { status: 503, headers: { 'Retry-After': '60' } });
    if (g.ogranichi > 0) { g.ogranichi--; return Response.json({ error: { code: 'activityLimitReached' } }, { status: 429, headers: { 'Retry-After': '0.01' } }); }
    const telo = init.body ? JSON.parse(init.body) : undefined;
    if (url.endsWith('/$batch')) {
      if (telo.requests.length > 20) return Response.json({ error: { code: 'badRequest' } }, { status: 400 });
      const responses = telo.requests.map((r) => ({ id: r.id, ...edna(r.method, `https://graph.microsoft.com/v1.0${r.url}`, r.body) })).reverse(); // редът не е гарантиран
      if (g.izgubiOtgovor > 0) { g.izgubiOtgovor--; return Response.json({ error: { code: 'gatewayTimeout' } }, { status: 504, headers: { 'Retry-After': '60' } }); }
      return Response.json({ responses });
    }
    if (url.endsWith('/sendMail')) {
      if (g.otkazhiPisma || !url.endsWith('/users/vhod@bulvhod.eu/sendMail')) return Response.json({ error: { code: 'ErrorAccessDenied' } }, { status: 403 });
      g.pisma.push(telo);
      return new Response(null, { status: 202 });
    }
    const r = edna(init.method ?? 'GET', url, telo);
    return Response.json(r.body, { status: r.status });
  };
  return g;
}
