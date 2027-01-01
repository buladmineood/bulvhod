// Движението при превъртане на началната страница и /demo/. Без този файл текстът, цените и връзките пак работят.
const $ = (id) => document.getElementById(id);
const ogranichi = (x) => Math.min(1, Math.max(0, x)), plavno = (t) => { const x = ogranichi(t); return x * x * (3 - 2 * x); };
const tiho = matchMedia('(prefers-reduced-motion: reduce)'), tesen = matchMedia('(max-width: 900px)');
/** 0: без движение, 1: леко (телефон), 2: пълно (компютър). */
const sila = () => (tiho.matches ? 0 : tesen.matches ? 1 : 2);
const stseni = [...document.querySelectorAll('.stsena')], razkaz = document.querySelector('.razkaz');
const chisla = [...document.querySelectorAll('[data-chislo]')], redove = [...document.querySelectorAll('.plochki, .planove, .lenti')];
const testete = document.querySelector('.ekrani > div'), hartiya = $('hartiya'), telefoni = $('telefoni');
const cifri = new Intl.NumberFormat('bg-BG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
let risuvay = null, bez3d = false, tekushto = null, napred = 0, mx = 0, my = 0, tx = 0, ty = 0, chaka = 0;

const kadar = () => { chaka ||= requestAnimationFrame(stapka); };

/** Коя сцена е по средата на екрана и докъде е стигнала. */
function kade() {
  const sreda = innerHeight / 2, kray = 0.24;
  let i = 0, t = 0;
  stseni.forEach((s, n) => { const r = s.getBoundingClientRect(); if (r.top <= sreda) { i = n; t = ogranichi((sreda - r.top) / r.height); } });
  const mezhdu = t < kray && i ? i - 0.5 * (1 - t / kray) : t > 1 - kray && i < stseni.length - 1 ? i + (0.5 * (t - 1 + kray)) / kray : i;
  return sila() && !bez3d ? { P: mezhdu, i, t: plavno((t - 0.12) / 0.6) } : { P: i, i, t: 1 };
}
/** 0, когато елементът влиза отдолу, и 1, когато е изминал `put` от екрана. Мери се мястото му без завъртането. */
const vliza = (el, put = 0.45) => (sila() ? plavno((innerHeight - el.getBoundingClientRect().top) / (innerHeight * put)) : 1);

function stranitsa({ i, t }) {
  for (const el of chisla) { const n = Number(el.dataset.stsena); el.textContent = `${cifri.format(el.dataset.chislo * (i === n ? t : 1))}\u00a0${el.dataset.e}`; }
  testete?.style.setProperty('--p', vliza(testete.parentElement, 0.6).toFixed(3));
  telefoni?.style.setProperty('--p', vliza(telefoni, 0.8).toFixed(3));
  hartiya?.style.setProperty('--a', `${(-84 * (1 - vliza(hartiya, 0.62))).toFixed(1)}deg`);
  for (const r of redove) {
    if (!r.children.length) continue;
    const gore = r.getBoundingClientRect().top, koloni = getComputedStyle(r).gridTemplateColumns.split(' ').length;
    [...r.children].forEach((el, n) => el.style.setProperty('--k', sila() ? plavno((innerHeight - gore - el.offsetTop + r.offsetTop) / (innerHeight * 0.3) - (n % koloni) * 0.12).toFixed(3) : 1));
  }
}
function stapka() {
  chaka = 0;
  const m = kade(), s = sila(), barzo = s === 2 ? 0.11 : s ? 0.3 : 1;
  tekushto ??= m.P;
  const d = m.P - tekushto, dt = m.t - napred;
  tekushto = Math.abs(d) < 0.0005 ? m.P : tekushto + d * barzo;
  napred = Math.abs(dt) < 0.001 || Math.abs(dt) > 0.9 ? m.t : napred + dt * Math.min(1, barzo * 1.4);
  mx += (tx - mx) * 0.07;
  my += (ty - my) * 0.07;
  stranitsa({ i: m.i, t: napred });
  if (!razkaz || razkaz.getBoundingClientRect().bottom <= 0) return;
  risuvay?.(tekushto, napred, m.i, mx, my, s === 2);
  if (tekushto !== m.P || napred !== m.t || (risuvay && s === 2 && Math.abs(tx - mx) + Math.abs(ty - my) > 0.002)) kadar();
}

/** Накланяне към мишката. */
for (const r of redove.filter((x) => !x.matches('.lenti'))) {
  const izpravi = (el) => { el?.style.removeProperty('--rx'); el?.style.removeProperty('--ry'); };
  r.addEventListener('pointermove', (e) => {
    const el = e.target.closest('.plochki > li, .planove > article');
    if (!el || e.pointerType !== 'mouse' || sila() < 2) return;
    const k = el.getBoundingClientRect();
    el.style.setProperty('--ry', `${((e.clientX - k.left) / k.width - 0.5) * 14}deg`);
    el.style.setProperty('--rx', `${(0.5 - (e.clientY - k.top) / k.height) * 14}deg`);
  });
  r.addEventListener('pointerout', (e) => { const el = e.target.closest('.plochki > li, .planove > article'); if (!el?.contains(e.relatedTarget)) izpravi(el); });
}

/** Ролите в демото: избраният екран минава най-отпред. */
const izbor = $('izbor');
izbor?.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const vsichki = [...izbor.querySelectorAll('button')], n = vsichki.indexOf(b), a = izbor.querySelector('a');
  for (const x of vsichki) x.setAttribute('aria-pressed', x === b);
  [...testete.children].forEach((el, i) => { const o = (i - n + vsichki.length) % vsichki.length; el.style.setProperty('--o', o); el.style.zIndex = vsichki.length - o; });
  a.href = `/portal/?demo=${b.dataset.rolya}`;
  a.textContent = `Отворете като ${b.firstElementChild.textContent.toLowerCase()}`;
});

addEventListener('scroll', kadar, { passive: true });
addEventListener('resize', kadar);
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || sila() < 2) return; tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; if (risuvay && scrollY < razkaz.offsetHeight) kadar(); }, { passive: true });
for (const m of [tiho, tesen]) m.addEventListener('change', kadar);
if ($('planove')) new MutationObserver(kadar).observe($('planove'), { childList: true }); // цените идват след първия кадър
kadar();

if (razkaz) {
  const bez = () => { bez3d = true; document.documentElement.classList.add('bez3d'); kadar(); };
  const p = document.createElement('canvas').getContext('webgl2');
  p?.getExtension('WEBGL_lose_context')?.loseContext();
  if (!p || navigator.connection?.saveData) bez();
  else import('./scena.js').then(({ scena }) => { risuvay = scena($('stsena'), kadar); kadar(); }).catch((g) => { console.error(g); bez(); });
}
