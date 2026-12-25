// Общото за екрана на домоуправителя и за операторския панел.
import { h, znak } from '../kasa/src/html.js';
import { format } from '../kasa/src/pari.js';
import { pokazhiData as data } from '../kasa/src/dati.js';
import { dobaviDni } from './src/srokove.js';
import { NIVA, FUNKTSII, VAV_VSEKI, MYASTO, granitsa, pokazhiBroy } from './src/niva.js';

export const broyObekti = (n) => `${n} ${n === 1 ? 'обект' : 'обекта'}`;
const ST = {
  proben: (x) => ['chaka', `Пробен до ${data(x.kray)}`],
  aktiven: (x) => ['ok', `${x.podaren ? 'Подарен' : 'Платен'} до ${data(x.kray)}`],
  gratisen: (x) => ['zle', `Изтекъл, пълен достъп до ${data(x.gratisDo)}`],
  ogranichen: (x) => ['zle', `Само за четене от ${data(dobaviDni(x.gratisDo, 1))}`],
  prekraten: (x) => ['zle', `Прекратен от ${data(dobaviDni(x.kray, 1))}`],
};
export const znakSt = (x) => h`${znak(...ST[x.st](x))}${x.prekraten && x.st !== 'prekraten' && h`<br><span class="s">Няма да се подновява</span>`}`;
export const stIskane = (i, dnes) => (i.st === 'plateno' ? znak('ok', `Платена на ${data(i.plateno.data)}`) : i.st === 'otkazano' ? znak('zle', i.faktura ? 'Сторнирана' : 'Отказано') : i.padezh < dnes ? znak('zle', `Просрочена от ${data(i.padezh)}`) : znak('chaka', `Чака до ${data(i.padezh)}`));
export const kakESmetnato = (x) => `${x.minimum ? 'Най-малката сума за плана' : x.edinitsa === 'obekt' ? `${broyObekti(x.obekti)} по ${format(x.tsena)}` : 'За целия вход'}${x.otstapka ? `, отстъпка ${x.protsent}%` : ''}${x.stavka ? `, ДДС ${x.stavka}% ${format(x.danak)}` : ', без ДДС'}`;
/** Какво влиза във всеки план, ред по ред. */
export const tablitsaFunktsii = () => {
  const n = Object.keys(NIVA), znakche = (x) => (x === 'Да' ? h`<b class="da">✓ Да</b>` : x === 'Не' ? h`<span class="s">Не</span>` : x);
  return h`<div class="scroll"><table class="funktsii"><thead><tr><th scope="col">Функция</th>${n.map((k) => h`<th scope="col">${NIVA[k].ime}</th>`)}</tr></thead><tbody>
  ${Object.entries(FUNKTSII).map(([f, x]) => h`<tr><th scope="row">${x.ime}</th>${n.map((k) => { const b = granitsa(k, f); return h`<td>${x.broy[0] > 0 && b === Infinity ? 'Без ограничение' : znakche(pokazhiBroy(b))}</td>`; })}</tr>`)}
  <tr><th scope="row">Място за прикачени файлове</th>${n.map((k) => h`<td>${MYASTO[k] / 1024} GB</td>`)}</tr>
  ${VAV_VSEKI.map((x) => h`<tr><th scope="row">${x}</th>${n.map(() => h`<td>${znakche('Да')}</td>`)}</tr>`)}</tbody></table></div>`;
};
