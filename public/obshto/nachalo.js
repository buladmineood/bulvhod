// Публичните страници: цената от панела на БУЛАДМИН и правните текстове в PDF. Без този файл страниците пак се четат.
import { format } from '../kasa/src/pari.js';
import { h, parche } from '../kasa/src/html.js';
import { NIVA } from '../abonament/src/niva.js';
import { tablitsaFunktsii } from '../abonament/izgled.js';

const zaglavie = document.getElementById('tsena');
if (zaglavie) {
  try {
    const r = await fetch('/api/tseni');
    if (!r.ok) throw new Error(`tseni ${r.status}`);
    const { tseni, edinitsa, dds, probniDni, godishni, minimum } = await r.json();
    for (const x of document.querySelectorAll('[data-dni]')) x.textContent = probniDni;
    const kray = (c) => format(c + Math.round((c * (dds ?? 0)) / 100)), za = edinitsa === 'obekt' ? 'на обект' : 'за целия вход';
    zaglavie.textContent = `${probniDni} дни пробно, без банкова карта`;
    const ima = Object.keys(NIVA).filter((v) => tseni[v].mesechen !== null), list = document.getElementById('tsenorazpis');
    if (ima.length && list) {
      list.innerHTML = parche(h`<div class="planove">${ima.map((v) => h`<div class="plan"><h3>${NIVA[v].ime}</h3><p>${NIVA[v].za}</p><p class="suma">${kray(tseni[v].mesechen)}</p><p>${za} на месец${minimum[v].mesechen ? `, минимум ${kray(minimum[v].mesechen)} за входа` : ''}${godishni && tseni[v].godishen !== null ? h`<br>или ${kray(tseni[v].godishen)} ${za} на година` : ''}</p></div>`)}</div><p>${dds === null ? 'Цените са без ДДС.' : dds ? 'Цените са с ДДС.' : 'Не се начислява ДДС.'} През пробния период са отключени всички функции.</p><details><summary>Какво влиза във всеки план</summary>${tablitsaFunktsii()}</details>`);
    }
  } catch (g) { console.error(g); }
}

const tesen = matchMedia('(max-width: 900px)'), sad = document.querySelector('.pravna details');
if (sad && tesen.matches) sad.open = false;

const b = document.querySelector('[data-pdf]');
b?.addEventListener('click', async () => {
  const gr = document.querySelector('.greshka');
  b.disabled = true;
  gr.textContent = '';
  try {
    const [{ pdfOt }, { zapaziFayl }] = await Promise.all([import('./pdf/dokument.js'), import('../kasa/src/svali.js')]);
    const list = document.querySelector('.pravna article').cloneNode(true), h1 = list.querySelector('h1'), z = h1.textContent;
    const gl = document.createElement('header'), h2 = document.createElement('h2');
    gl.innerHTML = '<p>БУЛАДМИН ЕООД, ЕИК 209083825<br>гр. Долни Дъбник 5870, ул. „Генерал Скобелев“ №&nbsp;29</p>';
    h2.textContent = z;
    h1.replaceWith(gl, h2);
    list.querySelector('.krat').remove(); // кратката версия е за екрана, приема се пълният текст
    await zapaziFayl(`${b.dataset.pdf}.pdf`, await pdfOt(list, `${z}, БулВход`), 'application/pdf');
  } catch (g) { console.error(g); gr.textContent = 'Файлът не се създаде. Опитайте отново.'; }
  b.disabled = false;
});
