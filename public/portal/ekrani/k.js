// Общото за екраните на модулите: състоянието, записът, файловете и полетата.
import { h, parche, $, opts, Html } from '../../kasa/src/html.js';
import { procheti, format } from '../../kasa/src/pari.js';
import { dnesVSofia, sega, pokazhiData } from '../../kasa/src/dati.js';
import { zapishi, cheti, kachi } from '../../obshto/api.js';
import { svaliList, zapaziFayl } from '../../kasa/src/svali.js';
import { ikona } from '../../obshto/relsa.js';
import { imeDen } from '../../obshto/rabotno.js';
import { tochno } from '../src/moduli/obshto.js';
import { posledenIzbor } from '../src/organi.js';
export { h, $, opts, Html, format, pokazhiData, zapaziFayl, imeDen };

/** `m` е изгледът на модулите, `s` порталът. Функциите за прозореца ги дава app.js. */
export const K = { m: null, s: null, kasata: null, pat: '', id: '', v: {}, put: [], otvori: null, pitay: null, zatvori: null, risuvay: null, kazhi: null };
export const dnes = () => dnesVSofia();
export const segaTochno = () => tochno(sega());
export const den = (d) => pokazhiData(d);
/** „04.01.“ */
export const kasa_ = (d) => pokazhiData(d).slice(0, 6);
export const denIme = (d) => `${imeDen(d)}, ${pokazhiData(d)}`;
export const koga = (t) => `${pokazhiData(t.slice(0, 10))}, ${t.slice(11, 16)} ч.`;
export const kogaMs = (iso) => koga(tochno(Date.parse(iso)));
export const imeNa = (id) => K.s.hora.find((x) => x.id === id)?.ime ?? '';
export const obektIme = (id) => K.s.obekti.find((o) => o.id === id)?.ime ?? '';
export const sobstvenitsi = (obekt) => K.s.vrazki.filter((x) => x.obekt === obekt && x.rolya === 'sobstvenik' && !x.spryan && x.ot <= dnes() && (!x.do || x.do >= dnes())).map((x) => K.s.hora.find((y) => y.id === x.potrebitel)).filter(Boolean);
export const predsedatel = () => { const c = posledenIzbor(K.s, 'upravlenie')?.chlenove ?? []; return c.find((x) => x.predsedatel) ?? c[0] ?? null; };
export const broy = (n, edno, mnogo) => `${n} ${n === 1 ? edno : mnogo}`;

export async function zaredi() { K.m = await cheti(`${K.pat}/moduli`); return K.m; }
export async function zapishiM(tip, k = {}) { K.m = await zapishi(`${K.pat}/moduli`, { tip, ...k }); K.priemi?.(); }
/** Има ли го планът; иначе казва къде го има. */
export const ima = (f) => K.m.granitsi[f] > 0;
export const zaPlan = (tekst) => h`<div class="kapaka"><b>Не е във Вашия план</b><p>${tekst} ${K.abonament ? h`Планът се сменя от <a href="${K.abonament}">„Абонамент“</a>.` : 'Планът го избира домоуправителят.'}</p></div>`;

/** „24,00“ → центове; празното е null. */
export function pari(t) { const x = String(t ?? '').trim(); if (!x) return null; const c = procheti(x); if (c === null) throw new Error('Въведете сума като 24,00.'); return c; }
export const zaPole = (c) => (c ? format(c).replace(/\s*€/, '') : '');
export function pole(ime, etiket, { tip = 'text', st = '', pod = '', attr = '', nezad = false } = {}) {
  const obshto = new Html(`${nezad ? '' : 'required '}${attr}`);
  return h`<label>${etiket}${nezad && h` <small>(по желание)</small>`}${tip === 'dalag' ? h`<textarea name="${ime}" rows="4" ${obshto}>${st}</textarea>` : h`<input name="${ime}" type="${tip}" value="${st}" ${obshto}>`}${pod && h`<small>${pod}</small>`}</label>`;
}
export const paripole = (ime, etiket, st, oshte = {}) => pole(ime, etiket, { st: zaPole(st), attr: 'inputmode="decimal" placeholder="0,00" autocomplete="off"', ...oshte });
export const izbor = (ime, etiket, dvoyki, st, { pod = '', prazno = '', attr = '' } = {}) => h`<label>${etiket}<select name="${ime}" ${new Html(attr)}>${prazno && h`<option value="">${prazno}</option>`}${opts(dvoyki, st)}</select>${pod && h`<small>${pod}</small>`}</label>`;
export const fayl = (etiket = 'Снимки или PDF') => h`<label class="kachi">${etiket} <small>(по желание, до 5 MB всеки)</small><input type="file" name="faylove" multiple accept="image/jpeg,image/png,image/webp,application/pdf"></label>`;
export const greshka = h`<p class="greshka" role="alert"></p>`;
/** Качва избраните файлове и връща номерата им за записа. */
export async function prikacheni(form) {
  const vhod = form.elements.faylove, izhod = [];
  for (const f of vhod?.files ?? []) izhod.push(await kachi(`${K.pat}/fayl`, f));
  return izhod;
}
export const faylove = (spisak) => (spisak?.length ? h`<div class="faylove">${spisak.map((f) => h`<a class="link" target="_blank" rel="noopener" href="/api/${K.pat}/fayl?id=${f.id}">${ikona('paperclip', 16)}${f.ime}</a>`)}</div>` : '');

// ---- листове: преглед в прозореца и PDF
const LOGO = '/brand/logos/bulvhod-logo-color.svg';
export const list = (zaglavie, pod, tyalo, predmet = 'Документ на етажна собственост') => h`<article class="list" data-predmet="${predmet}"><header><img src="${LOGO}" alt="БулВход"><p>${K.s.es.ime}<br>${K.s.es.adres}</p></header><h2>${zaglavie}</h2>${pod && h`<p class="s">${pod}</p>`}${tyalo}</article>`;
let imeto = 'dokument';
/** Бутоните остават долу, а листът се превърта над тях. */
export function pokazhi(l, ime, butoni = '') {
  imeto = ime;
  K.otvori(h`<h2 id="dz" class="skrito">Преглед на документа</h2>${l}<p class="greshka" role="alert"></p><div class="butoni"><button type="button" data-a="svaliPokazan">Свалете PDF</button>${butoni}<button type="button" class="vtori" data-a="zatvori">Затворете</button></div>`, null, true);
}
export const svaliPokazan = () => svaliList($('#prozorets .list'), imeto);
export { parche };
