// Връзката на екраните със сървъра.
import { h, parche, $ } from '../kasa/src/html.js';
import { av } from './relsa.js';

// С ?demo=… екранът работи с примерния вход в браузъра и не говори със сървъра.
const DEMO = new URLSearchParams(location.search).get('demo');

async function zayavka(pat, telo) {
  if (DEMO) return (await import('./demo.js')).otgovori(pat, telo);
  let r;
  try {
    r = await fetch(`/api/${pat}`, telo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) });
  } catch { throw new Error('Няма връзка със сървъра. Проверете интернет и опитайте пак.'); }
  const x = await r.json().catch(() => ({ greshka: 'Сървърът не отговори. Опитайте пак.' }));
  if (r.ok) return x;
  if (x.usloviya) return kamVlizane('?usloviya=1'); // нова версия на условията
  if (x.kod) return kamVlizane('?kod=1'); // чака се кодът от телефона
  const g = new Error(x.greshka);
  g.status = r.status;
  g.vtori = x.vtori;
  throw g;
}
export const cheti = (pat) => zayavka(pat);
export const prati = (pat, telo = {}) => zayavka(pat, telo);

/** Качва един файл и връща { id, ime }. Големите снимки се намаляват тук, за да минат и през слаб интернет. */
export async function kachi(pat, fayl) {
  if (DEMO) throw new Error('В демонстрацията не се качват файлове. Махнете файла и продължете.');
  const f = await namali(fayl);
  if (f.size > 5 * 1024 * 1024) throw new Error(`„${fayl.name}“ е над 5 MB. Изберете по-малък файл.`);
  let r;
  try { r = await fetch(`/api/${pat}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-BulVhod': '1', 'X-Ime': encodeURIComponent(fayl.name.slice(0, 100)) }, body: f }); } catch { throw new Error('Файлът не се качи. Проверете интернет и опитайте пак.'); }
  const x = await r.json().catch(() => ({ greshka: 'Файлът не се качи. Опитайте пак.' }));
  if (!r.ok) throw Object.assign(new Error(x.greshka), { status: r.status });
  return { id: x.id, ime: x.ime ?? fayl.name };
}
async function namali(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 900_000) return f;
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    return (await new Promise((da) => { c.toBlob(da, 'image/jpeg', 0.82); })) ?? f;
  } catch { return f; }
}

// Ако отговорът се изгуби и същата команда се прати пак, ключът е същият и сървърът не записва втори път.
let posledna = null;
export async function zapishi(pat, komanda, oshte = {}) {
  const t = `${pat}|${JSON.stringify(komanda)}`;
  if (posledna?.t !== t) posledna = { t, klyuch: crypto.randomUUID() };
  const r = await prati(pat, { komanda, klyuch: posledna.klyuch, ...oshte });
  posledna = null;
  return r;
}

const PAMET = 'bulvhod-vhod', KAM = 'bulvhod-kam';
/** Къде да се върне човекът след влизане. Пази се само в този раздел. */
export function kamVlizane(q = '') { sessionStorage.setItem(KAM, location.pathname + location.search + location.hash); location.replace(`/vhod/${q}`); return new Promise(() => {}); }
export function sledVlizane() { const x = sessionStorage.getItem(KAM); sessionStorage.removeItem(KAM); return x?.startsWith('/') && !x.startsWith('//') ? x : null; }
export const chakaDrugade = () => sessionStorage.getItem(KAM) !== null;
export const pomniKam = (put) => sessionStorage.setItem(KAM, put);
/** Влезлият човек или страницата за вход. */
export async function koySam(pat = 'az') { try { return await cheti(pat); } catch (g) { if (g.status === 401) return kamVlizane(); throw g; } }
export function izhod(b) { b.addEventListener('click', async () => { await prati('izlez').catch(() => {}); sessionStorage.clear(); location.assign('/vhod/'); }); }

/** Влезлият човек, избраният вход и лентата горе. С ?op=… операторът работи в чужд вход. */
export async function lenta(ekran) {
  const q = new URLSearchParams(location.search), op = /^[a-z0-9-]{2,40}$/.exec(q.get('op') ?? '')?.[0];
  if (DEMO) await (await import('./demo.js')).pokazhi();
  const az = await koySam(op ? `op/v/${op}/az` : 'az');
  const v = az.vhodove.find((x) => x.id === (q.get('v') ?? sessionStorage.getItem(PAMET))) ?? az.vhodove[0];
  if (!v) { location.replace('/profil/'); return new Promise(() => {}); }
  if (!op && !DEMO) sessionStorage.setItem(PAMET, v.id);
  const dopalva = DEMO ? `demo=${DEMO}` : `${op ? 'op' : 'v'}=${v.id}`, kam = (put) => `/${put}/?${dopalva}`;
  const relsa = Boolean($('#stranichno')), abonament = v.kasa === 'domoupravitel' && !DEMO ? kam('abonament') : null;
  const vrazki = relsa ? [] : [['portal', v.kasa ? 'Табло' : 'Портал', true], ['kasa', 'Каса', v.kasa], ['abonament', 'Абонамент', abonament]].filter(([k, , vidima]) => vidima && k !== ekran);
  const ime = op ? 'БУЛАДМИН' : v.ime, rolya = op ? 'Работите като домоуправител' : v.roli.join(', '), kade = [op ? '/operator/' : '/profil/', op ? 'Към панела' : 'Профил'];
  const izborVhod = az.vhodove.length > 1 && h`<label>Вход <select id="izbor-vhod">${az.vhodove.map((x) => h`<option value="${x.id}" ${x === v ? 'selected' : ''}>${x.vhod}</option>`)}</select></label>`;
  $('#koy').innerHTML = parche(relsa
    ? h`${izborVhod}<div class="koy-red">${av(ime, 34)}<span><b>${ime}</b><br>${rolya}</span></div><div class="koy-dolu">${DEMO ? h`<a href="/">Към сайта</a>` : h`<a href="${kade[0]}">${kade[1]}</a>${!op && h`<a href="/profil/#izvestiya">Известия${az.novi > 0 && ` (${az.novi})`}</a>`}<button type="button" class="link" id="izlez">Излезте</button>`}</div>`
    : h`<span><b>${ime}</b><br>${rolya}</span>${izborVhod}${vrazki.map(([k, t]) => h`<a href="${kam(k)}">${t}</a>`)}${DEMO ? h`<a href="/">Към сайта</a>` : h`<a href="${kade[0]}">${kade[1]}</a><button type="button" id="izlez">Излезте</button>`}`);
  if (!DEMO) izhod($('#izlez'));
  $('#izbor-vhod')?.addEventListener('change', (e) => location.assign(`/portal/?v=${e.target.value}`));
  if (az.primer && !DEMO && v.id === 'primer' && $('.dolu')) $('.dolu').hidden = false;
  return { pat: op ? `op/v/${op}` : `v/${v.id}`, primer: az.primer, v, op, dopalva, abonament };
}
/** Записите са приети, но още не са в SharePoint. */
export function chakat(n) {
  let p = $('#chakat');
  if (!p) { p = document.createElement('p'); p.id = 'chakat'; p.setAttribute('role', 'status'); $('#saobshtenie').after(p); }
  p.textContent = n ? `${n === 1 ? '1 запис чака' : `${n} записа чакат`} прехвърляне в SharePoint. Приети са и ще се прехвърлят сами.` : '';
}
export function neTragna(g) {
  $('#main').innerHTML = parche(h`<h1>Страницата не се отвори</h1><p>${g.message}</p><p><a href="/vhod/">Към входа</a></p>`);
}
