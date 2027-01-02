// Стикерът с QR код: гост подава сигнал за мястото, без профил.
import { cheti, prati } from '../obshto/api.js';
import { h, parche, $ } from '../kasa/src/html.js';

const main = $('#main'), [, es, kod] = /^([a-z0-9-]{2,40})\.([a-z0-9]{10,12})$/.exec(new URLSearchParams(location.search).get('s') ?? '') ?? [];
const pokazhi = (x) => { main.innerHTML = parche(x); };
const nyama = (tekst) => pokazhi(h`<h1>Стикерът не отваря място</h1><p class="s">${tekst} За спешен проблем се обадете на домоуправителя, телефонът му е на таблото във входа.</p>`);

/** Който има профил в същия вход, подава от свое име. */
async function imaProfil() {
  try {
    const r = await fetch('/api/az');
    return r.ok && (await r.json()).vhodove?.some((x) => x.id === es);
  } catch { return false; }
}

function forma(x, moy) {
  document.title = `Сигнал: ${x.myasto} | БулВход`;
  pokazhi(h`<p class="s">${x.vhod}</p><h1>${x.myasto}: какво става?</h1>
    ${x.otvoreni > 0 && h`<p class="kutiya">За това място вече има ${x.otvoreni === 1 ? 'един отворен сигнал' : `${x.otvoreni} отворени сигнала`}. Ако проблемът е същият, домоуправителят знае за него.</p>`}
    ${moy && h`<p class="kutiya">Имате профил в този вход. <a href="/portal/?v=${es}#signali/nov">Подайте сигнала от него</a> и ще получавате писмо при всяка стъпка.</p>`}
    <form>${x.chesti.length > 0 && h`<fieldset class="chesti"><legend>Най-често</legend>${x.chesti.map((c) => h`<button type="button" aria-pressed="false">${c}</button>`)}</fieldset>`}
      <label>Опишете проблема<textarea name="opisanie" rows="4" maxlength="2000" required></textarea></label>
      <label>Име<input name="ime" autocomplete="name" maxlength="80" required></label>
      <label>Телефон<input name="telefon" type="tel" autocomplete="tel" maxlength="30" required><small>За въпроси по сигнала. Вижда го само управлението на входа.</small></label>
      <p class="greshka" role="alert"></p><button class="buton">Изпратете сигнала</button></form>
    <p class="s dolna"><a href="https://legal.buladmin.eu/bulvhod/lichni-danni/">Лични данни</a></p>`);
  const f = $('form', main), t = f.elements.opisanie;
  for (const b of main.querySelectorAll('.chesti button')) b.addEventListener('click', () => {
    const vklyuchen = b.getAttribute('aria-pressed') !== 'true', red = `${b.textContent}. `;
    b.setAttribute('aria-pressed', String(vklyuchen));
    t.value = vklyuchen ? red + t.value : t.value.replace(red, '');
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('.buton', f), gr = $('.greshka', f);
    gr.textContent = ''; b.disabled = true;
    try {
      const { nomer } = await prati(`stikar/${es}/${kod}`, Object.fromEntries(new FormData(f)));
      pokazhi(h`<h1 tabindex="-1">Сигналът е изпратен</h1><p>Номерът му е <b>${nomer}</b>. Домоуправителят ще Ви потърси, ако има въпроси.</p><p class="s">При опасност за хора се обадете на 112.</p>`);
      $('h1', main).focus();
    } catch (g) { gr.textContent = g.message; b.disabled = false; }
  });
}

if (!es) nyama('Адресът е непълен. Сканирайте кода отново.');
else try {
  const [x, moy] = await Promise.all([cheti(`stikar/${es}/${kod}`), imaProfil()]);
  forma(x, moy);
} catch (g) { nyama(g.message); }
