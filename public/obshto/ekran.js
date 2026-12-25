// Общото за малките екрани: прозорец, съобщение, форми и бутони.
import { h, parche, $ } from '../kasa/src/html.js';
import { kamVlizane } from './api.js';
import { av } from './relsa.js';

let sled = null, t;
export function kazhi(x) { clearTimeout(t); $('#saobshtenie').textContent = x; t = setTimeout(() => { $('#saobshtenie').textContent = ''; }, 6000); }
export const zatvori = () => $('#prozorets').close();
export function pitay(zaglavie, tyalo, buton, pri) {
  sled = pri;
  const p = $('#prozorets');
  p.classList.remove('shirok');
  p.innerHTML = parche(h`<form data-f="prozorets"><h2 id="dz">${zaglavie}</h2>${tyalo}<p class="greshka" role="alert"></p><div class="butoni"><button>${buton}</button><button type="button" class="vtori" data-a="zatvori">Назад</button></div></form>`);
  if (!p.open) p.showModal();
}
/** `deystviya` са по data-a, `formi` по data-f. След успешна форма екранът се рисува наново. */
export function svarzhi({ deystviya, formi = {}, risuvay }) {
  const vsichki = { zatvori, ...deystviya };
  const F = { prozorets: async (f) => { const x = await sled(f); zatvori(); return x; }, ...formi };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    b.disabled = true;
    try { await vsichki[b.dataset.a](b.dataset.id, b); } catch (g) { if (g.status === 401) return kamVlizane(); kazhi(g.message); if (g instanceof TypeError) console.error(g); } finally { b.disabled = false; }
  });
  document.addEventListener('submit', async (e) => {
    e.preventDefault();
    const el = e.target, gr = $('.greshka', el), b = $('button:not([type])', el) ?? {};
    gr.textContent = '';
    b.disabled = true;
    try { const x = await F[el.dataset.f](Object.fromEntries(new FormData(el)), el); if (x !== undefined) { risuvay(); kazhi(x); } }
    catch (g) { if (g.status === 401) return kamVlizane(); gr.textContent = g.message; gr.scrollIntoView({ block: 'nearest' }); if (g instanceof TypeError) console.error(g); }
    finally { b.disabled = false; }
  });
}
/** Кой е влязъл, на страниците, които не са за един вход. */
export function koyE(az, oshte = '', rolya = '') {
  if ($('#stranichno')) {
    $('#koy').innerHTML = parche(h`<div class="koy-red">${av(az.ime || az.imeyl, 34)}<span><b>${az.ime || az.imeyl}</b><br>${rolya || (az.ime ? az.imeyl : '')}</span></div><div class="koy-dolu">${oshte}<button type="button" class="link" id="izlez">Излезте</button></div>`);
    return;
  }
  $('#koy').innerHTML = parche(h`<span>${az.ime && h`<b>${az.ime}</b><br>`}${az.imeyl}</span>${oshte}<button type="button" id="izlez">Излезте</button>`);
}
