// „Намерете сградата“ в регистрацията: населено място, адрес или картата, после входът и обектите му.
import { h, parche, $, opts } from '../kasa/src/html.js';
import { cheti } from '../obshto/api.js';

let naseleni = [], mesto = null, karta = null, izbrana = null, namereni = [], zayavka = 0;
export const imaKadastar = () => naseleni.length > 0;
export async function zaredi() { try { ({ naseleni } = await cheti('kadastar')); } catch { naseleni = []; } } // без кадастъра всичко се въвежда на ръка
const etiket = (n) => `${n.ime} (общ. ${n.obshtina})`;

export const sektsiya = () => imaKadastar() && h`<section class="karta" id="kadastar"><h2>Намерете сградата</h2><p>Адресът, обектите, етажите и площите идват от кадастъра. Може и да пропуснете и да въведете всичко по-долу.</p>
  <div class="poleta"><label for="k-mesto">Населено място<input id="k-mesto" list="k-mesta" autocomplete="off" placeholder="гр. …"></label><datalist id="k-mesta">${naseleni.map((n) => h`<option value="${etiket(n)}"></option>`)}</datalist>
  <label for="k-q">Улица и номер, квартал и блок<input id="k-q" autocomplete="off" placeholder="Примерна 5"></label></div>
  <div class="butoni"><button type="button" class="vtori" data-a="tarsi">Търсете</button></div>
  <p id="k-kazva" class="s" role="status"></p><ul class="namereni" id="k-spisak"></ul><div class="karta-myasto" id="k-karta" role="region" aria-label="Карта на сградите" hidden></div><div id="k-izbrana"></div></section>`;

const kazhi = (t) => { $('#k-kazva').textContent = t; };
function risuvaySpisak() {
  $('#k-spisak').innerHTML = parche(namereni.map((s) => h`<li><button type="button" class="vtori" data-a="sgrada" data-id="${s.id}" aria-pressed="${s.id === izbrana?.id}">${s.adres}<br><span class="s">${s.broy} обекта${s.vhodove.length > 1 && `, входове ${s.vhodove.join(', ')}`}, ${s.id}</span></button></li>`));
}
/** Големият град се отваря целият, с броя на сградите по части. */
const blizoDo = (n) => (n.broy > 5000 ? 12 : n.broy > 300 ? 14 : 15);
async function pokazhiKarta(n) {
  if (karta && mesto === n) return;
  const { karta: nova } = await import('../obshto/karta.js');
  karta?.mahni();
  mesto = n;
  $('#k-karta').hidden = false;
  let posledno = '';
  karta = nova($('#k-karta'), { lat: n.lat, lng: n.lng, blizo: blizoDo(n), priIzbor: (id) => izberi(id).catch((g) => kazhi(g.message)), priMestene: async (kv) => {
    posledno = String(kv);
    try { const { sgradi, grupi } = await cheti(`kadastar/${n.ekatte}?karta=${kv}`); if (mesto === n && posledno === String(kv)) { karta.grupi(grupi); karta.pokazhi(sgradi); } } catch (g) { kazhi(g.message); }
  } });
}
export async function tarsi() {
  const t = $('#k-mesto').value.trim().toLowerCase(), q = $('#k-q').value.trim(), moya = ++zayavka;
  const n = naseleni.find((x) => etiket(x).toLowerCase() === t) ?? naseleni.find((x) => t.length > 1 && [x.ime.toLowerCase(), x.ime.toLowerCase().replace(/^\S+ /, '')].includes(t));
  if (!n) { kazhi(t ? 'Това населено място още го няма. Изберете от списъка или въведете данните по-долу.' : 'Изберете населено място.'); return; }
  await pokazhiKarta(n);
  if (!q) { namereni = []; risuvaySpisak(); karta.mesto(n.lat, n.lng, blizoDo(n)); kazhi(`В кадастъра има ${n.broy.toLocaleString('bg-BG')} сгради в ${n.ime}. Въведете адрес или приближете картата и натиснете сградата.`); return; }
  const { sgradi } = await cheti(`kadastar/${n.ekatte}?q=${encodeURIComponent(q)}`);
  if (moya !== zayavka) return;
  namereni = sgradi;
  risuvaySpisak();
  karta.pokazhi(sgradi);
  karta.obhvani(sgradi);
  kazhi(sgradi.length ? `${sgradi.length === 40 ? 'Първите 40 сгради. Допълнете адреса.' : `Намерени: ${sgradi.length}.`}` : 'Няма такава сграда с поне два самостоятелни обекта. Опитайте само с улицата или потърсете на картата.');
}
export async function izberi(id) {
  const moya = ++zayavka, s = await cheti(`kadastar/${mesto.ekatte}/${id}`);
  if (moya !== zayavka) return;
  izbrana = s;
  karta.izberi(s);
  risuvaySpisak();
  $('#k-izbrana').innerHTML = parche(h`<h3>${s.adres}</h3><p class="s">${s.vid}, етажи: ${s.etazhi}, идентификатор ${s.id}</p>
  ${s.vhodove.length > 0 && h`<div class="poleta"><label for="k-vhod">Вход<select id="k-vhod">${s.vhodove.length > 1 && h`<option value="">Изберете</option>`}${opts(s.vhodove.map((v) => [v, `Вход ${v}, обекти: ${s.obekti.filter((o) => o[5] === v).length}`]), s.vhodove.length === 1 ? s.vhodove[0] : '')}<option value="*">Цялата сграда</option></select></label></div>
  ${s.obekti.some((o) => !o[5]) && h`<label class="izbor"><input type="checkbox" id="k-bez">Добавете и обектите без посочен вход (${s.obekti.filter((o) => !o[5]).length}), например гаражи и магазини</label>`}`}
  <div class="butoni"><button type="button" data-a="popalni">Попълнете от кадастъра</button></div>`);
}
/** Избраното като полета за формата или null, ако още не е избран вход. */
export function izbranoto() {
  const vh = $('#k-vhod')?.value ?? '*', s = izbrana;
  if (!vh) { kazhi('Изберете вход.'); $('#k-vhod').focus(); return null; }
  kazhi('');
  const o = s.obekti.filter((x) => vh === '*' || x[5] === vh || (!x[5] && $('#k-bez')?.checked));
  const vhod = vh === '*' ? '' : `, вх. ${vh}`, ednakvi = new Set(o.map((x) => x[1])).size < o.length;
  return {
    ime: `${s.adres.split(', ').slice(1).join(', ') || s.adres}${vhod}`, adres: `${s.adres}${vhod}`, identifikator: s.id, poKontur: o.filter((x) => x[6]).length, bezNomer: o.filter((x) => x[1].startsWith('Обект ') && x[4] === 'жилище').length,
    redove: o.map(([n, ime, etazh, plosht, vid, v, kontur]) => ({ ime: ednakvi && v ? `${ime}, вх. ${v}` : ime, etazh: String(etazh), plosht: String(plosht).replace('.', ','), identifikator: `${s.id}.${n}`, prednaznachenie: vid, iztochnik: kontur ? 'КАИС, отворени данни, площ по контура' : 'КАИС, отворени данни' })),
  };
}
