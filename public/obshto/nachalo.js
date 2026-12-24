// Публичните страници: цената от панела на БУЛАДМИН и правните текстове в PDF. Без този файл страниците пак се четат.
import { format } from '../kasa/src/pari.js';

const zaglavie = document.getElementById('tsena');
if (zaglavie) {
  try {
    const r = await fetch('/api/tseni');
    if (!r.ok) throw new Error(`tseni ${r.status}`);
    const { tseni, edinitsa, dds, probniDni } = await r.json();
    for (const x of document.querySelectorAll('[data-dni]')) x.textContent = probniDni;
    const kray = (c) => format(c + Math.round((c * dds) / 100)), za = edinitsa === 'obekt' ? 'на обект' : 'за целия вход';
    // Докато няма цена и данни за ДДС, се казва само това, което е сигурно.
    if (tseni.mesechen !== null && dds !== null) zaglavie.textContent = `${probniDni} дни пробно, после ${kray(tseni.mesechen)} ${za} на месец`;
    else zaglavie.textContent = `${probniDni} дни пробно, без банкова карта`;
    if (dds !== null) {
      const dobavka = [tseni.mesechen !== null && tseni.godishen !== null && `С годишен план ${kray(tseni.godishen)} ${za} на година.`, dds > 0 && tseni.mesechen !== null && 'Цените са с ДДС.'].filter(Boolean).join(' ');
      if (dobavka) zaglavie.nextElementSibling.append(` ${dobavka}`);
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
