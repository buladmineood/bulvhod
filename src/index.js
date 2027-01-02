// Входната точка: проверява сесията и препраща. Правилата са в Vhod, Platforma и Registar.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { Registar, SESIYA_MS, ZAPOMNENA_MS, slucheen } from './registar.js';
import { Vhod } from './vhod.js';
import { Platforma } from './platforma.js';
import { Parolnik } from './parola.js';
import { Kadastar } from './kadastar.js';
import * as pisma from './pisma.js';
import { obekt } from './obekti.js';
import { validenPeriod } from '../public/kasa/src/dati.js';
import * as oauth from './oauth.js';
import { razprati } from './izvestiya.js';
import { verenKraj } from './telefon.js';
import { VIDOVE as VIDOVE_ZAPITVANE, nomer as nomerZapitvane } from '../public/obshto/zapitvaniya.js';
import { mozhe, ZA_KOMANDA, ROLI as ROLI_OPERATOR } from '../public/operator/src/prava.js';
import { granitsa } from '../public/abonament/src/niva.js';
import { obrabotvane } from './obrabotvane.js';
export { Registar, Vhod, Platforma, Parolnik, Kadastar };

/** Само за id.buladmin.eu, през вътрешна връзка между двата Worker-а. По интернет няма адрес, който да води тук. */
export class LichniDanni extends WorkerEntrypoint {
  obrabotvane(chovek) { return obrabotvane(this.ctx.exports, chovek); }
  /** За известие за промяна в политика: кой го получава и за кои документи. Само имейл и име. */
  poluchateli(dok) { return obekt(this.ctx.exports, 'Registar', 'registar').poluchateli(dok); }
}

const BEZ_DANNI = 'За да продължите, отбележете, че сте прочели политиката за лични данни.';
const PRIMEREN = 'primer', DEN = 86_400_000;
const MAKS_TYALO = 256 * 1024; // колкото регистрация с няколкостотин обекта
const MAKS_KADASTAR = 2 * 1024 * 1024; // само за вносителя на кадастъра
const MAKS_FAKTURA = 1024 * 1024; // PDF за прикачване към писмото
const MAKS_FAYL = 5 * 1024 * 1024; // снимка или PDF към запис; идва като байтове, не като JSON
const PISMA_NAVEDNAZH = 20, PISMA_NA_DEN = 500;
const POKANI_NAVEDNAZH = 10; // всяко писмо е отделна заявка към Microsoft
const otgovor = (x, status = 200, headers = {}) => Response.json(x, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const otkaz = (status, greshka) => otgovor({ greshka }, status);
const kato = (r) => (r.greshka ? otkaz(r.status, r.greshka) : otgovor(r));
const poshta = (x) => String(x ?? '').trim().toLowerCase();
const imeylLi = (m) => m.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(m);

/** Сравнение, което не издава по времето си колко знака съвпадат. */
async function ednakvi(a, b) {
  if (!b) return false;
  const [x, y] = await Promise.all([a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))));
  return x.reduce((r, v, i) => r | (v ^ y[i]), 0) === 0;
}
const otpechatakUrl = async (t) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const otBiskvitka = (req, ime) => new RegExp(`(?:^|;\\s*)${ime}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('Cookie') ?? '')?.[1] ?? null;
const biskvitka = (url, token, sekundi, ime = 'sesiya') => `${ime}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sekundi}${url.protocol === 'https:' ? '; Secure' : ''}`;

/** „Chrome на Windows“: колкото човек да познае устройството си. */
function ustroystvoNa(req) {
  const u = req.headers.get('User-Agent') ?? '', prilozhenie = /^BulVhod\/[\d.]+ \((Android|iOS)/.exec(u)?.[1];
  if (prilozhenie) return `Приложението на ${prilozhenie === 'iOS' ? 'iPhone' : 'Android'}`;
  const koe = (d) => d.find(([re]) => re.test(u))?.[1];
  const b = koe([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]) ?? 'Браузър';
  const o = koe([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/Linux/, 'Linux']]);
  return o ? `${b} на ${o}` : b;
}

/** Какво не ѝ е наред на паролата, или празно. */
function slabaParola(p, imeyl) {
  if (p.length < 10 || p.length > 200) return 'Паролата трябва да е поне 10 знака.';
  const ime = imeyl.split('@')[0];
  return (ime.length > 3 && p.toLowerCase().includes(ime)) || /^(.)\1+$/.test(p) ? 'Изберете парола, която не съдържа имейла Ви и не е един повторен знак.' : '';
}

const imeNaFayl = (req) => { try { return decodeURIComponent(req.headers.get('X-Ime') ?? ''); } catch { return ''; } };
async function tyalo(req, maks) {
  const t = await req.text();
  if (t.length > maks) return null;
  try { const x = JSON.parse(t); return x && typeof x === 'object' ? x : null; } catch { return null; }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), ip = req.headers.get('CF-Connecting-IP');
    const registar = obekt(ctx.exports, 'Registar', 'registar'), platforma = obekt(ctx.exports, 'Platforma', 'platforma');
    const vhod = (id) => obekt(ctx.exports, 'Vhod', id);
    const parolnik = () => obekt(ctx.exports, 'Parolnik', `p${crypto.getRandomValues(new Uint8Array(1))[0] % 8}`);
    const kadastar = (ekatte) => obekt(ctx.exports, 'Kadastar', ekatte);
    const put = url.pathname.replace(/^\/api\//, '').split('/');
    const pishe = req.method === 'POST';
    if (!pishe && req.method !== 'GET') return otkaz(405, 'Непозволен метод.');

    let t = null;
    const eFayl = pishe && put[0] === 'v' && put.length === 3 && put[2] === 'fayl';
    if (eFayl) {
      // Собственият хедър го праща само нашата страница: чужд сайт би получил отказ от браузъра.
      const origin = req.headers.get('Origin');
      if ((origin && origin !== url.origin) || req.headers.get('X-BulVhod') !== '1') return otkaz(403, 'Заявката не идва от БулВход.');
      if (Number(req.headers.get('Content-Length')) > MAKS_FAYL) return otkaz(422, 'Файлът е над 5 MB.');
    } else if (pishe) {
      // Чужд сайт не може да прати JSON от името на влезлия човек.
      const origin = req.headers.get('Origin');
      if ((origin && origin !== url.origin) || !req.headers.get('Content-Type')?.startsWith('application/json')) return otkaz(403, 'Заявката не идва от БулВход.');
      t = await tyalo(req, { '/api/admin/kadastar': MAKS_KADASTAR, '/api/op/dokument': MAKS_FAKTURA }[url.pathname] ?? MAKS_TYALO);
      if (!t) return otkaz(400, 'Заявката не може да се прочете.');
    }
    const napalniPrimera = async () => {
      const r = await vhod(PRIMEREN).nachalo();
      if (!r.greshka) await registar.obnovi(PRIMEREN, await vhod(PRIMEREN).imeyli());
      return r;
    };
    const otpechatakLi = (x) => (/^[\w-]{43}$/.test(x ?? '') ? x : null); // от приложението за телефон, за ключа, който знае само то
    const izpratiVrazka = async (imeyl, bezGranitsa = false, prilozhenie = null) => {
      const v = await registar.novaVrazka(imeyl, { ip, bezGranitsa });
      // Без изчакване: по времето на отговора не личи дали писмото е изпратено.
      if (v) ctx.waitUntil(pisma.pratiVrazka(env, imeyl, { ...v, prilozhenie }));
      return v;
    };
    const klyuchUstroystvo = otBiskvitka(req, 'ustroystvo') ?? slucheen(), otkade = (zapomni) => ({ ustroystvo: ustroystvoNa(req), klyuchUstroystvo, zapomni: zapomni === true });
    /** Бисквитките след влизане и писмото, ако устройството е ново. */
    const sledVhod = ({ token, novo }, imeyl, zapomni) => {
      if (novo) ctx.waitUntil(pisma.novoUstroystvo(env, imeyl, ustroystvoNa(req)));
      return [biskvitka(url, token, (zapomni === true ? ZAPOMNENA_MS : SESIYA_MS) / 1000), biskvitka(url, klyuchUstroystvo, 400 * 86_400, 'ustroystvo')];
    };
    const vlyazal = (x, imeyl, zapomni) => { const r = otgovor({ ok: true, ...(x.chakaKod && { kod: true }) }); for (const b of sledVhod(x, imeyl, zapomni)) r.headers.append('Set-Cookie', b); return r; };

    // ---- за скриптовете в sharepoint/, с ключа на администратора
    if (pishe && put[0] === 'admin' && put.length === 2) {
      if (!(await ednakvi(req.headers.get('Authorization') ?? '', env.ADMIN_KLYUCH && `Bearer ${env.ADMIN_KLYUCH}`))) return otkaz(404, 'Няма такъв адрес.');
      const saytVeren = /^[\w.-]+,[0-9a-f-]{36},[0-9a-f-]{36}$/i.test(t.sayt ?? '');
      if (put[1] === 'kadastar') {
        if (!/^\d{5}$/.test(t.ekatte ?? '') || !/^[\w-]{8,60}$/.test(t.seans ?? '')) return otkaz(422, 'Проверете ЕКАТТЕ и номера на внасянето.');
        if (Array.isArray(t.redove) && Number.isInteger(t.partida)) return kato(await kadastar(t.ekatte).vnesi(t.seans, t.partida, t.redove));
        if (t.q) return otgovor({ sgradi: await kadastar(t.ekatte).tarsi(String(t.q)) }); // проверка след внасяне
        const r = await kadastar(t.ekatte).zavarshi(t.seans, t.broy);
        if (r.ok) await kadastar('spisak').zapishiNaseleno({ ekatte: t.ekatte, ime: t.ime, obshtina: t.obshtina, broy: r.broy, kam: t.kam, lat: t.lat, lng: t.lng });
        return kato(r);
      }
      if (put[1] !== 'vhod') return otkaz(404, 'Няма такъв адрес.');
      const primer = t.primer === true;
      if (primer ? !env.PRIMER || t.id !== PRIMEREN : t.id === PRIMEREN) return otkaz(422, 'Името „primer“ е само за примера при локална работа.');
      if (!/^[a-z0-9-]{2,40}$/.test(t.id ?? '') || !saytVeren) return otkaz(422, 'Проверете името на входа и номера на сайта.');
      if (await registar.zaetSayt(t.sayt, t.id)) return otkaz(422, 'Този сайт вече е на друг вход. Всяка етажна собственост е в отделен сайт.');
      const r = await vhod(t.id).svarzhi(t.sayt, primer ? 'primer' : t.danni);
      if (r.greshka) return otkaz(r.status, r.greshka);
      await registar.zapishiSayt(t.id, t.sayt);
      await registar.obnovi(t.id, await vhod(t.id).imeyli());
      if (!primer) await platforma.dobaviEs({ ...(await vhod(t.id).zaPlatformata()), id: t.id, sayt: t.sayt });
      return otgovor(r);
    }

    const otvoren = Boolean(env.PRIMER || env.OTVOREN);
    if (put.length === 1 && put[0] === 'rezhim' && !pishe) {
      const vlizane = oauth.vklyucheni(env), s = otBiskvitka(req, 'sesiya'), k = s && (await registar.koy(s)), vlyazal = Boolean(k && !k.chakaKod);
      if (!env.PRIMER) return otgovor({ primer: false, otvoren, vlizane, vlyazal });
      if (await registar.prazen()) await napalniPrimera();
      const hora = await Promise.all((await vhod(PRIMEREN).imeyli()).map(async (imeyl) => ({ imeyl, ...(await vhod(PRIMEREN).koy(imeyl)) })));
      return otgovor({ primer: true, vlizane, vlyazal, hora: hora.filter((x) => x.ime).map(({ imeyl, ime, roli }) => ({ imeyl, ime, roli })) });
    }
    if (!otvoren) return otkaz(['vrazka', 'vizhvrazka', 'novavrazka', 'aktivirai', 'parola'].includes(put[0]) ? 503 : 401, 'Входът още не е отворен.');

    // ---- вход и изход
    if (put[0] === 'oauth' && put.length === 3 && !pishe) {
      const kam = (pat, ...biskvitki) => { const h = new Headers({ Location: pat, 'Cache-Control': 'no-store' }); for (const b of biskvitki) h.append('Set-Cookie', b); return new Response(null, { status: 302, headers: h }); };
      if (put[2] === 'nachalo') {
        // От профила: същият човек си свързва още един начин за вход.
        const sesiya = url.searchParams.has('svarzhi') && otBiskvitka(req, 'sesiya'), profil = sesiya && (await registar.koy(sesiya))?.imeyl;
        const prilozhenie = otpechatakLi(url.searchParams.get('prilozhenie'));
        const r = await oauth.nachalo(env, url, put[1], (d) => registar.zapomni({ ...d, oauthPrilozhenie: prilozhenie, profil: (!prilozhenie && profil) || null, zapomni: url.searchParams.has('zapomni') }));
        return r ? kam(r.kam, biskvitka(url, r.state, 600, 'oauth')) : kam('/vhod/?greshka=dostavchik');
      }
      if (put[2] === 'obratno') {
        const iztriy = biskvitka(url, '', 0, 'oauth'), state = url.searchParams.get('state') ?? '';
        const zapomneno = state && state === otBiskvitka(req, 'oauth') ? await registar.vzemi(state) : null;
        const c = zapomneno && (await oauth.kray(env, url, put[1], zapomneno));
        const vPrilozhenie = zapomneno?.oauthPrilozhenie;
        if (!c) return kam(vPrilozhenie ? 'bulvhod://vlizane?greshka=1' : '/vhod/?greshka=dostavchik', iztriy);
        const svarzan = await registar.svarzaniyat(c.klyuch);
        if (zapomneno.profil) {
          const token = otBiskvitka(req, 'sesiya'), az = token && (await registar.koy(token));
          if (az?.imeyl !== zapomneno.profil) return kam('/vhod/?greshka=dostavchik', iztriy);
          if (svarzan && svarzan !== az.imeyl) return kam('/profil/?zaet=1#ustroystva', iztriy);
          await registar.svarzhi(c.klyuch, az.imeyl);
          return kam('/profil/#ustroystva', iztriy);
        }
        if (!svarzan && !c.dokazan) {
          const chaka = await registar.zapomni({ svarzhi: c.klyuch, imeyl: c.imeyl }, DEN);
          await izpratiVrazka(c.imeyl, false, vPrilozhenie ?? null);
          return kam(`/vhod/?potvardi=${encodeURIComponent(c.imeyl)}`, iztriy, biskvitka(url, chaka, DEN / 1000, 'svarzhi'));
        }
        const m = svarzan ?? c.imeyl;
        if (!(await registar.imaProfil(m))) {
          // Нов човек: имейлът е доказан, но профил има чак след приемане на условията.
          const v = await registar.novaVrazka(m, { ip, bezGranitsa: true, nachin: put[1], ime: c.ime });
          if (!v) return kam('/vhod/?greshka=dostavchik', iztriy);
          return kam(`/vhod/${vPrilozhenie ? `?prilozhenie=${vPrilozhenie}` : ''}#t=${v.t}`, iztriy, biskvitka(url, await registar.zapomni({ svarzhi: c.klyuch, imeyl: m }, DEN), DEN / 1000, 'svarzhi'));
        }
        if (!svarzan) await registar.svarzhi(c.klyuch, m);
        // Браузърът остава невлязъл; кода от телефона, ако е включен, го пита самото приложение.
        if (vPrilozhenie) return kam(`bulvhod://vlizane?k=${await registar.zapomni({ prilozhenie: vPrilozhenie, imeyl: m, iskaKod: true }, 2 * 60_000)}`, iztriy);
        const s = await registar.sesiya(m, put[1], c.ime, otkade(zapomneno.zapomni));
        return kam(s.chakaKod ? '/vhod/?kod=1' : '/profil/', iztriy, ...sledVhod(s, m, zapomneno.zapomni));
      }
      return otkaz(404, 'Няма такъв адрес.');
    }
    if (put.length === 1 && pishe) {
      const imeyl = poshta(t.imeyl);
      switch (put[0]) {
        case 'vrazka': {
          if (!imeylLi(imeyl)) return otkaz(422, 'Въведете имейл като ime@primer.bg.');
          if (env.PRIMER && await registar.prazen()) await napalniPrimera();
          const samoPrimer = Boolean(env.PRIMER) && (await registar.vhodove(imeyl)).includes(PRIMEREN);
          const v = await izpratiVrazka(imeyl, samoPrimer, otpechatakLi(t.prilozhenie));
          return otgovor({ ok: true, ...(v && env.PRIMER && { t: v.t }) }); // на екрана излиза само при локална работа
        }
        // Жетонът идва в тялото, за да не остава в адреси и дневници.
        case 'vizhvrazka': {
          const v = await registar.vizhVrazka(String(t.t ?? ''));
          return otgovor(v ?? { nyama: true });
        }
        case 'novavrazka': {
          const v = await registar.vizhVrazka(String(t.t ?? ''));
          if (!v) return otkaz(410, 'Тази връзка вече е използвана. Въведете имейла си, за да получите нова.');
          const n = await izpratiVrazka(v.imeyl, false, otpechatakLi(t.prilozhenie));
          return n ? otgovor({ ok: true, imeyl: v.imeyl, ...(env.PRIMER && { t: n.t }) }) : otkaz(429, 'Поискахте твърде много връзки. Опитайте след час.');
        }
        case 'aktivirai': {
          const v = await registar.vizhVrazka(String(t.t ?? ''));
          if (!v?.vazhi) return otkaz(410, 'Връзката вече не важи. Поискайте нова.');
          if (!v.usloviya && t.usloviya !== true) return otkaz(422, 'За да продължите, приемете условията за ползване.');
          if (!v.usloviya && t.lichniDanni !== true) return otkaz(422, BEZ_DANNI);
          const nova = t.parola == null ? null : String(t.parola);
          if (nova !== null) { const g = slabaParola(nova, v.imeyl); if (g) return otkaz(422, g); }
          const x = await registar.otvoriVrazka(String(t.t), nova && (await parolnik().otpechatak(nova)), otkade(t.zapomni));
          if (!x) return otkaz(410, 'Връзката вече не важи. Поискайте нова.');
          if (!v.usloviya) { await registar.priemi(x.imeyl, ['usloviya', 'poveritelnost']); ctx.waitUntil(pisma.prietiUsloviya(env, x.imeyl)); }
          if (nova && v.imaParola) ctx.waitUntil(pisma.smenenaParola(env, x.imeyl));
          // Google или Microsoft се свързва само в браузъра, от който е започнало влизането.
          const chaka = otBiskvitka(req, 'svarzhi'), s = chaka && (await registar.vzemi(chaka));
          if (s?.svarzhi && s.imeyl === x.imeyl) await registar.svarzhi(s.svarzhi, x.imeyl);
          return vlyazal(x, x.imeyl, t.zapomni);
        }
        case 'parola': {
          const { spryan, parola } = await registar.zaParola(imeyl, ip);
          if (spryan) return otkaz(429, 'Твърде много опити. Изчакайте 15 минути или поискайте връзка от „Забравена парола“.');
          if (!(await parolnik().proveri(String(t.parola ?? '').slice(0, 200), parola))) return otkaz(401, 'Имейлът или паролата не са верни. Ако нямате парола, поискайте връзка от „Забравена парола“.');
          return vlyazal(await registar.vernaParola(imeyl, otkade(t.zapomni)), imeyl, t.zapomni);
        }
        // Приложението за телефон влиза с еднократния код от браузъра. Само то знае ключа, с който е започнало.
        case 'vlezprilozhenie': {
          const x = await registar.vzemi(String(t.k ?? ''));
          if (!x?.prilozhenie || !(await ednakvi(x.prilozhenie, await otpechatakUrl(String(t.klyuch ?? '').slice(0, 200))))) return otkaz(410, 'Влизането не завърши. Опитайте пак от приложението.');
          return vlyazal(await registar.sesiya(x.imeyl, 'prilozhenie', '', { ...otkade(true), sKod: !x.iskaKod }), x.imeyl, true);
        }
        // Профилите от самия телефон: приложението взима еднократен номер, а после носи подписания жетон.
        case 'telefonnachalo': {
          if (!(await registar.dopuska(`telefon|${ip}`, 60, 3_600_000))) return otkaz(429, 'Твърде много опити. Опитайте след час.');
          return otgovor({ nonce: await registar.zapomni({ otTelefon: true }), ...oauth.klienti(env) });
        }
        case 'telefonvlez': {
          const nonce = String(t.nonce ?? ''), zheton = String(t.zheton ?? ''), n = await registar.vzemi(nonce);
          const c = n?.otTelefon && (await oauth.otTelefona(env, t.dostavchik, zheton, nonce));
          if (!c || !(await registar.dopuska(`zheton|${await otpechatakUrl(zheton)}`, 1, DEN))) return otkaz(401, 'Влизането не завърши. Опитайте пак.');
          const svarzan = await registar.svarzaniyat(c.klyuch), m = svarzan ?? c.imeyl;
          if (!svarzan && !c.dokazan) return otgovor({ brauzar: true }); // имейлът се потвърждава с писмо, а това върви през браузъра
          if (!(await registar.imaProfil(m))) {
            const v = await registar.novaVrazka(m, { ip, bezGranitsa: true, nachin: t.dostavchik, ime: c.ime });
            return v ? otgovor({ nov: v.t }) : otkaz(429, 'Поискахте твърде много връзки. Опитайте след час.');
          }
          if (!svarzan) await registar.svarzhi(c.klyuch, m);
          return vlyazal(await registar.sesiya(m, 'prilozhenie', c.ime, otkade(true)), m, true);
        }
        case 'izlez': {
          const token = otBiskvitka(req, 'sesiya');
          if (token) await registar.izlez(token);
          return otgovor({ ok: true }, 200, { 'Set-Cookie': biskvitka(url, '', 0) });
        }
      }
    }

    // Обявените цени и пробният срок, за началната страница.
    if (put.length === 1 && put[0] === 'tseni' && !pishe) return otgovor(await platforma.usloviya(), 200, { 'Cache-Control': 'no-store' });

    // ---- без профил: стикерът с QR и проверката на издаден документ
    if (['stikar', 'spravka'].includes(put[0]) && put.length === 3) {
      const [, es, kod] = put, nyama = () => otkaz(404, put[0] === 'stikar' ? 'Този стикер вече не важи.' : 'Няма издаден документ с този код.');
      if (!(await registar.dopuska(`gost|${ip}`, 60, 3_600_000))) return otkaz(429, 'Твърде много опити. Опитайте след час.');
      if (!/^[a-z0-9]{10,12}$/.test(kod) || !((es === PRIMEREN && env.PRIMER) || (/^[a-z0-9-]{2,40}$/.test(es) && await platforma.ima(es))) || await platforma.spryana(es)) return nyama();
      if (!pishe) return kato(await (put[0] === 'stikar' ? vhod(es).stikar(kod) : vhod(es).spravka(kod)));
      if (put[0] !== 'stikar') return otkaz(405, 'Непозволен метод.');
      if (!(await registar.dopuska(`signal|${ip}`, 5, 3_600_000)) || !(await registar.dopuska(`signal|${es}|${kod}`, 20, DEN))) return otkaz(429, 'От това място вече има много сигнали днес. Обадете се на домоуправителя.');
      const r = await vhod(es).signalOtGost(kod, { opisanie: t.opisanie, ime: t.ime, telefon: t.telefon });
      if (r.greshka) return kato(r);
      ctx.waitUntil(vhod(es).horata().then((hora) => razprati(env, ctx.exports, { id: es, es: r.es, hora }, r.izvestiya)));
      return otgovor({ ok: true, nomer: r.nomer });
    }

    // ---- оттук нататък само с влизане
    const token = otBiskvitka(req, 'sesiya'), az = token && (await registar.koy(token));
    if (!az) return otkaz(401, 'Влезте отново.');
    const { imeyl } = az;
    if (az.chakaKod) {
      if (!pishe || put.length !== 1 || put[0] !== 'vtorikod') return otgovor({ greshka: 'Въведете кода от телефона.', kod: true }, 401);
      const r = await registar.vtoriKod(token, imeyl, t.kod, { zapomni: t.zapomni === true, klyuchUstroystvo: otBiskvitka(req, 'ustroystvo') });
      return kato(r);
    }
    if (put.length === 1 && pishe && put[0] === 'priemi') {
      if (t.usloviya !== true) return otkaz(422, 'За да продължите, приемете условията за ползване.');
      // Приложение 1.0 няма отметка за личните данни. То минава само с условията и за политиката не се записва нищо.
      const staro = t.lichniDanni === undefined && /^BulVhod\/1\.0 \(/.test(req.headers.get('User-Agent') ?? '');
      if (t.lichniDanni !== true && !staro) return otkaz(422, BEZ_DANNI);
      await registar.priemi(imeyl, staro ? ['usloviya'] : ['usloviya', 'poveritelnost']);
      ctx.waitUntil(pisma.prietiUsloviya(env, imeyl));
      return otgovor({ ok: true });
    }
    // Който не приеме новите условия, пак може да си вземе данните и да си изтрие профила.
    if (!az.usloviya && !(put.length === 1 && ['profil', 'danni', 'iztriyprofil'].includes(put[0]))) return otgovor({ greshka: 'Има нова версия на условията. Приемете я, за да продължите.', usloviya: true }, 403);

    if (put[0] === 'op') {
      if (!az.operator) return otkaz(404, 'Няма такъв адрес.');
      if (!az.silno) return otkaz(403, 'За операторския панел влезте с връзка по имейл, Google или Microsoft. Паролата сама не стига.');
      if (!az.vtori) return otgovor({ greshka: 'Операторският панел иска и код от телефона. Включете го от профила си.', vtori: true }, 403);
      return operator({ put: put.slice(1), pishe, rolya: az.operator, t, imeyl, registar, platforma, vhod });
    }
    // ---- сградите от кадастъра: kadastar, kadastar/ЕКАТТЕ?q=, kadastar/ЕКАТТЕ?karta=ю,з,с,и, kadastar/ЕКАТТЕ/идентификатор
    if (put[0] === 'kadastar' && !pishe && put.length <= 3) {
      if (!(await registar.dopuska(`kadastar|${imeyl}`, 1500, 3_600_000))) return otkaz(429, 'Твърде много търсения. Опитайте след час.');
      if (put.length === 1) return otgovor({ naseleni: await kadastar('spisak').naseleni() });
      if (!(await kadastar('spisak').ima(put[1]))) return otkaz(404, 'Това населено място още го няма в данните от кадастъра.');
      if (put[2]) return kato(await kadastar(put[1]).sgrada(put[2]));
      const kv = url.searchParams.get('karta')?.split(',').map(Number);
      if (kv && (kv.length !== 4 || !kv.every(Number.isFinite))) return otkaz(422, 'Непознато място на картата.');
      return otgovor(kv ? await kadastar(put[1]).vKvadrat(kv) : { sgradi: await kadastar(put[1]).tarsi(url.searchParams.get('q')?.slice(0, 120)) });
    }
    const vhodove = await registar.vhodove(imeyl);

    if (put.length === 1) {
      switch (`${req.method} ${put[0]}`) {
        case 'GET az': {
          const spisak = await Promise.all(vhodove.map(async (id) => ({ id, ...(await vhod(id).koy(imeyl)) })));
          if (spisak.length && spisak.every((x) => x.status === 503)) return otkaz(503, spisak[0].greshka);
          return otgovor({ primer: Boolean(env.PRIMER), imeyl, novi: await registar.novi(imeyl), ime: az.ime, operator: az.operator, registratsiya: Boolean(env.REGISTRATSIYA || az.operator), imaParola: az.imaParola, bezStara: az.skoro || !az.imaParola, zayavki: await platforma.moite(imeyl), vhodove: spisak.filter((x) => x.ime) });
        }
        case 'GET profil': return otgovor({ ...(await registar.profil(imeyl)), tekushta: az.sesiya, usloviya: az.usloviya, imaParola: az.imaParola, postoyanen: az.operator === 'admin' });
        case 'POST izlezot': await registar.krayNaSesiya(imeyl, t.id ? String(t.id) : null, az.sesiya); return otgovor(await registar.profil(imeyl));
        case 'POST promeniprofil': {
          const ime = t.ime === undefined ? undefined : String(t.ime).trim().replace(/\s+/g, ' ').slice(0, 120);
          if (ime === '') return otkaz(422, 'Въведете името си.');
          await registar.promeniProfil(imeyl, { ime, ...(typeof t.pismoNovo === 'boolean' && { pismoNovo: t.pismoNovo }) });
          return otgovor(await registar.profil(imeyl));
        }
        // Влезлият в браузъра пуска приложението на същия телефон. Кодът важи две минути и само веднъж.
        case 'POST prilozhenie': {
          if (!otpechatakLi(t.proba)) return otkaz(422, 'Започнете влизането от приложението.');
          return otgovor({ k: await registar.zapomni({ prilozhenie: t.proba, imeyl }, 2 * 60_000) });
        }
        // ---- код от телефона
        case 'POST vtorinachalo': return kato(await registar.vtoriNachalo(imeyl));
        case 'POST vtoripotvardi': {
          const r = await registar.vtoriPotvardi(imeyl, t.kod);
          if (!r.greshka) ctx.waitUntil(pisma.vtoriKod(env, imeyl, true));
          return kato(r);
        }
        case 'POST vtorirezervni': return kato(await registar.vtoriRezervni(imeyl, t.kod));
        case 'POST vtorispri': {
          if (az.operator) return otkaz(422, 'За хората от екипа на БУЛАДМИН кодът от телефона е задължителен.');
          const r = await registar.vtoriSpri(imeyl, t.kod);
          if (!r.greshka) ctx.waitUntil(pisma.vtoriKod(env, imeyl, false));
          return kato(r);
        }
        // ---- известия
        // ---- общото табло: входовете, които човекът управлява и чийто план го има
        case 'GET obshto': {
          const r = await Promise.all(vhodove.map(async (id) => (granitsa(await platforma.nivoNa(id), 'mnogo') ? { id, ...(await vhod(id).obobshteno(imeyl)) } : null)));
          return otgovor({ vhodove: r.filter((x) => x && !x.greshka) });
        }
        case 'GET izvestiya': return otgovor(await registar.izvestiya(imeyl));
        case 'POST izvestiya': await registar.vidyani(imeyl); return otgovor({ ok: true });
        case 'POST predpochitaniya': await registar.smeniIzvestiya(imeyl, t); return otgovor(await registar.profil(imeyl));
        case 'GET telefon': return otgovor({ klyuch: await registar.klyuchZaTelefon() });
        case 'POST telefon': {
          if (!verenKraj(String(t.kraj ?? ''))) return otkaz(422, 'Този браузър не поддържа известия.');
          if (t.spri === true) await registar.bezTelefon(t.kraj, imeyl); else await registar.telefon(imeyl, t.kraj, ustroystvoNa(req));
          return otgovor(await registar.profil(imeyl));
        }
        // ---- запитвания към екипа
        case 'GET zapitvaniya': return otgovor({ zapitvaniya: await platforma.moiteZapitvaniya(imeyl) });
        case 'POST zapitvane': {
          const es = vhodove.includes(t.vhod) && t.vhod !== PRIMEREN ? t.vhod : null, x = es ? await vhod(es).koy(imeyl) : null;
          const r = t.n ? await platforma.otgovori(t.n, { tekst: t.tekst, deystvie: t.deystvie === 'resheno' ? 'resheno' : '' }, { imeyl }) : await platforma.novoZapitvane(imeyl, az.ime || x?.ime || imeyl, t, { es, mozheDostap: x?.kasa === 'domoupravitel' });
          if (r.ok && !r.resheno) ctx.waitUntil(registar.operatori().then((o) => { const komu = r.poel ? [r.poel] : o.filter((y) => y.rolya !== 'schetovodstvo' || t.vid === 'abonament').map((y) => y.imeyl); return komu.length && pisma.zaOperatorite(env, komu, `${nomerZapitvane(r.n)}: ${r.zaglavie}`, [t.n ? 'Клиентът допълни запитването.' : `Ново запитване: ${VIDOVE_ZAPITVANE[t.vid]}.`]); }));
          return r.greshka ? kato(r) : otgovor({ zapitvaniya: await platforma.moiteZapitvaniya(imeyl) });
        }
        case 'POST razvarzhi': {
          if (!['google', 'microsoft'].includes(t.dostavchik)) return otkaz(422, 'Непознат начин за вход.');
          await registar.razvarzhi(imeyl, t.dostavchik);
          return otgovor(await registar.profil(imeyl));
        }
        case 'GET danni': {
          // Копие на личните данни: профилът и онова, което всеки вход показва на човека.
          const vhodovete = await Promise.all(vhodove.map(async (id) => { const x = await vhod(id).portal(imeyl); return x.greshka ? { id } : { vhod: x.s.es.ime, adres: x.s.es.adres, dostap: x.s.vrazki.filter((y) => y.potrebitel === x.koy), deklaratsii: x.s.deklaratsii.filter((d) => d.podal === x.koy), zadalzheniyaVStotinki: x.dalgove }; }));
          return otgovor({ svaleno: new Date().toISOString(), profil: await registar.profil(imeyl), vhodove: vhodovete, zayavki: await platforma.moite(imeyl) });
        }
        case 'POST iztriyprofil': {
          if (poshta(t.imeyl) !== imeyl) return otkaz(422, 'Напишете имейла си, за да потвърдите.');
          await registar.iztriyProfil(imeyl);
          return otgovor({ ok: true }, 200, { 'Set-Cookie': biskvitka(url, '', 0) });
        }
        case 'POST novaparola': {
          const nova = String(t.parola ?? '');
          const slaba = slabaParola(nova, imeyl);
          if (slaba) return otkaz(422, slaba);
          if (az.imaParola && !az.skoro) {
            const { spryan, parola } = await registar.zaParola(imeyl, ip);
            if (spryan || !(await parolnik().proveri(String(t.stara ?? '').slice(0, 200), parola))) return otkaz(422, 'Сегашната парола не е вярна. Ако сте я забравили, излезте и изберете „Забравена парола“.');
          }
          await registar.smeniParola(imeyl, await parolnik().otpechatak(nova), token);
          if (az.imaParola) ctx.waitUntil(pisma.smenenaParola(env, imeyl));
          return otgovor({ ok: true });
        }
        case 'GET usloviya': return otgovor(await platforma.usloviya());
        case 'GET es': return registar.dopuska(`tarsene|${imeyl}`, 200, 3_600_000).then(async (mozhe) => (mozhe ? otgovor({ es: await platforma.tarsi(url.searchParams.get('q')) }) : otkaz(429, 'Твърде много търсения. Опитайте след час.')));
        case 'POST registratsiya': {
          if (!env.REGISTRATSIYA && !az.operator) return otkaz(403, 'Регистрацията още не е отворена.');
          const r = await platforma.registrirai(imeyl, t);
          if (r.ok) ctx.waitUntil(Promise.all([pisma.zapochnata(env, imeyl, r), registar.operatori().then((o) => o.length && pisma.novaRegistratsiya(env, o.map((x) => x.imeyl), { ...r, podal: imeyl }))]));
          return kato(r);
        }
        case 'POST zayavka': {
          const r = await platforma.zayavi(imeyl, t);
          if (r.ok) ctx.waitUntil(vhod(r.id).upraviteli().then((u) => u.length && pisma.novaZayavka(env, u, r)));
          return kato(r.ok ? { ok: true } : r);
        }
      }
    }
    if (put[0] !== 'v' || put.length !== 3) return otkaz(404, 'Няма такъв адрес.');
    const [, id, kakvo] = put;
    if (!vhodove.includes(id)) return otkaz(403, 'Нямате достъп до този вход.');
    if (await platforma.spryana(id)) return otkaz(403, 'Достъпът до този вход е спрян от БУЛАДМИН.');
    if (kakvo === 'otnachalo' && pishe && env.PRIMER && id === PRIMEREN) return kato(await napalniPrimera());
    return vavVhoda({ id, kakvo, pishe, t, req, url, koy: imeyl, imeyl, env, ctx, registar, platforma, v: vhod(id) });

    async function operator({ put: [kakvo, id, ekran], pishe, t, imeyl, rolya, registar, platforma, vhod }) {
      const nyama = (pravo) => (mozhe(rolya, pravo) ? null : otkaz(403, `Ролята „${ROLI_OPERATOR[rolya]}“ няма това право.`));
      if (kakvo === 'v' && ekran) {
        const n = nyama('vliza');
        if (n) return n;
        if (!(await platforma.ima(id)) && id !== PRIMEREN) return otkaz(404, 'Няма такава етажна собственост.');
        const razreshen = await platforma.razreshen(id);
        if (!razreshen && rolya !== 'admin') return otkaz(403, 'Домоуправителят не е разрешил достъп. Разрешението се дава със запитване и важи до 7 дни.');
        if (pishe || ekran === 'az') await platforma.zhurnal(imeyl, pishe ? `Записа като поддръжка: ${ekran}, ${String(t.komanda?.tip ?? '').slice(0, 30)}` : razreshen ? 'Отвори входа' : 'Отвори входа без разрешение от домоуправителя', id);
        if (ekran === 'az' && !pishe) { const r = await vhod(id).koy({ operator: imeyl }); return kato(r.greshka ? r : { vhodove: [{ id, ...r }], imeyl, operator: true, kato: true }); }
        return vavVhoda({ id, kakvo: ekran, pishe, t, req, url, koy: { operator: imeyl }, imeyl, env, ctx, registar, platforma, v: vhod(id) });
      }
      switch (`${pishe ? 'POST' : 'GET'} ${kakvo}`) {
        case 'GET pregled': {
          const p = await platforma.pregled();
          return otgovor({ ...p, sastoyaniya: await registar.sastoyaniya([...new Set(p.es.map((e) => e.podal))]), operatori: await registar.operatori(), az: imeyl, rolya });
        }
        case 'GET vhod': {
          if (!(await platforma.ima(id))) return otkaz(404, 'Няма такава етажна собственост.');
          const u = await vhod(id).upraviteli();
          return otgovor({ upraviteli: Object.entries(await registar.sastoyaniya(u)).map(([m, x]) => ({ imeyl: m, ...x })), belezhki: await platforma.belezhki(id), istoriya: await platforma.istoriya(id) });
        }
        case 'POST belezhka': return (await platforma.ima(String(t.id))) ? kato(await platforma.belezhka(String(t.id), imeyl, t.tekst)) : otkaz(404, 'Няма такава етажна собственост.');
        case 'POST vrazka': {
          const n = nyama('poddrazhka'), komu = n ? [] : await vhod(String(t.id)).upraviteli();
          if (n) return n;
          if (!komu.length) return otkaz(422, 'Домоуправителят няма записан имейл.');
          for (const m of komu) await pisma.pratiVrazka(env, m, await registar.novaVrazka(m, { bezGranitsa: true }));
          await platforma.zhurnal(imeyl, 'Прати нова връзка за вход', String(t.id));
          return otgovor({ ok: true });
        }
        case 'POST dokument': case 'POST napomni': {
          const n = nyama('fakturi');
          if (n) return n;
          const d = await platforma.dokument(String(t.nomer)), komu = d ? await vhod(d.vhod).upraviteli() : [];
          if (!d) return otkaz(404, 'Няма такъв документ.');
          if (!komu.length) return otkaz(422, 'Домоуправителят няма записан имейл.');
          if (kakvo === 'napomni') {
            if (!d.chaka) return otkaz(422, 'Тази фактура не чака плащане.');
            if (!(await registar.dopuska(`napomni|${d.nomer}`, 1, DEN))) return otkaz(429, 'Днес вече е пратено напомняне за тази фактура.');
          } else if (!/^JVBERi[A-Za-z0-9+/]+=*$/.test(t.pdf ?? '')) return otkaz(422, 'Файлът с фактурата не е PDF.');
          if (!(await (kakvo === 'napomni' ? pisma.napomnyane(env, komu, d) : pisma.dokument(env, komu, d, t.pdf)))) return otkaz(503, 'Писмото не тръгна. Опитайте след няколко минути.');
          if (kakvo === 'dokument') await platforma.prateno(d.nomer);
          await platforma.zhurnal(imeyl, `${kakvo === 'napomni' ? 'Напомни за' : 'Прати'} ${d.kam ? 'кредитно известие' : 'фактура'} ${d.nomer}`, d.vhod);
          return otgovor({ ok: true });
        }
        case 'POST saobshtenie': {
          const n = nyama('poddrazhka'), zaglavie = String(t.zaglavie ?? '').trim().slice(0, 120), tekst = String(t.tekst ?? '').trim().slice(0, 4000), id = String(t.id);
          if (n) return n;
          if (!zaglavie || !tekst) return otkaz(422, 'Напишете заглавие и текст.');
          const komu = (await platforma.ima(id)) ? await vhod(id).upraviteli() : [];
          if (!komu.length) return otkaz(422, 'Домоуправителят няма записан имейл.');
          if (!(await pisma.saobshtenie(env, komu, { zaglavie, tekst }))) return otkaz(503, 'Писмото не тръгна. Опитайте след няколко минути.');
          await platforma.zhurnal(imeyl, `Изпрати съобщение „${zaglavie}“`, id);
          return otgovor({ ok: true });
        }
        case 'GET zapitvaniya': return otgovor({ ...(await platforma.zapitvaniyata()), az: imeyl });
        case 'POST zapitvane': {
          const r = await platforma.otgovori(t.n, t, { imeyl, ekip: imeyl });
          if (r.ok && r.komu) ctx.waitUntil(pisma.otgovorZapitvane(env, r.komu, r));
          return r.greshka ? kato(r) : otgovor({ ...(await platforma.zapitvaniyata()), az: imeyl });
        }
        case 'POST vtorispri': {
          const n = nyama('firma'), m = poshta(t.imeyl);
          if (n) return n;
          if (!(await registar.vtoriNulirane(m))) return otkaz(422, 'Този профил няма включен код от телефона.');
          ctx.waitUntil(pisma.vtoriKod(env, m, false, true));
          await platforma.zhurnal(imeyl, `Изключи кода от телефона на ${m}`);
          return otgovor({ ok: true });
        }
        case 'POST spri': case 'POST pusni': return nyama('spira') ?? kato(await platforma.smeniSt(String(t.id), kakvo === 'spri' ? 'spryana' : 'aktivna', imeyl));
        case 'POST cloud': return nyama('fakturi') ?? (await platforma.podredi(), otgovor({ izvanCloud: await platforma.izvanCloud() }));
        case 'POST sayt': return kato(await platforma.opitaySayt(String(t.id)));
        case 'POST abonament': {
          const k = t.komanda ?? {}, n = Object.hasOwn(ZA_KOMANDA, String(k.tip)) ? nyama(ZA_KOMANDA[k.tip]) : otkaz(422, 'Непознато действие.');
          if (n) return n;
          const r = await platforma.abonamentZapis(k, { rolya: 'buladmin', koy: imeyl });
          if (r.ok && k.tip === 'proben' && t.pismo === true) ctx.waitUntil(Promise.all([platforma.ima(k.vhod), vhod(k.vhod).upraviteli()]).then(([e, u]) => e && u.length && pisma.udalzhen(env, u, { ime: e.ime, id: k.vhod, do: k.do })));
          return kato(r);
        }
        case 'POST operator': {
          const m = poshta(t.imeyl), n = nyama('firma'), r = t.rolya ? String(t.rolya) : null;
          if (n) return n;
          if (!imeylLi(m)) return otkaz(422, 'Въведете имейл като ime@primer.bg.');
          if (r && !Object.hasOwn(ROLI_OPERATOR, r)) return otkaz(422, 'Изберете роля.');
          if (m === imeyl) return otkaz(422, 'Своята роля не може да смените или махнете. Това го прави друг администратор.');
          const pred = (await registar.operatori()).find((x) => x.imeyl === m);
          if (pred?.postoyanen) return otkaz(422, 'Този администратор е записан в настройките на сървъра и не се сменя оттук.');
          await registar.operator(m, r);
          if (r && (!pred || t.pismo === true)) ctx.waitUntil(zaPokana(registar, m).then((vrazka) => pisma.novOperator(env, m, { rolya: ROLI_OPERATOR[r], vrazka })));
          await platforma.zhurnal(imeyl, r ? `Оператор ${m}: ${ROLI_OPERATOR[r]}` : `Премахна оператор ${m}`);
          return otgovor({ ok: true, operatori: await registar.operatori() });
        }
      }
      return otkaz(404, 'Няма такъв адрес.');
    }
  },

  async scheduled(_, env, ctx) { await obekt(ctx.exports, 'Platforma', 'platforma').dnevno(); },
};

/** Поканеният без профил го активира направо от поканата. */
const zaPokana = async (registar, imeyl) => ((await registar.imaProfil(imeyl)) ? null : registar.novaVrazka(imeyl, { bezGranitsa: true }));

/** Заявките за един вход. `koy` е имейлът на влезлия или { operator }. */
async function vavVhoda({ id, kakvo, pishe, t, req, url, koy, imeyl, env, ctx, registar, platforma, v }) {
  const saKlyuch = ['portal', 'kasa', 'moduli'].includes(kakvo);
  // Известията тръгват след отговора; сумите и имената в тях идват от входа, не от браузъра.
  const izvesti = (r) => { const { izvestiya = [], es, ...x } = r; if (izvestiya.length) ctx.waitUntil(v.horata().then((hora) => razprati(env, ctx.exports, { id, es, hora }, izvestiya))); return x; };
  if (pishe && saKlyuch && !/^[\w-]{16,64}$/.test(t.klyuch ?? '')) return otkaz(400, 'Липсва ключ на заявката.');

  if (kakvo === 'moduli') {
    const nivo = await platforma.nivoNa(id);
    if (!pishe) { ctx.waitUntil(v.zapomniId(id)); return kato(await v.moduli(koy, nivo)); }
    if (!['signal_nov', 'signal_otgovor', 'signal_iaz'].includes(t.komanda?.tip) && !(await platforma.mozheDaZapisva(id))) return otkaz(422, 'Входът е само за четене, защото абонаментът е изтекъл. Сигнали може да се подават.');
    await v.zapomniId(id);
    const r = await v.zapishiModul(koy, t.komanda, t.klyuch, nivo);
    if (r.greshka) return kato(r);
    izvesti(r);
    return kato(await v.moduli(koy, nivo));
  }
  if (kakvo === 'fayl') {
    const nivo = await platforma.nivoNa(id);
    if (pishe) {
      if (!(await registar.dopuska(`fayl|${imeyl}`, 60, DEN))) return otkaz(429, 'Днес качихте много файлове. Опитайте утре.');
      const danni = await req.arrayBuffer();
      return danni.byteLength > MAKS_FAYL ? otkaz(422, 'Файлът е над 5 MB.') : kato(await v.kachiFayl(koy, imeNaFayl(req), danni, nivo));
    }
    const f = await v.fayl(koy, url.searchParams.get('id') ?? '', nivo);
    if (f.greshka) return kato(f);
    return new Response(f.danni, { headers: { 'Content-Type': f.vid, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': `${f.vid === 'application/pdf' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(f.ime)}` } });
  }
  if (kakvo === 'portal') {
    if (!pishe) return kato(await v.portal(koy));
    const z = await v.zapishiPortal(koy, t.komanda, t.klyuch, await platforma.nivoNa(id));
    if (z.greshka) return kato(z);
    await registar.obnovi(id, await v.imeyli());
    const r = await v.portal(koy);
    if (r.status === 403) return otgovor({ bezDostap: true });
    if (t.komanda.tip === 'dostap' && !r.greshka) {
      const m = poshta(t.komanda.imeyl);
      if (t.zayavka) await platforma.prieta(id, t.zayavka, m);
      if (await platforma.vednazh(`pokana|${id}|${t.klyuch}`) && await registar.dopuska(`pokani|${id}`, 500, 86_400_000)) {
        ctx.waitUntil(pisma.pokana(env, m, { vrazka: await zaPokana(registar, m), ime: t.komanda.ime, es: r.s.es.ime, adres: r.s.es.adres, obekt: r.s.obekti.find((o) => o.id === t.komanda.obekt)?.ime ?? '', rolya: t.komanda.rolya }));
      }
    }
    return kato(r);
  }
  if (kakvo === 'kasa') {
    if (!pishe) return kato(await v.kasa(koy));
    if (!(await platforma.mozheDaZapisva(id))) return otkaz(422, 'Входът е само за четене, защото абонаментът е изтекъл. Справките работят, а записите се отключват след плащане.');
    const r = await v.zapishiKasa(koy, t.komanda, t.klyuch, Number(t.ot) || 0);
    return kato(r.greshka ? r : izvesti(r));
  }

  if (kakvo === 'otchet' && !pishe) return kato(await v.otchet(koy, url.searchParams.get('period') ?? ''));

  // ---- писма до хората с достъп до обекта; ролята я проверява входът
  if (kakvo === 'kvitantsiya' && pishe) {
    const nomer = Number(t.nomer), k = await v.pismoKvitantsiya(koy, nomer), granitsa = `kvitantsiya|${id}|${nomer}`;
    if (k.greshka) return kato(k);
    if (!k.hora.length) return otkaz(422, `Никой с достъп до ${k.obekt} няма имейл тук. Домоуправителят го добавя от „Хора и достъп“.`);
    if (typeof t.pdf !== 'string' || t.pdf.length > 700_000 || !/^JVBERi[A-Za-z0-9+/]+=*$/.test(t.pdf)) return otkaz(422, 'Файлът с квитанцията не е PDF.');
    if (!(await registar.dopuska(granitsa, 3, DEN))) return otkaz(429, 'Тази квитанция вече е пратена три пъти днес.');
    let prateni = 0;
    for (const c of k.hora) if (await registar.dopuska(`pisma|${id}`, PISMA_NA_DEN, DEN) && await pisma.kvitantsiya(env, c, k, id, t.pdf)) prateni++;
    if (prateni) return otgovor({ prateni });
    await registar.varni(granitsa);
    return otkaz(503, 'Писмото не тръгна. Опитайте след няколко минути.');
  }
  if (kakvo === 'napomni' && pishe) {
    const r = await v.pismaZaDalg(koy, { obekt: t.obekt ? String(t.obekt) : null, prosrocheni: t.prosrocheni === true });
    if (r.greshka) return kato(r);
    if (!(await platforma.mozheDaZapisva(id))) return otkaz(422, 'Входът е само за четене, защото абонаментът е изтекъл.');
    const period = validenPeriod(t.period) ? t.period : null;
    let prateni = 0, veche = 0, ostavat = 0;
    for (const c of r.hora) {
      if (prateni === PISMA_NAVEDNAZH) { ostavat++; continue; }
      // Най-много едно писмо на ден за човек и обект; известието за нова такса се брои отделно.
      const klyuch = (o) => `dalg|${id}|${c.imeyl}|${o.id}|${period ?? ''}`, obekti = [];
      for (const o of c.obekti) if (await registar.dopuska(klyuch(o), 1, DEN)) obekti.push(o);
      if (!obekti.length) { veche++; continue; }
      if (await registar.dopuska(`pisma|${id}`, PISMA_NA_DEN, DEN) && await pisma.zaDalg(env, { ...c, obekti }, { ...r, id, period })) { prateni++; continue; }
      for (const o of obekti) await registar.varni(klyuch(o));
      return otkaz(503, `Изпратени са ${prateni}. Останалите не тръгнаха, опитайте след няколко минути.`);
    }
    return otgovor({ prateni, veche, ostavat, bezImeyl: r.bezImeyl });
  }

  // ---- само за домоуправителя; хората и заявките и за помощника му, ако има това право
  const az = await v.koy(koy);
  if (az.greshka) return kato(az);
  const samoDom = ['abonament', 'ekip'].includes(kakvo);
  if (samoDom ? az.kasa !== 'domoupravitel' : !az.kani) return otkaz(403, 'Това е само за домоуправителя.');
  switch (`${pishe ? 'POST' : 'GET'} ${kakvo}`) {
    case 'GET zayavki': return otgovor({ zayavki: await platforma.zayavki(id) });
    case 'POST zayavka': {
      const r = await platforma.otkazhiZayavka(id, t.id, t.prichina);
      if (r.greshka) return kato(r);
      ctx.waitUntil(pisma.otkazanaZayavka(env, r.imeyl, r));
      return otgovor({ zayavki: await platforma.zayavki(id) });
    }
    case 'POST pokana': {
      if (t.chovek) {
        const y = await v.hora(koy), c = y.greshka ? null : y.hora.find((z) => z.id === t.chovek);
        if (!c) return kato(y.greshka ? y : { status: 404, greshka: 'Няма такъв човек.' });
        if (!(await registar.dopuska(`pokana|${id}|${c.imeyl}`, 3, DEN))) return otkaz(429, 'Днес вече са изпратени три писма на този човек.');
        return (await pisma.pratiVrazka(env, c.imeyl, await registar.novaVrazka(c.imeyl, { bezGranitsa: true }))) ? otgovor({ ok: true }) : otkaz(503, 'Писмото не тръгна. Опитайте след няколко минути.');
      }
      const x = await v.pokana(koy, String(t.vrazka));
      if (x.greshka) return kato(x);
      if (!(await registar.dopuska(`pokana|${id}|${x.imeyl}`, 3, 86_400_000))) return otkaz(429, 'Поканата вече е изпратена три пъти днес.');
      return (await pisma.pokana(env, x.imeyl, { ...x, vrazka: await zaPokana(registar, x.imeyl) })) ? otgovor({ ok: true }) : otkaz(503, 'Писмото не тръгна. Опитайте след няколко минути.');
    }
    case 'GET hora': case 'POST pokanivsichki': {
      const x = await v.hora(koy);
      if (x.greshka) return kato(x);
      const st = await registar.sastoyaniya(x.hora.map((y) => y.imeyl)), sega = Date.now();
      if (!pishe) return otgovor({ sastoyaniya: Object.fromEntries(x.hora.map((y) => [y.id, st[y.imeyl]])) });
      const bez = x.hora.filter((y) => y.vrazka && !st[y.imeyl].profil && !(st[y.imeyl].pokana > sega));
      let prateni = 0;
      for (const y of bez.slice(0, POKANI_NAVEDNAZH)) {
        if (!(await registar.dopuska(`pokana|${id}|${y.imeyl}`, 3, DEN))) continue;
        const p = await v.pokana(koy, y.vrazka);
        if (p.greshka || !(await pisma.pokana(env, y.imeyl, { ...p, vrazka: await zaPokana(registar, y.imeyl) }))) return otkaz(503, `Изпратени са ${prateni}. Останалите не тръгнаха, опитайте след няколко минути.`);
        prateni++;
      }
      return otgovor({ prateni, ostavat: Math.max(0, bez.length - POKANI_NAVEDNAZH) });
    }
    case 'POST ekip': return koy?.operator ? otkaz(403, 'Това е само за домоуправителя.') : kato(await platforma.otnemiDostap(id, imeyl)); // спира разрешението за екипа
    case 'GET abonament': return otgovor({ id, dnevnik: await platforma.abonamentNa(id) });
    case 'POST abonament': {
      if (!['plan', 'nivo', 'prekrati', 'vazobnovi', 'kupuvach'].includes(t.komanda?.tip)) return otkaz(422, 'Непознато действие.');
      return kato(await platforma.abonamentZapis({ ...t.komanda, vhod: id }, { rolya: 'domoupravitel', koy: koy?.operator ? 'БУЛАДМИН' : az.ime, vhod: id }));
    }
  }
  return otkaz(404, 'Няма такъв адрес.');
}
