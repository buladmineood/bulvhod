// Връзката на екраните със сървъра.
import { h, parche, $ } from '../kasa/src/html.js';

async function zayavka(pat, telo) {
  let r;
  try {
    r = await fetch(`/api/${pat}`, telo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) });
  } catch { throw new Error('Няма връзка със сървъра. Проверете интернет и опитайте пак.'); }
  const x = await r.json().catch(() => ({ greshka: 'Сървърът не отговори. Опитайте пак.' }));
  if (r.ok) return x;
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

const PAMET = 'bulvhod-vhod';
/** Влезлият човек, избраният вход и лентата горе. Без сесия води към входа. */
export async function lenta(ekran) {
  let az;
  try { az = await cheti('az'); } catch (g) {
    if (g.status !== 401) throw g;
    location.replace('/vhod/');
    return new Promise(() => {});
  }
  const v = az.vhodove.find((x) => x.id === sessionStorage.getItem(PAMET)) ?? az.vhodove[0];
  if (!v) throw new Error('Имейлът Ви вече не е свързан с вход. Обърнете се към домоуправителя.');
  sessionStorage.setItem(PAMET, v.id);
  $('#koy').innerHTML = parche(h`<span><b>${v.ime}</b><br>${v.roli.join(', ')}</span>
    ${az.vhodove.length > 1 && h`<label>Вход <select id="izbor-vhod">${az.vhodove.map((x) => h`<option value="${x.id}" ${x === v ? 'selected' : ''}>${x.vhod}</option>`)}</select></label>`}
    ${v.kasa && (ekran === 'kasa' ? h`<a href="/portal/">Портал</a>` : h`<a href="/kasa/">Каса</a>`)}
    <button type="button" id="izlez">Излезте</button>`);
  $('#izlez').addEventListener('click', async () => { await prati('izlez').catch(() => {}); location.assign('/vhod/'); });
  $('#izbor-vhod')?.addEventListener('change', (e) => { sessionStorage.setItem(PAMET, e.target.value); location.reload(); });
  if (az.primer) $('.dolu').hidden = false;
  return { pat: `v/${v.id}`, primer: az.primer };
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
