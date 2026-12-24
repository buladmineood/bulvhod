// Общото за екрана на домоуправителя и за операторския панел.
import { h, znak } from '../kasa/src/html.js';
import { format } from '../kasa/src/pari.js';
import { pokazhiData as data } from '../kasa/src/dati.js';
import { dobaviDni } from './src/srokove.js';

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
export const kakESmetnato = (x) => `${x.edinitsa === 'obekt' ? `${broyObekti(x.obekti)} по ${format(x.tsena)}` : 'За целия вход'}${x.otstapka ? `, отстъпка ${x.protsent}%` : ''}${x.stavka ? `, ДДС ${x.stavka}% ${format(x.danak)}` : ', без ДДС'}`;
