// Входната точка: проверява сесията и препраща към входа. Правилата са в Vhod.
import { Registar, SESIYA_MS } from './registar.js';
import { Vhod } from './vhod.js';
import { pratiKod } from './pisma.js';
export { Registar, Vhod };

const PRIMEREN = 'primer';
const MAKS_TYALO = 256 * 1024; // колкото файл за нов вход с няколкостотин обекта
const otgovor = (x, status = 200, headers = {}) => Response.json(x, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const otkaz = (status, greshka) => otgovor({ greshka }, status);
const poshta = (x) => String(x ?? '').trim().toLowerCase();

/** Сравнение, което не издава по времето си колко знака съвпадат. */
async function ednakvi(a, b) {
  if (!b) return false;
  const [x, y] = await Promise.all([a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))));
  return x.reduce((r, v, i) => r | (v ^ y[i]), 0) === 0;
}
const tokenOt = (req) => /(?:^|;\s*)sesiya=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('Cookie') ?? '')?.[1] ?? null;
const biskvitka = (url, token, sekundi) => `sesiya=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sekundi}${url.protocol === 'https:' ? '; Secure' : ''}`;

async function tyalo(req) {
  const t = await req.text();
  if (t.length > MAKS_TYALO) return null;
  try { const x = JSON.parse(t); return x && typeof x === 'object' ? x : null; } catch { return null; }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const registar = ctx.exports.Registar.getByName('registar');
    const vhod = (id) => ctx.exports.Vhod.getByName(id);
    const put = url.pathname.replace(/^\/api\//, '').split('/');
    const pishe = req.method === 'POST';
    if (!pishe && req.method !== 'GET') return otkaz(405, 'Непозволен метод.');

    let t = null;
    if (pishe) {
      // Чужд сайт не може да прати JSON от името на влезлия човек.
      const origin = req.headers.get('Origin');
      if ((origin && origin !== url.origin) || !req.headers.get('Content-Type')?.startsWith('application/json')) return otkaz(403, 'Заявката не идва от БулВход.');
      t = await tyalo(req);
      if (!t) return otkaz(400, 'Заявката не може да се прочете.');
    }
    const napalniPrimera = async () => {
      const r = await vhod(PRIMEREN).nachalo();
      if (!r.greshka) await registar.obnovi(PRIMEREN, await vhod(PRIMEREN).imeyli());
      return r;
    };

    // ---- нов вход: вика го sharepoint/nov-vhod.ps1 с ключа на администратора
    if (pishe && url.pathname === '/api/admin/vhod') {
      if (!(await ednakvi(req.headers.get('Authorization') ?? '', env.ADMIN_KLYUCH && `Bearer ${env.ADMIN_KLYUCH}`))) return otkaz(404, 'Няма такъв адрес.');
      const primer = t.primer === true;
      if (primer ? !env.PRIMER || t.id !== PRIMEREN : t.id === PRIMEREN) return otkaz(422, 'Името „primer“ е само за примера при локална работа.');
      if (!/^[a-z0-9-]{2,40}$/.test(t.id ?? '') || !/^[\w.-]+,[0-9a-f-]{36},[0-9a-f-]{36}$/i.test(t.sayt ?? '')) return otkaz(422, 'Проверете името на входа и номера на сайта.');
      if (await registar.zaetSayt(t.sayt, t.id)) return otkaz(422, 'Този сайт вече е на друг вход. Всяка етажна собственост е в отделен сайт.');
      const r = await vhod(t.id).svarzhi(t.sayt, primer ? 'primer' : t.danni);
      if (r.greshka) return otkaz(r.status, r.greshka);
      await registar.zapishiSayt(t.id, t.sayt);
      await registar.obnovi(t.id, await vhod(t.id).imeyli());
      return otgovor(r);
    }

    // ---- вход и изход
    if (put.length === 1) {
      switch (`${req.method} ${put[0]}`) {
        case 'GET rezhim': {
          if (!env.PRIMER) return otgovor({ primer: false, otvoren: Boolean(env.OTVOREN) });
          if (await registar.prazen()) await napalniPrimera();
          const hora = await Promise.all((await vhod(PRIMEREN).imeyli()).map(async (imeyl) => ({ imeyl, ...(await vhod(PRIMEREN).koy(imeyl)) })));
          return otgovor({ primer: true, hora: hora.filter((x) => x.ime).map(({ imeyl, ime, roli }) => ({ imeyl, ime, roli })) });
        }
        case 'POST kod': {
          if (!env.PRIMER && !env.OTVOREN) return otkaz(503, 'Входът още не е отворен.');
          if (env.PRIMER && await registar.prazen()) await napalniPrimera();
          const samoPrimer = Boolean(env.PRIMER) && (await registar.vhodove(poshta(t.imeyl))).every((id) => id === PRIMEREN);
          const kod = await registar.novKod(poshta(t.imeyl), samoPrimer);
          // Без изчакване: по времето на отговора не личи дали имейлът е познат.
          if (kod && !samoPrimer) ctx.waitUntil(pratiKod(env, poshta(t.imeyl), kod));
          // Кодът се показва само в примера. Отговорът иначе е еднакъв за познат и непознат имейл.
          return otgovor({ ok: true, ...(kod && samoPrimer && { kod }) });
        }
        case 'POST vlez': {
          const token = await registar.vlez(poshta(t.imeyl), String(t.kod ?? '').replace(/\s/g, ''));
          return token
            ? otgovor({ ok: true }, 200, { 'Set-Cookie': biskvitka(url, token, SESIYA_MS / 1000) })
            : otkaz(401, 'Кодът е грешен или е изтекъл. Проверете го или поискайте нов.');
        }
        case 'POST izlez': {
          const token = tokenOt(req);
          if (token) await registar.izlez(token);
          return otgovor({ ok: true }, 200, { 'Set-Cookie': biskvitka(url, '', 0) });
        }
      }
    }

    // ---- оттук нататък само с влизане
    const token = tokenOt(req);
    const imeyl = token && (await registar.koy(token));
    if (!imeyl) return otkaz(401, 'Влезте отново.');
    const vhodove = await registar.vhodove(imeyl);

    if (!pishe && put.length === 1 && put[0] === 'az') {
      const spisak = await Promise.all(vhodove.map(async (id) => ({ id, ...(await vhod(id).koy(imeyl)) })));
      if (spisak.length && spisak.every((x) => x.status === 503)) return otkaz(503, spisak[0].greshka);
      return otgovor({ primer: Boolean(env.PRIMER), vhodove: spisak.filter((x) => x.ime) });
    }
    if (put[0] !== 'v' || put.length !== 3) return otkaz(404, 'Няма такъв адрес.');
    const [, id, kakvo] = put;
    if (!vhodove.includes(id)) return otkaz(403, 'Нямате достъп до този вход.');
    const v = vhod(id);
    if (pishe && kakvo !== 'otnachalo' && !/^[\w-]{16,64}$/.test(t.klyuch ?? '')) return otkaz(400, 'Липсва ключ на заявката.');

    let r;
    if (kakvo === 'portal') {
      r = pishe ? await v.zapishiPortal(imeyl, t.komanda, t.klyuch) : await v.portal(imeyl);
      if (pishe && !r.greshka) { await registar.obnovi(id, await v.imeyli()); r = await v.portal(imeyl); if (r.status === 403) r = { bezDostap: true }; }
    } else if (kakvo === 'kasa') r = pishe ? await v.zapishiKasa(imeyl, t.komanda, t.klyuch, Number(t.ot) || 0) : await v.kasa(imeyl);
    else if (kakvo === 'otnachalo' && pishe && env.PRIMER && id === PRIMEREN) r = await napalniPrimera();
    else return otkaz(404, 'Няма такъв адрес.');
    return r.greshka ? otkaz(r.status, r.greshka) : otgovor(r);
  },
};
