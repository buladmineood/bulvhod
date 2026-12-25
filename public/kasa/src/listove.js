// Листовете, които се виждат и от касата, и от живущите.
import { format, sbor } from './pari.js';
import { pokazhiPeriod, pokazhiData } from './dati.js';
import { FONDOVE, MESTA, PRIHODI, RAZHODI } from './zues.js';
import { h } from './html.js';

export const glava = (es, zaglavie, pod, primer = false) => h`<header><img src="/brand/logos/bulvhod-logo-color.svg" alt="БулВход"><p>${es.ime}<br>${es.adres}${primer && h`<br>Примерни данни`}</p></header><h2>${zaglavie}</h2><p class="s">${pod}</p>`;

/** `o` е резултатът от otchet(); публикуваният идва готов от сървъра, без разходите един по един. */
export function otchetList(es, o, primer = false) {
  const ot = o.ot, d = o.do;
  const mesechen = ot === d;
  const suma = (x) => (x ? format(x) : '–');
  const F = Object.keys(FONDOVE);
  return h`${glava(es, mesechen ? 'Ежемесечен отчет за приходите и разходите на етажната собственост' : 'Отчет за приходите и разходите на етажната собственост', mesechen ? `За ${pokazhiPeriod(ot)} По образеца по чл. 23, ал. 1, т. 3а ЗУЕС.` : `От ${pokazhiPeriod(ot)} до ${pokazhiPeriod(d)}`, primer)}
  <h3>Приходи</h3><table><tbody>${PRIHODI.map(([n, ime]) => h`<tr class="grupa"><td>${n}. ${ime}</td><td class="n">${suma(o.prihodi[n])}</td></tr>${{ I: 'poddrazhka', II: 'remont' }[n] && [['tekushti', mesechen ? 'за месеца' : 'за периода'], ['stari', 'стари задължения'], ['avans', 'предплатени'], ['storno', 'сторнирани']].filter(([k]) => o.vnoski[{ I: 'poddrazhka', II: 'remont' }[n]][k]).map(([k, t]) => h`<tr class="red"><td>${t}</td><td class="n">${format(o.vnoski[{ I: 'poddrazhka', II: 'remont' }[n]][k])}</td></tr>`)}`)}<tr class="obshto"><td>Общо приходи</td><td class="n">${format(o.obshtoPrihodi)}</td></tr></tbody></table>
  <h3>Разходи</h3><table><tbody>${RAZHODI.map(([n, ime, r]) => h`<tr class="grupa"><td>${n}. ${ime}</td><td class="n">${suma(sbor(r, ([k]) => o.razhodi[k]))}</td></tr>${n !== 'V' && r.map(([k, t]) => h`<tr class="red"><td>${k.split('.')[1]}. ${t}</td><td class="n">${suma(o.razhodi[k])}</td></tr>`)}`)}<tr class="obshto"><td>Общо разходи</td><td class="n">${format(o.obshtoRazhodi)}</td></tr></tbody></table>
  <h3>Наличност по фондове</h3><p class="s">Тази част не е в образеца. Добавена е от БулВход.</p>
  <table><thead><tr><th></th>${F.map((f) => h`<th class="n">${FONDOVE[f]}</th>`)}</tr></thead><tbody>${[['В началото', 'nachalo'], ['Приходи', 'prihodi'], ['Разходи', 'razhodi'], ['В края', 'kray']].map(([t, k]) => h`<tr class="${k === 'kray' ? 'obshto' : ''}"><td>${t}</td>${F.map((f) => h`<td class="n">${format(k === 'razhodi' && o.fondove[f][k] ? -o.fondove[f][k] : o.fondove[f][k])}</td>`)}</tr>`)}
  ${Object.entries(MESTA).map(([m, t]) => h`<tr class="red"><td>${t}</td>${F.map((f) => h`<td class="n">${suma(o.fondove[f].mesta[m])}</td>`)}</tr>`)}<tr><td>Неплатени вноски с минал падеж</td>${F.map((f) => h`<td class="n">${suma(o.fondove[f].nesabrano)}</td>`)}</tr></tbody></table>
  <p class="s">${o.dalzhatObekti === 1 ? '1 обект има' : `${o.dalzhatObekti} обекта имат`} неплатени вноски. Отчетът за входа не посочва кои.${o.razlikaKasa ? ` При последното броене касата е с разлика ${format(o.razlikaKasa)}.` : ''}</p>
  <div class="podpisi"><span>Съставител</span><span>Дата</span></div>`;
}

export const imeZad = (x) => (x.period ? `${pokazhiPeriod(x.period)}, ${x.fond === 'remont' ? 'ремонт' : 'поддържане'}` : `Старо задължение, ${x.fond === 'remont' ? 'ремонт' : 'поддържане'}`);
/** Квитанцията, същата в касата и в приложението за телефон. */
export function kvitantsiyaList(es, obekt, p, nachisleniya, primer = false) {
  return h`${glava(es, `Квитанция № ${p.nomer}`, `${pokazhiData(p.data)} ${MESTA[p.myasto]}`, primer)}<p>Получено от ${obekt.ime}${p.platets && `, ${p.platets}`}.${p.storno ? ` Сторнирана с № ${p.storno.nomer} на ${pokazhiData(p.storno.data)}` : ''}</p>
  <table><tbody>${p.redove.map((r) => { const x = nachisleniya.find((n) => n.id === r.nachislenie); return h`<tr><td>${x ? imeZad(x) : `Предплатено, ${r.fond === 'remont' ? 'ремонт' : 'поддържане'}`}</td><td class="n">${format(r.suma)}</td></tr>`; })}
  ${Object.keys(FONDOVE).map((f) => [f, sbor(p.redove.filter((r) => r.fond === f), (r) => r.suma)]).filter(([, x]) => x).map(([f, x]) => h`<tr class="grupa"><td>Фонд „${FONDOVE[f]}“</td><td class="n">${format(x)}</td></tr>`)}<tr class="obshto"><td>Общо</td><td class="n">${format(p.suma)}</td></tr></tbody></table><div class="podpisi"><span>Касиер</span></div>`;
}
