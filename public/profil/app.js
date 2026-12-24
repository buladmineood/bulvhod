import { h, parche, $, znak, opts } from '../kasa/src/html.js';
import { pokazhiData, pokazhiChas, dnesVSofia } from '../kasa/src/dati.js';
import { zapaziFayl } from '../kasa/src/svali.js';
import { cheti, prati, koySam, izhod, neTragna, sledVlizane } from '../obshto/api.js';
import { kazhi, koyE, pitay, svarzhi } from '../obshto/ekran.js';

const EKRANI = { vhodove: 'Моите входове', ustroystva: 'Вход и устройства', danni: 'Моите данни' };
const DOKUMENTI = { usloviya: ['Условия за ползване', '/usloviya/'], poveritelnost: ['Лични данни', '/poveritelnost/'], dogovor: ['Договор за данните на входа', '/dogovor/'] };
const NACHIN = { parola: 'с парола', vrazka: 'с връзка по имейл', google: 'с Google', microsoft: 'с Microsoft' };
let az = null, pr, vlizane = {}, ekran = 'vhodove', namereni = null, tarseno = '';
async function zaredi() {
  pr = await koySam('profil');
  // Който още не е приел новите условия, вижда само своите данни.
  az = pr.usloviya === false ? null : await cheti('az');
  koyE(az ?? pr, az?.operator && h`<a href="/operator/">Операторски панел</a>`);
  izhod($('#izlez'));
}
const den = (ms) => pokazhiData(dnesVSofia(new Date(ms)));
const koga = (ms) => (den(ms) === den(Date.now()) ? pokazhiChas(ms).replace(/^.*, /, 'днес, ') : pokazhiChas(ms));
const red = (t, o, b) => h`<div class="red"><p><b>${t}</b><br><span class="s">${o}</span></p>${b}</div>`;
const link = (a, id, t, oshte = '') => h`<button type="button" class="link" data-a="${a}" data-id="${id}" ${oshte && h`aria-label="${oshte}"`}>${t}</button>`;
const ST = { chaka: (z) => znak('chaka', `Чака от ${pokazhiData(z.data)}`), otkazana: (z) => znak('zle', `Не е приета: ${z.prichina}`) };


const R = {
  vhodove: () => h`<div class="marka-karta zaglavna"><h1>${az.vhodove.length ? (az.vhodove.length === 1 ? 'Вашият вход' : 'Вашите входове') : 'Още нямате вход в БулВход'}</h1>
  ${!az.vhodove.length && h`<p>Ако управлявате етажна собственост, регистрирайте я. Ако сте собственик или ползвател, намерете входа си и поискайте достъп.</p>`}</div>
  <div class="apartamenti">${az.vhodove.map((x) => h`<section class="karta"><div><h2>${x.vhod}</h2><p class="s">${x.roli.join(', ')}</p></div><div class="butoni"><a class="kopche" href="/portal/?v=${x.id}">Отворете</a>${x.kasa && h`<a class="kopche vtori" href="/kasa/?v=${x.id}">Каса</a>`}</div></section>`)}</div>
  <div class="dve">
    <section class="karta"><h2>Намерете входа си</h2><form data-f="tarsi"><label for="q">Улица, номер, вход<input id="q" name="q" value="${tarseno}" minlength="3" required></label><p class="greshka" role="alert"></p><div><button class="vtori">Търсете</button></div></form>
    ${namereni && (namereni.length ? namereni.map((x) => h`<div class="chovek"><p><b>${x.ime}</b><br><span class="s">${x.adres}. Управлява: ${x.upravitel}</span></p><div class="butoni"><button type="button" data-a="poiskay" data-id="${x.id}">Поискайте достъп</button></div></div>`) : h`<p style="margin-top:14px">Няма такъв вход. Може още да не е регистриран. Кажете на домоуправителя си за БулВход.</p>`)}
    ${az.zayavki.length > 0 && h`<h3>Вашите заявки</h3>${az.zayavki.map((z) => h`<div class="chovek"><p><b>${z.obekt}</b>, ${z.es}</p><p>${ST[z.st](z)}</p></div>`)}`}</section>
    <div><section class="karta"><h2>Регистрирайте етажна собственост</h2><p>За избрания управител или председател на управителния съвет. Входът работи веднага, с пробен период.</p>${az.registratsiya ? h`<a class="kopche" href="/registratsiya/">Към регистрацията</a>` : h`<p><b>Регистрацията ще отвори скоро.</b></p>`}</section>
    </div></div>`,
  ustroystva: () => { const n = pr.sesii.length; return h`<div class="gl"><h1>${n === 1 ? 'Профилът Ви е отворен само тук' : `Профилът Ви е отворен на ${n} устройства`}</h1>${n > 1 && h`<button type="button" class="vtori" data-a="izlezte">Излезте от всички други</button>`}</div>
  <section class="karta"><table class="karti"><thead><tr><th>Устройство</th><th>Как е влязло</th><th>Последно ползване</th><th>Остава до</th><th></th></tr></thead><tbody>${pr.sesii.map((x) => { const tuk = x.id === pr.tekushta, u = x.ustroystvo || 'Непознато устройство'; return h`<tr><td><b>${u}</b></td><td data-l="Как е влязло">${NACHIN[x.nachin] ?? x.nachin}</td><td data-l="Последно">${tuk ? 'Сега' : koga(x.posledno)}</td><td data-l="Остава до">${pokazhiChas(x.do)}</td><td class="n">${tuk ? znak('ok', 'Това устройство') : link('izlezte', x.id, 'Излезте', `Излезте от ${u}`)}</td></tr>`; })}</tbody></table><p class="s" style="margin:14px 0 0">Не познавате устройство? Излезте от него и сменете паролата си.</p></section>
  <div class="dve"><section class="karta redove-v"><h2>Влизане</h2>
    ${red('Парола', pr.imaParola ? (pr.parolaOt ? `Сменена на ${den(pr.parolaOt)}` : 'Има парола') : 'Няма. С нея влизате, без да чакате писмо.', link('parola', '', pr.imaParola ? 'Сменете' : 'Сложете'))}
    ${[['google', 'Google'], ['microsoft', 'Microsoft']].filter(([k]) => vlizane[k] || pr.svarzani.includes(k)).map(([k, t]) => (pr.svarzani.includes(k) ? red(t, 'Свързан', link('razvarzhi', k, 'Премахнете', `Премахнете ${t}`)) : red(t, 'Не е свързан', h`<a href="/api/oauth/${k}/nachalo?svarzhi=1" aria-label="Свържете ${t}">Свържете</a>`)))}
    ${red('Писмо при ново устройство', pr.pismoNovo ? 'Включено' : 'Изключено', link('pismo', pr.pismoNovo ? '' : '1', pr.pismoNovo ? 'Изключете' : 'Включете'))}</section>
  <section class="karta redove-v"><h2>Колко време оставате в профила</h2>${red('Обикновено', '12 часа след влизане')}${red('Със „Запомнете това устройство“', '30 дни, ако го отметнете при влизане')}</section></div>`; },
  danni: () => h`<h1>Моите данни</h1><div class="dve"><section class="karta redove-v"><h2>Профил</h2>
    ${red('Име', pr.ime || 'Не е въведено', link('ime', '', 'Променете'))}${red('Имейл', pr.imeyl)}${pr.aktiviran && red('Активиран', den(pr.aktiviran))}
    ${red('Копие на данните', 'Файл с всичко за профила Ви', link('kopie', '', 'Свалете'))}
    ${red('Изтриване на профила', pr.postoyanen ? 'Администраторът на платформата не може да изтрие своя профил.' : 'Данните на входа остават при домоуправителя', !pr.postoyanen && link('iztriy', '', 'Изтрийте'))}</section>
  <section class="karta redove-v"><h2>Приети условия</h2>${pr.prieti.length ? pr.prieti.map((x) => { const [t, kade] = DOKUMENTI[x.vid] ?? [x.vid, '/usloviya/']; return red(t, `Версия ${x.versiya}, на ${den(x.koga)}${x.es ? `, за ${az?.vhodove.find((v) => v.id === x.es)?.vhod ?? 'вход'}` : ''}`, h`<a href="${kade}">Вижте</a>`); }) : h`<p>Още не сте приели условията. <a href="/vhod/?usloviya=1">Прочетете ги</a></p>`}
    <p class="s" style="margin-top:14px">Какво пазим и какви са правата Ви, пише в <a href="/poveritelnost/">Лични данни</a>. За данните на входа пишете на домоуправителя.</p></section></div>`,
};
function risuvay() {
  $('#nav').innerHTML = parche(Object.entries(EKRANI).filter(([k]) => az || k === 'danni').map(([k, t]) => h`<a href="#${k}" ${k === ekran ? h`aria-current="page"` : ''}>${t}</a>`));
  document.title = `${EKRANI[ekran]} | БулВход`;
  $('#main').innerHTML = parche(R[ekran]());
}
const zameni = (r) => { pr = { ...pr, ...r }; };
svarzhi({
  risuvay,
  deystviya: {
    poiskay: (id) => {
      const x = namereni.find((y) => y.id === id);
      pitay(`Достъп до ${x.ime}`, h`<p>Домоуправителят ще види имената, имейла и обекта Ви и ще реши.</p><div class="poleta"><label for="d-i">Три имена<input id="d-i" name="ime" value="${az.ime}" autocomplete="name" maxlength="120" required></label><label for="d-o">Обект<input id="d-o" name="obekt" placeholder="Ап. 7" maxlength="60" required></label><label for="d-r">Вие сте<select id="d-r" name="rolya">${opts([['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']])}</select></label></div><label for="d-b">Бележка <small>(по желание)</small><textarea id="d-b" name="belezhka" rows="2" maxlength="500"></textarea><small>Не пишете ЕГН и не пращайте документи оттук.</small></label>`, 'Изпратете заявката', async (f) => { await prati('zayavka', { ...f, es: id }); await zaredi(); return 'Заявката е изпратена. Ще получите писмо с отговора.'; });
    },
    parola: () => pitay(az.imaParola ? 'Сменете паролата' : 'Сложете парола', h`<input type="email" autocomplete="username" value="${az.imeyl}" hidden>${!az.bezStara && h`<label for="d-s">Сегашна парола<input id="d-s" name="stara" type="password" autocomplete="current-password" required><small>Ако сте я забравили, излезте и изберете „Забравена парола“.</small></label>`}<label for="d-p">Нова парола<input id="d-p" name="parola" type="password" autocomplete="new-password" minlength="10" maxlength="200" required><small>Поне 10 знака. Най-лесно се помни кратко изречение.</small></label>`, 'Запазете', async (f) => { await prati('novaparola', f); await zaredi(); return 'Паролата е записана. Другите устройства са извадени от профила.'; }),
    izlezte: async (id) => { zameni(await prati('izlezot', id ? { id } : {})); risuvay(); kazhi(id ? 'Устройството е извадено от профила.' : 'Профилът остава отворен само тук.'); },
    razvarzhi: (k) => pitay(k === 'google' ? 'Премахнете Google' : 'Премахнете Microsoft', h`<p>Няма да влизате с този профил. Остават паролата и връзката по имейл.</p>`, 'Премахнете', async () => { zameni(await prati('razvarzhi', { dostavchik: k })); return 'Премахнато.'; }),
    pismo: async (da) => { zameni(await prati('promeniprofil', { pismoNovo: Boolean(da) })); risuvay(); kazhi(da ? 'Ще получавате писмо при влизане от ново устройство.' : 'Няма да получавате писмо при ново устройство.'); },
    ime: () => pitay('Вашето име', h`<label for="d-i">Три имена<input id="d-i" name="ime" value="${pr.ime}" autocomplete="name" maxlength="120" required></label><p class="s">Името в книгата на входа се променя от домоуправителя.</p>`, 'Запазете', async (f) => { zameni(await prati('promeniprofil', { ime: f.ime })); if (az) { az.ime = pr.ime; koyE(az, az.operator && h`<a href="/operator/">Операторски панел</a>`); izhod($('#izlez')); } return 'Името е записано.'; }),
    kopie: async () => { await zapaziFayl('moite-danni-bulvhod.json', JSON.stringify(await cheti('danni'), null, 2), 'application/json'); },
    iztriy: () => pitay('Изтрийте профила', h`<p>Излизате от всички устройства и губите достъп. Остава само записът кои условия сте приели. Задълженията, плащанията и декларациите са данни на етажната собственост и се пазят от нея.</p><label for="d-m">Напишете имейла си, за да потвърдите<input id="d-m" name="imeyl" type="email" autocomplete="off" required></label>`, 'Изтрийте профила', async (f) => { await prati('iztriyprofil', f); sessionStorage.clear(); location.assign('/'); }),
  },
  formi: { tarsi: async (f) => { tarseno = f.q; ({ es: namereni } = await cheti(`es?q=${encodeURIComponent(f.q)}`)); return namereni.length ? '' : 'Няма намерен вход.'; } },
});
function smeni() {
  const k = location.hash.slice(1);
  ekran = !az ? 'danni' : Object.hasOwn(EKRANI, k) ? k : 'vhodove';
  risuvay();
}
try {
  const zaet = new URLSearchParams(location.search).has('zaet');
  if (zaet) history.replaceState(null, '', location.pathname + location.hash);
  [, { vlizane = {} }] = await Promise.all([zaredi(), cheti('rezhim')]);
  const kam = sledVlizane(); // след Google и Microsoft човекът се връща тук
  if (kam && !kam.startsWith('/profil/')) location.replace(kam);
  else {
    if (kam?.includes('#')) history.replaceState(null, '', kam);
    smeni();
    kazhi(zaet ? 'Този профил в Google или Microsoft вече е свързан с друг имейл в БулВход.' : '');
    addEventListener('hashchange', () => { smeni(); scrollTo(0, 0); });
  }
} catch (g) { neTragna(g); }
