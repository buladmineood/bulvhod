// Страничното меню, цветната лента и дребните части, които се повтарят във всички работни екрани.
import { h, parche, Html, $ } from '../kasa/src/html.js';
import { ikona } from './ikoni.js';
export { ikona };

/** Цвят и три икони за всеки екран. Няма ли запис, лентата е синя. */
const LENTI = {
  tablo: ['tm', 'layout-dashboard', 'users', 'bell'], vhod: ['tm', 'layout-dashboard', 'coins', 'bell'], kalendar: ['si', 'calendar-days', 'clock', 'party-popper'],
  hora: ['nb', 'users', 'key-round', 'mail'], kniga: ['nb', 'file-text', 'pen-line', 'users'], obekti: ['nb', 'building', 'map', 'file-text'], moite: ['nb', 'building', 'file-text', 'users'], kontakti: ['nb', 'users', 'smartphone', 'mail'],
  razhodi: ['zl', 'receipt', 'coins', 'wrench'], otcheti: ['zl', 'chart-column', 'receipt', 'check'], naemi: ['zl', 'store', 'antenna', 'coins'], zaemane: ['zl', 'store', 'clock', 'calendar-check'], kontragenti: ['zl', 'handshake', 'receipt', 'wrench'],
  plashtaniya: ['zl', 'wallet', 'receipt', 'coins'], taksi: ['zl', 'calculator', 'users', 'coins'], fondove: ['zl', 'coins', 'target', 'wallet'], priklyuchvane: ['zl', 'lock', 'coins', 'check'], prevodi: ['zl', 'landmark', 'arrow-right-left', 'coins'], izchisleniya: ['zl', 'chart-column', 'scale', 'calculator'],
  sabraniya: ['si', 'gavel', 'users', 'badge-check'], ankety: ['si', 'vote', 'thumbs-up', 'clock'], organi: ['si', 'badge-check', 'users', 'clock'], obshtina: ['si', 'landmark', 'stamp', 'file-text'], signali: ['nb', 'wrench', 'lightbulb', 'arrow-up-down'], poddrazhka: ['nb', 'calendar-check', 'shield-check', 'umbrella'], delo: ['si', 'folder-open', 'stamp', 'archive'], dokumenti: ['si', 'folder-open', 'stamp', 'file-text'],
  pomosht: ['tm', 'life-buoy', 'message-circle', 'clock'], zapitvaniya: ['tm', 'life-buoy', 'message-circle', 'clock'], pregled: ['tm', 'layout-dashboard', 'building', 'coins'], vhodove: ['nb', 'building', 'users', 'clock'], fakturi: ['zl', 'receipt', 'coins', 'send'], firma: ['zl', 'landmark', 'credit-card', 'receipt'], tseni: ['zl', 'coins', 'calculator', 'calendar-days'], operatori: ['si', 'users', 'key-round', 'shield-check'], zhurnal: ['si', 'archive', 'history', 'clock'],
  profil: ['tm', 'user', 'shield-check', 'bell'], izvestiya: ['tm', 'bell', 'mail', 'smartphone'],
};
/** Екранът започва с <p class="nad">, <h1>, <p class="s"> и <div class="butoni lb">. Те отиват в лентата, останалото под нея. */
export function sLenta(ekran, html) {
  const t = parche(html).replace(/(\d) (г\.|ч\.)/g, '$1\u00a0$2'), m = /^\s*(<button[^>]*class="link"[^>]*>[^<]*<\/button>|<p class="nad">[\s\S]*?<\/p>)?\s*(<h1>[\s\S]*?<\/h1>)\s*(<p class="s">[\s\S]*?<\/p>)?\s*(<div class="butoni lb">[\s\S]*?<\/div>)?/.exec(t);
  if (!m) return `<div class="telo-vatre">${t}</div>`;
  const [tsvyat, a, b, c] = LENTI[ekran] ?? ['si', 'file-text', 'users', 'check'];
  return `<div class="band ${tsvyat}"><div class="band-t">${m.slice(1).filter(Boolean).join('')}</div><div class="art" aria-hidden="true"><u></u><i class="a1">${ikona(a, 42).t}</i><i class="a2">${ikona(b, 28).t}</i><i class="a3">${ikona(c, 28).t}</i><i class="a4"></i></div></div><div class="telo-vatre">${t.slice(m[0].length)}</div>`;
}

/** `grupi` е [[заглавие или null, [[адрес, име, икона, брой]]]]. */
export function relsa(grupi, izbran) {
  const pulni = grupi.map(([t, r]) => [t, r.filter(Boolean)]).filter(([, r]) => r.length), broy = pulni.flatMap(([, r]) => r).reduce((s, x) => s + (x[3] || 0), 0);
  $('#nav').innerHTML = parche(pulni.map(([t, r]) => h`${t && h`<small>${t}</small>`}${r.map(([a, ime, ik, n]) => h`<a href="${a}" ${a === izbran ? new Html('aria-current="page"') : ''}>${ikona(ik, 17)}<span>${ime}</span>${n > 0 && h`<em aria-label="${n} за преглед">${n}</em>`}</a>`)}`));
  let b = $('#menyu');
  if (!b) {
    b = document.createElement('button');
    Object.assign(b, { id: 'menyu', type: 'button' });
    b.setAttribute('aria-controls', 'nav');
    b.addEventListener('click', () => zatvoriMenyu(!$('#stranichno').classList.contains('otvoreno')));
    $('#nav').before(b);
    $('#nav').addEventListener('click', (e) => { if (e.target.closest('a')) zatvoriMenyu(); });
  }
  b.innerHTML = parche(h`${ikona('menu', 18)}Меню${broy > 0 && h`<em>${broy}</em>`}`);
  zatvoriMenyu();
  // Избраният ред да се вижда и когато менюто е по-дълго от екрана.
  const st = $('#stranichno'), iz = $('#nav a[aria-current]');
  if (iz && st.scrollHeight > st.clientHeight) { const r = iz.getBoundingClientRect(), pod = r.bottom + 50 - Math.min(innerHeight, st.getBoundingClientRect().bottom); if (pod > 0) st.scrollTop += pod; else if (r.top < st.getBoundingClientRect().top + 10) st.scrollTop -= st.getBoundingClientRect().top + 60 - r.top; }
}
export function zatvoriMenyu(otvoreno = false) { $('#stranichno').classList.toggle('otvoreno', otvoreno); $('#menyu')?.setAttribute('aria-expanded', String(otvoreno)); }

const TSVETOVE = ['#2f5f9e', '#7a5410', '#10294c', '#4a5a75', '#85601a'];
export function av(ime, n = 36) {
  const x = String(ime || '?').replace(/[„“"]/g, '').split(' ').filter(Boolean);
  return new Html(`<i class="av" aria-hidden="true" style="width:${n}px;height:${n}px;font-size:${Math.round(n * 0.38)}px;background:${TSVETOVE[[...String(ime)].reduce((a, c) => a + c.charCodeAt(0), 0) % 5]}">${parche([x[0]?.[0] ?? '?', x[1]?.[0] ?? ''])}</i>`);
}
export const ko = (ik, vid = '') => h`<i class="ko ${vid}">${ikona(ik, 21)}</i>`;
const ZNATSI = { ok: '<path d="M5 13l4 4L19 7"/>', zle: '<path d="M12 8v5m0 3.5v.01M12 3l10 18H2z"/>', chaka: '<path d="M12 7v5l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z"/>' };
/** Състояние: икона, дума и цвят. */
export const zn = (vid, t) => h`<span class="zn ${vid}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${new Html(ZNATSI[vid])}</svg>${t}</span>`;
export const dva = (a, b) => h`<b>${a}</b>${b && h`<br><span class="s">${b}</span>`}`;
/** Избор с плочки вместо падащ списък. */
export const plochki = (ime, dvoyki, izbran, ikoni = null) => h`<div class="plochki ${ikoni ? 'iki' : ''}">${dvoyki.map(([k, t]) => h`<label><input type="radio" name="${ime}" value="${k}" ${k === izbran ? 'checked' : ''} required>${ikoni && ikona(ikoni[k], 21)}${t}</label>`)}</div>`;
export const otmetka = (ime, t, da = false) => h`<label class="izbor"><input type="checkbox" name="${ime}" ${da ? 'checked' : ''}><span>${t}</span></label>`;
export const chipove = (d, dvoyki, izbran) => h`<div class="chipove">${dvoyki.map(([k, t, n]) => h`<button type="button" class="chip" data-a="${d}" data-id="${k}" aria-pressed="${k === izbran}">${t}${n !== undefined && h` <span>${n}</span>`}</button>`)}</div>`;
