// Демонстрацията: истинските екрани върху примерния вход. Вместо сървъра отговаря този модул,
// със същите правила и права. Записите стоят само в този раздел на браузъра.
import { h, parche } from '../kasa/src/html.js';
import { spriChasovnika } from '../kasa/src/dati.js';
import { format } from '../kasa/src/pari.js';
import { sastoyanie, dalzhi, saldo } from '../kasa/src/dnevnik.js';
import { primer as primerKasa } from '../kasa/src/primer.js';
import { roliNa } from '../portal/src/portal.js';
import { primer as primerPortal } from '../portal/src/primer.js';
import { moga } from '../portal/src/prava.js';
import { izgledPortal, rolyaVKasata, publikuvanOtchet, zapisiNaPomoshtnika } from '../portal/src/izgled.js';
import { broyPoshta, pismaZaDalg, pismoKvitantsiya } from '../portal/src/poshta.js';
import { vPortala, vKasata, vModulite, dokumentOt } from '../portal/src/zapis.js';
import { primer as primerModuli } from '../portal/src/moduli/primer.js';
import { sastoyanie as sastoyanieModuli } from '../portal/src/moduli/dnevnik.js';
import { izgledModuli } from '../portal/src/moduli/izgled.js';
import { srok } from './rabotno.js';

const DNES = '2027-01-04', SEGA = Date.parse(`${DNES}T10:00:00Z`), DEN = 86_400_000;
spriChasovnika(SEGA); // измислените суми и дати са верни само в този ден
export const ROLI = { domoupravitel: ['u2', 'Домоуправител'], kasier: ['u6', 'Касиер'], sobstvenik: ['u1', 'Собственик'], kontrolyor: ['u3', 'Контрольор'] };
const NIVO = 'razshiren', PAMET = 'bulvhod-demo-2', OBEKT = '3'; // апартаментът на Мария, по който вървят стъпките
const q = new URLSearchParams(globalThis.location?.search ?? '');
let rolya = Object.hasOwn(ROLI, q.get('demo')) ? q.get('demo') : 'domoupravitel';
/** Приложението за телефон няма адрес: сменя ролята оттук. */
export function kato(r) { rolya = Object.hasOwn(ROLI, r) ? r : 'domoupravitel'; spriChasovnika(SEGA); }

const profil = (dni, nachin) => ({ profil: true, aktiviran: SEGA - 300 * DEN, posledno: SEGA - dni * DEN, nachin, pokana: null });
const nachalo = () => { const portal = primerPortal(), kasa = primerKasa(); return {
  portal, kasa, ...primerModuli(portal, kasa), zapitvaniya: [], stapki: null,
  zayavki: [{ id: 1, ime: 'Никола Заявков', imeyl: 'nikola@example.com', obekt: 'Ап. 11', rolya: 'sobstvenik', belezhka: 'Купих апартамента през декември.', data: '2027-01-03' }],
  sastoyaniya: { u1: profil(2, 'google'), u2: profil(0, 'parola'), u3: profil(9, 'vrazka'), u4: { profil: false, pokana: SEGA - DEN }, u5: { profil: false, pokana: null }, u6: profil(1, 'microsoft') },
}; };
let d;
try { d = JSON.parse(sessionStorage.getItem(PAMET)); } catch { /* без памет примерът започва отначало при всяко отваряне */ }
d ??= nachalo();
const zapazi = () => { try { sessionStorage.setItem(PAMET, JSON.stringify(d)); } catch { /* същото */ } };

const chovekat = (r) => d.portal.hora.find((x) => x.id === ROLI[r][0]);
const grehka = (t, status = 422) => Object.assign(new Error(t), { status });
/** Документът от запис в портала или касата влиза и в деловодството, както на сървъра. */
function vDeloto(r, k) { const x = dokumentOt(d.portal, k); if (x) d.moduli = [...d.moduli, vModulite(d, x, chovekat(r), DNES, new Date(SEGA), { nivo: NIVO, sistema: true }).zapis]; }
function pravi(r, vid, k) {
  if (vid === 'moduli') {
    const { zapis, taen } = vModulite(d, k, chovekat(r), DNES, new Date(SEGA), { nivo: NIVO, tayni: d.tayni });
    d.moduli = [...d.moduli, zapis];
    if (taen) (d.tayni[taen.anketa] ??= {})[taen.otgovor] = (d.tayni[taen.anketa][taen.otgovor] ?? 0) + 1;
    return zapis;
  }
  if (vid === 'portal') { Object.assign(d, vPortala(d, k, chovekat(r), DNES, new Date(SEGA))); vDeloto(r, k); return null; }
  const z = vKasata(d, k, chovekat(r), DNES, new Date(SEGA));
  d.kasa = [...d.kasa, z];
  vDeloto(r, k);
  return z;
}

/** Същите адреси като в src/index.js, само за примерния вход. */
export async function otgovori(pat, t) {
  const [put, zapitvane] = pat.split('?'), kakvo = put.replace(/^v\/primer\//, ''), p = chovekat(rolya), s = d.portal;
  const izgled = () => ({ ...izgledPortal(d.portal, p.id, DNES, sastoyanie(d.kasa)), chakat: 0 });
  const moduli = () => ({ ...izgledModuli(sastoyanieModuli(d.moduli), { portal: d.portal, kasa: sastoyanie(d.kasa), p, dnes: DNES, sega: new Date(SEGA), nivo: NIVO, tayni: d.tayni }), chakat: 0 });
  const kani = () => { if (!moga(d.portal, p.id, 'hora.kani', { dnes: DNES })) throw grehka('Това е само за домоуправителя.', 403); };
  const pokani = (id) => { d.sastoyaniya[id] = { profil: false, pokana: SEGA + DEN }; };
  const otgovor = () => {
    switch (`${t ? 'POST' : 'GET'} ${kakvo}`) {
      case 'GET az': return { primer: true, imeyl: p.imeyl, ime: p.ime, operator: null, zayavki: [], vhodove: [{ id: 'primer', ime: p.ime, vhod: s.es.ime, roli: roliNa(s, p.id, DNES), kasa: rolyaVKasata(s, p.id, DNES) }] };
      case 'GET portal': return izgled();
      case 'POST portal': {
        pravi(rolya, 'portal', t.komanda);
        if (t.komanda.tip === 'dostap') {
          const c = d.portal.hora.find((x) => x.imeyl === t.komanda.imeyl.trim().toLowerCase());
          if (!d.sastoyaniya[c.id]?.profil) pokani(c.id);
          if (t.zayavka) d.zayavki = d.zayavki.filter((z) => z.id !== t.zayavka);
        }
        return izgled();
      }
      case 'GET moduli': return moduli();
      case 'POST moduli': pravi(rolya, 'moduli', t.komanda); return moduli();
      case 'GET zapitvaniya': return { zapitvaniya: d.zapitvaniya };
      case 'POST zapitvane': {
        const x = t.n && d.zapitvaniya.find((y) => y.n === t.n), otg = { koga: SEGA, koy: p.ime, ekip: 0, tekst: t.tekst };
        if (x) { if (t.deystvie === 'resheno') Object.assign(x, { st: 'resheno', resheno: SEGA }); if (t.tekst) x.otgovori.push(otg); } else d.zapitvaniya.unshift({ n: d.zapitvaniya.length + 1, ime: p.ime, vid: t.vid, zaglavie: t.zaglavie, kade: t.kade, st: 'novo', koga: SEGA, srok: srok(SEGA), dostapDo: null, parvi: null, resheno: null, vhod: s.es.ime, otgovori: [otg] });
        return { zapitvaniya: d.zapitvaniya };
      }
      case 'GET kasa': {
        const r = rolyaVKasata(s, p.id, DNES);
        if (!r) throw grehka('Касата е за касиера, домоуправителя и контрольора.', 403);
        return { rolya: r, mozhe: zapisiNaPomoshtnika(s, p.id, DNES), dnevnik: d.kasa, poshta: ['kasier', 'domoupravitel'].includes(r) ? broyPoshta(s, DNES) : {}, chakat: 0 };
      }
      case 'POST kasa': return { zapis: pravi(rolya, 'kasa', t.komanda), novi: d.kasa.slice(t.ot), chakat: 0 };
      // Адресите са измислени. Казва се само колко писма биха тръгнали.
      case 'POST kvitantsiya': return { demo: true, prateni: pismoKvitantsiya(s, sastoyanie(d.kasa), t.nomer, DNES).hora.length };
      case 'POST napomni': { const x = pismaZaDalg(s, sastoyanie(d.kasa), { obekt: t.obekt ?? null, prosrocheni: t.prosrocheni === true }, DNES); return { demo: true, prateni: x.hora.length, veche: 0, ostavat: 0, bezImeyl: x.bezImeyl }; }
      case 'GET otchet': {
        const o = publikuvanOtchet(d.kasa, sastoyanie(d.kasa), new URLSearchParams(zapitvane).get('period'));
        if (!o) throw grehka('Отчетът за този месец не е публикуван.', 404);
        return { es: { ime: s.es.ime, adres: s.es.adres }, ...o };
      }
      case 'GET zayavki': kani(); return { zayavki: d.zayavki };
      case 'POST zayavka': kani(); d.zayavki = d.zayavki.filter((z) => z.id !== t.id); return { zayavki: d.zayavki };
      case 'GET hora': kani(); return { sastoyaniya: d.sastoyaniya };
      case 'POST pokana': { kani(); const id = t.chovek ?? s.vrazki.find((x) => x.id === t.vrazka).potrebitel; if (!d.sastoyaniya[id]?.profil) pokani(id); return { ok: true }; }
      case 'POST pokanivsichki': {
        kani();
        const bez = s.hora.filter((x) => !d.sastoyaniya[x.id]?.profil && !(d.sastoyaniya[x.id]?.pokana > SEGA));
        bez.forEach((x) => pokani(x.id));
        return { prateni: bez.length, ostavat: 0 };
      }
      case 'POST otnachalo': d = nachalo(); return { ok: true };
      default: throw grehka('В демонстрацията това не работи.', 404);
    }
  };
  let r;
  try { r = otgovor(); } catch (g) { if (g.status) throw g; if (g instanceof TypeError) console.error(g); throw grehka(g.message); }
  if (t) zapazi();
  return structuredClone(r); // екранът получава копие, както от истински сървър
}

// ---- показване стъпка по стъпка
const k = () => sastoyanie(d.kasa), dalg = () => dalzhi(k(), OBEKT).reduce((x, y) => x + y.ostatak, 0);
const nachisleni = () => k().nachisleniya.some((x) => x.period === '2027-01');
const vBankata = (m) => saldo(k(), { myasto: m, kam: '2026-12-31' });
/** `ako` прави стъпката вместо човека, ако я е прескочил, за да имат смисъл следващите. */
export const POKAZVANIYA = {
  taksi: { ime: 'Начисляване на таксите', stapki: [
    { r: 'domoupravitel', e: 'portal#tablo', z: 'Януари още не е начислен', t: () => 'Домоуправителят отваря таблото и вижда какво чака. Таксите за януари са в „Чака Вас“.' },
    { r: 'domoupravitel', e: 'kasa#taksi', z: 'Проектът показва всяка сметка', t: () => 'В „Месец“ изберете януари 2027 г. (проект). До всяка сума пише как е сметната: броят хора за поддържането, идеалните части за ремонта.' },
    { r: 'domoupravitel', e: 'kasa#taksi', z: 'Едно натискане за всички обекти', t: () => 'Натиснете „Начислете за януари 2027 г.“. Дотогава нищо не е дължимо.', ako: () => nachisleni() || pravi('domoupravitel', 'kasa', { tip: 'nachislyavane', period: '2027-01' }) },
    { r: 'sobstvenik', e: 'portal#vhod', z: 'Собственикът вижда само своето', t: () => `Мария Примерова влиза и вижда новата такса за своите обекти. Ап. 3 дължи ${format(dalg())}. Кой съсед колко дължи, не ѝ се показва.` },
  ] },
  plashtane: { ime: 'Плащане с квитанция', stapki: [
    { r: 'sobstvenik', e: 'portal#vhod', z: () => `Ап. 3 дължи ${format(dalg())}`, t: () => 'Мария Примерова отваря входа си. „Как се плаща“ показва касиера и телефона му.' },
    { r: 'kasier', e: 'kasa#plashtaniya', z: 'Касиерът приема парите', t: () => 'Изберете Ап. 3. Сумата е попълнена, натиснете „Приемете плащането“.', ako: () => dalg() === 0 || pravi('kasier', 'kasa', { tip: 'plashtane', obekt: OBEKT, myasto: 'kasa', suma: dalg(), platets: '' }) },
    { r: 'kasier', e: 'kasa#plashtaniya', z: 'Квитанцията е готова', t: () => 'Тя е с пореден номер и се сваля в PDF, заключен за промяна. Намира се и в „Квитанции“ на обекта.' },
    { r: 'sobstvenik', e: 'portal#moite', z: 'Собственикът вижда, че е платено', t: () => 'Задължението на Ап. 3 е 0,00 €, без обаждане до касиера.' },
    { r: 'kontrolyor', e: 'kasa#plashtaniya', z: 'Контрольорът проверява', t: () => 'Вижда всяко плащане и всяко сторно, но не може да ги променя.' },
  ] },
  otchet: { ime: 'Месечен отчет', stapki: [
    { r: 'kasier', e: 'kasa#priklyuchvane', z: 'Касиерът брои парите', t: () => `В касата за 31.12.2026 г. трябва да има ${format(vBankata('kasa'))}. Въведете сумата, сменете датата на 31.12.2026 г. и приключете касата.`, ako: () => k().priklyuchvaniya.some((x) => x.data >= '2026-12-31') || pravi('kasier', 'kasa', { tip: 'priklyuchvane', data: '2026-12-31', broeno: vBankata('kasa'), obyasnenie: '' }) },
    { r: 'domoupravitel', e: 'kasa#otcheti', z: 'Отчетът се сверява с банката', t: () => `За декември въведете салдата от извлеченията: ${format(vBankata('smetka_poddrazhka'))} и ${format(vBankata('smetka_remont'))}. При разлика и от един цент отчетът не се публикува.`, ako: () => k().otcheti.has('2026-12') || pravi('domoupravitel', 'kasa', { tip: 'otchet', period: '2026-12', izvlecheniya: { smetka_poddrazhka: vBankata('smetka_poddrazhka'), smetka_remont: vBankata('smetka_remont') } }) },
    { r: 'sobstvenik', e: 'portal#otcheti', z: 'Всички във входа го виждат', t: () => 'Отворете декември 2026 г. Отчетът е по образеца от ЗУЕС и се сваля в PDF. Месецът вече е заключен.' },
  ] },
};
export const dnevnik = () => d.kasa;
export const zapochni = (koe) => { d = { ...nachalo(), stapki: { koe, n: 0 } }; zapazi(); };
const adres = (r, e) => { const [put, ekran] = e.split('#'); return `/${put}/?demo=${r}${ekran ? `#${ekran}` : ''}`; };
function otidi(kam) {
  zapazi();
  const u = new URL(kam, location.href), sashtata = u.pathname + u.search === location.pathname + location.search;
  if (sashtata && u.hash === location.hash) location.reload();
  else if (sashtata) { location.hash = u.hash; location.reload(); } else location.assign(kam);
}
function risuvayStapka() {
  document.getElementById('demo-stapka')?.remove();
  const p = d.stapki && POKAZVANIYA[d.stapki.koe];
  if (!p) return;
  const n = d.stapki.n, st = p.stapki[n], el = document.createElement('aside'), kray = n === p.stapki.length - 1;
  el.id = 'demo-stapka';
  el.setAttribute('aria-label', p.ime);
  el.innerHTML = parche(h`<p class="s">${p.ime}, стъпка ${n + 1} от ${p.stapki.length}</p><p><b>${typeof st.z === 'function' ? st.z() : st.z}</b></p><p>${st.t()}</p><div><button type="button" class="link" data-demo="spri">Затворете стъпките</button>${n > 0 && h`<button type="button" class="link" data-demo="nazad">Назад</button>`}<button type="button" data-demo="napred">${kray ? 'Готово' : 'Напред'}</button></div>`);
  document.body.append(el);
}
function natisnato(kakvo) {
  if (kakvo === 'otnachalo') { d = nachalo(); return otidi(adres(rolya, 'portal')); }
  if (kakvo === 'spri') { d.stapki = null; zapazi(); return risuvayStapka(); }
  const p = POKAZVANIYA[d.stapki.koe];
  if (kakvo === 'nazad') d.stapki.n--;
  else {
    try { p.stapki[d.stapki.n].ako?.(); } catch (g) { console.error(g); }
    if (++d.stapki.n >= p.stapki.length) { d.stapki = null; zapazi(); return location.assign('/#demonstratsiya'); }
  }
  const st = p.stapki[d.stapki.n];
  return otidi(adres(st.r, st.e));
}
/** Златната лента горе: ролята, начало отначало и регистрация. */
export function pokazhi() {
  const koe = q.get('pokazhi');
  if (Object.hasOwn(POKAZVANIYA, koe ?? '')) {
    zapochni(koe);
    const st = POKAZVANIYA[koe].stapki[0];
    location.replace(adres(st.r, st.e));
    return new Promise(() => {});
  }
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/obshto/demo.css';
  document.head.append(css);
  const el = document.createElement('div'), vKasa = location.pathname.startsWith('/kasa');
  el.id = 'demo-lenta';
  el.innerHTML = parche(h`<p><b>Примерен вход</b> <span>Хората и сумите са измислени. Нищо не се записва.</span></p><nav aria-label="Гледате като">${Object.entries(ROLI).map(([r, [, t]]) => h`<a href="${adres(r, vKasa && r !== 'sobstvenik' ? `kasa${location.hash}` : 'portal')}" ${r === rolya ? h`aria-current="true"` : ''}>${t}</a>`)}</nav><div><button type="button" class="link" data-demo="otnachalo">Започнете отначало</button><a class="demo-reg" href="/registratsiya/">Регистрирайте своя</a></div>`);
  document.body.prepend(el);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-demo]'); if (b) natisnato(b.dataset.demo); });
  risuvayStapka();
  return undefined;
}
