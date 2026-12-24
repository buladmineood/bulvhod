import { h, parche, $, znak, opts } from '../kasa/src/html.js';
import { pokazhiData } from '../kasa/src/dati.js';
import { cheti, prati, koySam, izhod, neTragna, sledVlizane } from '../obshto/api.js';
import { kazhi, koyE, pitay, svarzhi } from '../obshto/ekran.js';

let az, namereni = null, tarseno = '';
async function zaredi() {
  az = await koySam();
  koyE(az, az.operator && h`<a href="/operator/">Операторски панел</a>`);
  izhod($('#izlez'));
}
const ST = { chaka: (z) => znak('chaka', `Чака от ${pokazhiData(z.data)}`), otkazana: (z) => znak('zle', `Не е приета: ${z.prichina}`) };

function risuvay() {
  $('#main').innerHTML = parche(h`<div class="marka-karta zaglavna"><h1>${az.vhodove.length ? (az.vhodove.length === 1 ? 'Вашият вход' : 'Вашите входове') : 'Още нямате вход в БулВход'}</h1>
  ${!az.vhodove.length && h`<p>Ако управлявате етажна собственост, регистрирайте я. Ако сте собственик или ползвател, намерете входа си и поискайте достъп.</p>`}</div>
  <div class="apartamenti">${az.vhodove.map((x) => h`<section class="karta"><div><h2>${x.vhod}</h2><p class="s">${x.roli.join(', ')}</p></div><div class="butoni"><a class="kopche" href="/portal/?v=${x.id}">Отворете</a>${x.kasa && h`<a class="kopche vtori" href="/kasa/?v=${x.id}">Каса</a>`}</div></section>`)}</div>
  <div class="dve">
    <section class="karta"><h2>Намерете входа си</h2><form data-f="tarsi"><label for="q">Улица, номер, вход<input id="q" name="q" value="${tarseno}" minlength="3" required></label><p class="greshka" role="alert"></p><div><button class="vtori">Търсете</button></div></form>
    ${namereni && (namereni.length ? namereni.map((x) => h`<div class="chovek"><p><b>${x.ime}</b><br><span class="s">${x.adres}. Управлява: ${x.upravitel}</span></p><div class="butoni"><button type="button" data-a="poiskay" data-id="${x.id}">Поискайте достъп</button></div></div>`) : h`<p style="margin-top:14px">Няма такъв вход. Може още да не е регистриран. Кажете на домоуправителя си за БулВход.</p>`)}
    ${az.zayavki.length > 0 && h`<h3>Вашите заявки</h3>${az.zayavki.map((z) => h`<div class="chovek"><p><b>${z.obekt}</b>, ${z.es}</p><p>${ST[z.st](z)}</p></div>`)}`}</section>
    <div><section class="karta"><h2>Регистрирайте етажна собственост</h2><p>За избрания управител или председател на управителния съвет. Входът работи веднага, с пробен период.</p>${az.registratsiya ? h`<a class="kopche" href="/registratsiya/">Към регистрацията</a>` : h`<p><b>Регистрацията ще отвори скоро.</b></p>`}</section>
    <section class="karta"><h2>Парола</h2><p>${az.imaParola ? 'Имате парола. Ако я забравите, ще Ви пратим връзка по имейл.' : 'Не е задължителна. С нея влизате, без да чакате писмо.'}</p><button type="button" class="vtori" data-a="parola">${az.imaParola ? 'Сменете паролата' : 'Сложете парола'}</button></section></div>
  </div>`);
}
svarzhi({
  risuvay,
  deystviya: {
    poiskay: (id) => {
      const x = namereni.find((y) => y.id === id);
      pitay(`Достъп до ${x.ime}`, h`<p>Домоуправителят ще види имената, имейла и обекта Ви и ще реши.</p><div class="poleta"><label for="d-i">Три имена<input id="d-i" name="ime" value="${az.ime}" autocomplete="name" maxlength="120" required></label><label for="d-o">Обект<input id="d-o" name="obekt" placeholder="Ап. 7" maxlength="60" required></label><label for="d-r">Вие сте<select id="d-r" name="rolya">${opts([['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']])}</select></label></div><label for="d-b">Бележка <small>(по желание)</small><textarea id="d-b" name="belezhka" rows="2" maxlength="500"></textarea><small>Не пишете ЕГН и не пращайте документи оттук.</small></label>`, 'Изпратете заявката', async (f) => { await prati('zayavka', { ...f, es: id }); await zaredi(); return 'Заявката е изпратена. Ще получите писмо с отговора.'; });
    },
    parola: () => pitay(az.imaParola ? 'Сменете паролата' : 'Сложете парола', h`<input type="email" autocomplete="username" value="${az.imeyl}" hidden>${!az.bezStara && h`<label for="d-s">Сегашна парола<input id="d-s" name="stara" type="password" autocomplete="current-password" required><small>Ако сте я забравили, излезте и изберете „Забравена парола“.</small></label>`}<label for="d-p">Нова парола<input id="d-p" name="parola" type="password" autocomplete="new-password" minlength="10" maxlength="200" required><small>Поне 10 знака. Най-лесно се помни кратко изречение.</small></label>`, 'Запазете', async (f) => { await prati('novaparola', f); await zaredi(); return 'Паролата е записана. Другите устройства са извадени от профила.'; }),
  },
  formi: { tarsi: async (f) => { tarseno = f.q; ({ es: namereni } = await cheti(`es?q=${encodeURIComponent(f.q)}`)); return namereni.length ? '' : 'Няма намерен вход.'; } },
});
try {
  await zaredi();
  const kam = sledVlizane(); // след Google и Microsoft човекът се връща тук
  if (kam && kam !== '/profil/') location.replace(kam); else { risuvay(); kazhi(''); }
} catch (g) { neTragna(g); }
