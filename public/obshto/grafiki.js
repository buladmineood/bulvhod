// Графиките на таблата. Цветовете са в grafiki.css и са проверени за далтонизъм в светъл и тъмен режим.
import { h } from '../kasa/src/html.js';
import { format } from '../kasa/src/pari.js';

const MES = ['яну', 'фев', 'март', 'апр', 'май', 'юни', 'юли', 'авг', 'сеп', 'окт', 'ное', 'дек'];
export const kratak = (period) => MES[Number(period.slice(5)) - 1];

/** Кръгъл връх на скалата в центове: 1, 2, 2,5 или 5 по степен на десет. */
export function vrah(nay) {
  if (nay <= 0) return 10000;
  const s = 10 ** Math.floor(Math.log10(nay));
  return [1, 2, 2.5, 5, 10].map((k) => k * s).find((x) => x >= nay);
}
const legenda = (redove) => h`<ul class="legenda">${redove.map(([k, t]) => h`<li class="${k}">${t}</li>`)}</ul>`;

/** Колони по месеци, една или две редици: [{ period, a, b }]. Същите числа стоят и в таблицата под тях. */
export function koloni(danni, [imeA, imeB]) {
  const dve = Boolean(imeB), zaglavie = dve ? `${imeA} и ${imeB.toLowerCase()} по месеци` : `${imeA} по месеци`;
  const W = 640, H = 220, L = 46, D = 26, G = 12, V = H - D - G, nay = vrah(Math.max(...danni.map((x) => Math.max(x.a, x.b ?? 0))));
  const st = (W - L) / danni.length, w = Math.min(22, st / 2 - 6), y = (v) => G + V - V * Math.max(0, v) / nay;
  const kolona = (x, v, kl) => { const r = Math.min(4, y(0) - y(v)); return v > 0 && h`<path class="${kl}" d="M${x} ${y(0)}V${y(v) + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z"/>`; };
  return h`<div class="gr-gore"><h2>${zaglavie}</h2>${dve && legenda([['a', imeA], ['b', imeB]])}</div>
  <svg class="grafika" viewBox="0 0 ${W} ${H}" role="img" aria-label="${zaglavie}. Числата са в таблицата под графиката.">
    ${[0, nay / 2, nay].map((t) => h`<line class="os" x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${String(t / 100).replace('.', ',')}</text>`)}
    ${danni.map((x, i) => { const c = L + st * (i + 0.5); return h`<g class="mesets" data-kazva="${kratak(x.period)} ${x.period.slice(0, 4)}|${imeA}: ${format(x.a)}${dve ? `|${imeB}: ${format(x.b)}` : ''}"><rect class="hvat" x="${L + st * i}" y="0" width="${st}" height="${H}"/>${dve ? [kolona(c - w - 1, x.a, 'a'), kolona(c + 1, x.b, 'b')] : kolona(c - w / 2, x.a, 'a')}<text x="${c}" y="${H - 6}" text-anchor="middle">${kratak(x.period)}</text></g>`; })}
  </svg>
  <details class="chisla"><summary>Числата в таблица</summary><table><thead><tr><th>Месец</th><th class="n">${imeA}</th>${dve && h`<th class="n">${imeB}</th>`}</tr></thead><tbody>${danni.map((x) => h`<tr><td>${kratak(x.period)} ${x.period.slice(0, 4)}</td><td class="n">${format(x.a)}</td>${dve && h`<td class="n">${format(x.b)}</td>`}</tr>`)}</tbody></table></details>`;
}

/** Хоризонтални ленти: [[текст, стойност]], в центове или както каже `pokazvane`. Сумата е изписана до всяка, затова няма ос. */
export function lenti(redove, pokazvane = format) {
  const nay = Math.max(1, ...redove.map(([, x]) => x));
  return h`<dl class="lenti">${redove.map(([t, x]) => h`<div><dt>${t}</dt><dd><i style="width:${(Math.max(0, x) / nay * 100).toFixed(1)}%"></i></dd><dd class="n">${pokazvane(x)}</dd></div>`)}</dl>`;
}
/** Напредък към цел; над сто процента лентата е пълна. */
export const napredak = (dyal) => h`<div class="napredak" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, dyal * 100)).toFixed(1)}%"></i></div>`;

/** Сумира по вид и подрежда от най-голямото. Над шест вида остатъкът е накуп. */
export function poVid(razhodi, imena) {
  const s = new Map();
  for (const r of razhodi) s.set(r.vid, (s.get(r.vid) ?? 0) + r.suma);
  const p = [...s].map(([k, x]) => [imena[k].replace(/^Разходи за (възнаграждение на )?/, '').replace(/^./, (z) => z.toUpperCase()), x]).sort((a, b) => b[1] - a[1]);
  return p.length > 6 ? [...p.slice(0, 5), ['Всичко останало', p.slice(5).reduce((a, [, x]) => a + x, 0)]] : p;
}

// ---- подсказката над колоните, с мишка и с докосване
let balon = null;
function pokazhi(e) {
  const g = e.target.closest?.('[data-kazva]');
  if (!g) { if (balon) balon.hidden = true; return; }
  if (!balon) { balon = document.createElement('div'); balon.className = 'balon'; balon.setAttribute('aria-hidden', 'true'); document.body.append(balon); }
  balon.replaceChildren(...g.dataset.kazva.split('|').map((t, i) => { const x = document.createElement(i ? 'span' : 'b'); x.textContent = t; return x; }));
  balon.hidden = false;
  const r = g.getBoundingClientRect(), b = balon.getBoundingClientRect();
  balon.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2))}px`;
  balon.style.top = `${Math.max(8, r.top - b.height - 4)}px`;
}
document.addEventListener('pointerover', pokazhi);
document.addEventListener('pointerdown', pokazhi);
addEventListener('scroll', () => { if (balon) balon.hidden = true; }, { passive: true });
