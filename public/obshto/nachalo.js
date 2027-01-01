// Публичните страници: цената от панела на БУЛАДМИН и правните текстове в PDF. Без този файл страниците пак се четат.
import { format } from '../kasa/src/pari.js';
import { h, parche } from '../kasa/src/html.js';
import { NIVA } from '../abonament/src/niva.js';
import { smetka } from '../abonament/src/abonament.js';
import { tablitsaFunktsii } from '../abonament/izgled.js';
import { pokazhiMrezhi } from './mrezhi.js';

/** Влезлият вижда профила си вместо „Влезте“. Проверява се и при връщане с бутона „назад“. */
const vlez = document.querySelectorAll('a[href="/vhod/"]');
async function koyE() {
  try {
    const { vlyazal } = await (await fetch('/api/rezhim', { cache: 'no-store' })).json();
    for (const a of vlez) { a.textContent = vlyazal ? 'Моят профил' : 'Влезте'; a.href = vlyazal ? '/profil/' : '/vhod/'; }
  } catch (g) { console.error(g); }
}
koyE();
addEventListener('pageshow', (e) => { if (e.persisted) koyE(); });

pokazhiMrezhi();

/** Най-важното от всеки план. Пълният списък е таблицата от niva.js. */
const NAKRATKO = {
  osnoven: ['Каса, такси, два фонда и отчети', 'Книга, декларации и община', 'Събрания, протоколи и сигнали'],
  razshiren: ['Всичко от „Основен“', 'Банкови преводи и напомняния', 'Оферти, бюджет и помещения по час'],
  profesionalen: ['Всичко от „Разширен“', 'Общо табло за много входове', 'Наеми и контрагенти без ограничение'],
};
const planove = document.getElementById('planove'), broy = document.getElementById('broy-obekti'), OPRESNI = 60_000;
const tiho = matchMedia('(prefers-reduced-motion: reduce)');
let pokazano = '', tseni = null;
/** Колко плаща вход с избрания брой обекти. Смята го същата функция, която прави фактурите. */
function smetni() {
  const n = { ...tseni, dds: tseni.dds ?? 0 }, sDds = (c) => format(c + Math.round((c * n.dds) / 100)), poObekt = n.edinitsa === 'obekt';
  broy.parentElement.querySelector('output').textContent = broy.value;
  for (const el of planove.children) {
    const v = el.dataset.nivo, x = smetka(n, v, 'mesechen', Number(broy.value)), g = n.godishni && smetka(n, v, 'godishen', Number(broy.value)), suma = el.querySelector('.suma'), nova = format(x.obshto);
    if (suma.textContent && suma.textContent !== nova && !tiho.matches && document.activeElement !== broy) suma.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    suma.textContent = nova;
    el.querySelector('.kak').textContent = `на месец за входа${poObekt ? `, по ${sDds(x.tsena)} на обект${n.minimum[v].mesechen ? `, минимум ${sDds(n.minimum[v].mesechen)}` : ''}` : ''}${g ? `. Или ${format(g.obshto)} на година` : ''}`;
  }
}
function pokazhiTseni(x) {
  tseni = x;
  for (const el of document.querySelectorAll('[data-dni]')) el.textContent = x.probniDni;
  if (!planove) return;
  const ima = Object.keys(NIVA).filter((v) => x.tseni[v].mesechen !== null), poObekt = x.edinitsa === 'obekt', f = document.getElementById('funktsii');
  document.getElementById('tsena').textContent = ima.length && poObekt ? 'Абонамент според броя обекти' : 'Абонамент за етажната собственост';
  document.getElementById('broya').hidden = !ima.length || !poObekt;
  document.getElementById('dds').textContent = !ima.length ? '' : x.dds === null ? 'Цените са без ДДС.' : x.dds ? 'Цените са с ДДС.' : 'Не се начислява ДДС.';
  f.hidden = !ima.length;
  f.lastElementChild.innerHTML = parche(tablitsaFunktsii());
  if (ima.join() !== [...planove.children].map((el) => el.dataset.nivo).join()) planove.innerHTML = parche(h`${ima.map((v) => h`<article data-nivo="${v}"><h3>${NIVA[v].ime}</h3><p>${NIVA[v].za}</p><p class="suma"></p><p class="kak"></p><ul>${NAKRATKO[v].map((r) => h`<li>${r}</li>`)}</ul></article>`)}`);
  smetni();
}
broy?.addEventListener('input', smetni);
/** Смяната от панела излиза и на вече отворена страница: на минута и при връщане в нея. */
async function opresni() {
  if (document.hidden) return;
  try {
    const r = await fetch('/api/tseni', { cache: 'no-store' });
    if (!r.ok) throw new Error(`tseni ${r.status}`);
    const x = await r.text();
    if (x !== pokazano) { pokazhiTseni(JSON.parse(x)); pokazano = x; }
  } catch (g) { console.error(g); }
}
if (document.querySelector('[data-dni]')) {
  await opresni();
  setInterval(opresni, OPRESNI);
  document.addEventListener('visibilitychange', opresni);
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
