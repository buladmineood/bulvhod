// Проверка на документ за задължения по кода от QR. Имена не се показват.
import { cheti } from '../obshto/api.js';
import { h, parche, $, znak } from '../kasa/src/html.js';
import { pokazhiData } from '../kasa/src/dati.js';
import { format } from '../kasa/src/pari.js';

const main = $('#main'), [, es, kod] = /^([a-z0-9-]{2,40})\.([a-z0-9]{10,12})$/.exec(new URLSearchParams(location.search).get('d') ?? '') ?? [];
const pokazhi = (x) => { main.innerHTML = parche(x); };
const nyama = (tekst) => pokazhi(h`<h1>Документът не е намерен</h1><p>${tekst}</p><p class="s">Сканирайте кода отново. Ако пак не се открие, попитайте домоуправителя на входа, преди да разчитате на документа.</p>`);

if (!es) nyama('Адресът е непълен.');
else try {
  const x = await cheti(`spravka/${es}/${kod}`);
  pokazhi(h`<h1>${x.anuliran ? 'Документът е анулиран' : 'Документът е издаден от входа'}</h1>
    <p class="sastoyanie ${x.anuliran ? 'losho' : 'dobro'}">${znak(x.anuliran ? 'zle' : 'ok', x.anuliran ? 'Не разчитайте на него. Поискайте нов.' : 'Сравнете данните с документа, който държите.')}</p>
    <dl class="danni"><div><dt>Етажна собственост</dt><dd>${x.vhod}</dd></div><div><dt>Документ</dt><dd>${x.nomer}</dd></div><div><dt>Обект</dt><dd>${x.obekt}</dd></div><div><dt>Към дата</dt><dd>${pokazhiData(x.den)}</dd></div><div><dt>Задължения към тази дата</dt><dd>${x.suma ? format(x.suma) : 'Няма'}</dd></div></dl>
    <p class="s">Показва състоянието към датата на издаване. След нея може да има нови задължения.</p>`);
} catch (g) { nyama(g.message); }
