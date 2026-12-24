// Връзката на екраните със сървъра.
import { h, parche, $ } from '../kasa/src/html.js';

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
  const g = new Error(x.greshka);
  g.status = r.status;
  throw g;
}
export const cheti = (pat) => zayavka(pat);
export const prati = (pat, telo = {}) => zayavka(pat, telo);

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
  const vrazki = [['portal', v.kasa ? 'Табло' : 'Портал', true], ['kasa', 'Каса', v.kasa], ['abonament', 'Абонамент', v.kasa === 'domoupravitel' && !DEMO]].filter(([k, , vidima]) => vidima && k !== ekran);
  $('#koy').innerHTML = parche(h`<span><b>${op ? 'БУЛАДМИН' : v.ime}</b><br>${op ? 'Работите като домоуправител' : v.roli.join(', ')}</span>
    ${az.vhodove.length > 1 && h`<label>Вход <select id="izbor-vhod">${az.vhodove.map((x) => h`<option value="${x.id}" ${x === v ? 'selected' : ''}>${x.vhod}</option>`)}</select></label>`}
    ${vrazki.map(([k, t]) => h`<a href="${kam(k)}">${t}</a>`)}
    ${DEMO ? h`<a href="/">Към сайта</a>` : h`<a href="${op ? '/operator/' : '/profil/'}">${op ? 'Към панела' : 'Профил'}</a>
    <button type="button" id="izlez">Излезте</button>`}`);
  if (!DEMO) izhod($('#izlez'));
  $('#izbor-vhod')?.addEventListener('change', (e) => location.assign(`/portal/?v=${e.target.value}`));
  if (az.primer && !DEMO && v.id === 'primer' && $('.dolu')) $('.dolu').hidden = false;
  return { pat: op ? `op/v/${op}` : `v/${v.id}`, primer: az.primer, v, op, dopalva };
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
