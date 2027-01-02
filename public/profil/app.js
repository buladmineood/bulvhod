import { h, parche, $, znak, opts } from '../kasa/src/html.js';
import { pokazhiData, pokazhiChas, dnesVSofia } from '../kasa/src/dati.js';
import { zapaziFayl, svaliList } from '../kasa/src/svali.js';
import { cheti, prati, koySam, izhod, neTragna, sledVlizane } from '../obshto/api.js';
import { kazhi, koyE, pitay, svarzhi } from '../obshto/ekran.js';
import { relsa, sLenta, zn } from '../obshto/relsa.js';
import { qr } from '../obshto/qr.js';
import { VIDOVE, VINAGI_PO_POSHTA } from '../portal/src/moduli/izvestiya.js';
import { K } from '../portal/ekrani/k.js';
import * as pomosht from '../portal/ekrani/pomosht.js';
import { format } from '../kasa/src/pari.js';
import * as tel from './telefon.js';
import { adresNa } from '../obshto/versii.js';

const EKRANI = { vhodove: ['Моите входове', 'building'], izvestiya: ['Известия', 'bell'], ustroystva: ['Вход и устройства', 'shield-check'], kod: ['Код от телефона', 'smartphone'], danni: ['Моите данни', 'user'], pomosht: ['Помощ от екипа', 'life-buoy'] };
const DOKUMENTI = { usloviya: 'Условия за ползване', poveritelnost: 'Лични данни', dogovor: 'Договор за данните на входа' };
const NACHIN = { parola: 'с парола', vrazka: 'с връзка по имейл', google: 'с Google', microsoft: 'с Microsoft', prilozhenie: 'през браузъра' };
let az = null, pr, vlizane = {}, ekran = 'vhodove', namereni = null, tarseno = '', izv = null, noviKod = null, kodove = null, tozi = null, tablo = null;
async function zaredi() {
  pr = await koySam('profil');
  // Който още не е приел новите условия, вижда само своите данни.
  az = pr.usloviya === false ? null : await cheti('az');
  tablo = az?.vhodove.length > 1 ? await cheti('obshto').then((x) => (x.vhodove.length > 1 ? x.vhodove : null), () => null) : null;
  liceto();
}
function liceto() { koyE(az ?? pr); izhod($('#izlez')); }
const den = (ms) => pokazhiData(dnesVSofia(new Date(ms)));
const koga = (ms) => (den(ms) === den(Date.now()) ? pokazhiChas(ms).replace(/^.*, /, 'днес, ') : pokazhiChas(ms));
const red = (t, o, b) => h`<div class="red"><p><b>${t}</b><br><span class="s">${o}</span></p>${b}</div>`;
const link = (a, id, t, oshte = '') => h`<button type="button" class="link" data-a="${a}" data-id="${id}" ${oshte && h`aria-label="${oshte}"`}>${t}</button>`;
const ST = { chaka: (z) => znak('chaka', `Чака от ${pokazhiData(z.data)}`), otkazana: (z) => znak('zle', `Не е приета: ${z.prichina}`) };


/** Общото табло: за управител с няколко входа, план „Професионален“. */
function obshto() {
  const kam = (x, e, t) => h`<a href="/portal/?v=${x.id}#${e}">${t}</a>`, nula = h`<span class="s">няма</span>`;
  return h`<section class="karta" style="margin-bottom:20px"><h2>Какво чака във всеки вход</h2><table class="karti"><thead><tr><th>Вход</th><th>Просрочени такси</th><th>Сигнали</th><th>Декларации</th><th>Следва</th></tr></thead><tbody>${tablo.map((x) => h`<tr><td><b>${x.vhod}</b><br><span class="s">${x.obekti} обекта</span></td><td data-l="Просрочени такси">${x.suma ? h`<span><a href="/kasa/?v=${x.id}">${format(x.suma)}</a><br><span class="s">${x.dalzhat === 1 ? '1 обект' : `${x.dalzhat} обекта`}</span></span>` : nula}</td><td data-l="Сигнали">${x.signali ? kam(x, 'signali', x.signali === 1 ? '1 отворен' : `${x.signali} отворени`) : nula}</td><td data-l="Декларации">${x.chakat || x.lipsvat ? kam(x, 'kniga', [x.chakat && `${x.chakat} за вписване`, x.lipsvat && (x.lipsvat === 1 ? '1 липсва' : `${x.lipsvat} липсват`)].filter(Boolean).join(', ')) : nula}</td><td data-l="Следва">${x.sledvashto ? kam(x, 'kalendar', `${x.sledvashto.kakvo}, ${pokazhiData(x.sledvashto.data)}`) : nula}</td></tr>`)}</tbody></table></section>`;
}
const R = {
  vhodove: () => h`<h1>${az.vhodove.length ? (az.vhodove.length === 1 ? 'Вашият вход' : 'Вашите входове') : 'Още нямате вход в БулВход'}</h1>
  ${!az.vhodove.length && h`<p class="s">Ако управлявате етажна собственост, регистрирайте я. Ако сте собственик или ползвател, намерете входа си и поискайте достъп.</p>`}
  ${tablo && obshto()}
  <div class="apartamenti">${az.vhodove.map((x) => h`<section class="karta"><div><h2>${x.vhod}</h2><p class="s">${x.roli.join(', ')}</p></div><div class="butoni"><a class="kopche" href="/portal/?v=${x.id}">Отворете</a>${x.kasa && h`<a class="kopche vtori" href="/kasa/?v=${x.id}">Каса</a>`}</div></section>`)}</div>
  <div class="dve" style="margin-top:20px">
    <section class="karta"><h2>Намерете входа си</h2><form data-f="tarsi"><label for="q">Улица, номер, вход<input id="q" name="q" value="${tarseno}" minlength="3" required></label><p class="greshka" role="alert"></p><div><button class="vtori">Търсете</button></div></form>
    ${namereni && (namereni.length ? namereni.map((x) => h`<div class="chovek"><p><b>${x.ime}</b><br><span class="s">${x.adres}. Управлява: ${x.upravitel}</span></p><div class="butoni"><button type="button" data-a="poiskay" data-id="${x.id}">Поискайте достъп</button></div></div>`) : h`<p style="margin-top:14px">Няма такъв вход. Може още да не е регистриран. Кажете на домоуправителя си за БулВход.</p>`)}
    ${az.zayavki.length > 0 && h`<h3>Вашите заявки</h3>${az.zayavki.map((z) => h`<div class="chovek"><p><b>${z.obekt}</b>, ${z.es}</p><p>${ST[z.st](z)}</p></div>`)}`}</section>
    <div><section class="karta"><h2>Регистрирайте етажна собственост</h2><p>За избрания управител или председател на управителния съвет. Входът работи веднага, с пробен период.</p>${az.registratsiya ? h`<a class="kopche" href="/registratsiya/">Към регистрацията</a>` : h`<p><b>Регистрацията ще отвори скоро.</b></p>`}</section>
    </div></div>`,
  ustroystva: () => { const n = pr.sesii.length; return h`<h1>${n === 1 ? 'Профилът Ви е отворен само тук' : `Профилът Ви е отворен на ${n} устройства`}</h1>${n > 1 && h`<div class="butoni lb"><button type="button" data-a="izlezte">Излезте от всички други</button></div>`}
  <section class="karta"><table class="karti"><thead><tr><th>Устройство</th><th>Как е влязло</th><th>Последно ползване</th><th>Остава до</th><th></th></tr></thead><tbody>${pr.sesii.map((x) => { const tuk = x.id === pr.tekushta, u = x.ustroystvo || 'Непознато устройство'; return h`<tr><td><b>${u}</b></td><td data-l="Как е влязло">${NACHIN[x.nachin] ?? x.nachin}</td><td data-l="Последно">${tuk ? 'Сега' : koga(x.posledno)}</td><td data-l="Остава до">${pokazhiChas(x.do)}</td><td class="n">${tuk ? znak('ok', 'Това устройство') : link('izlezte', x.id, 'Излезте', `Излезте от ${u}`)}</td></tr>`; })}</tbody></table><p class="s" style="margin:14px 0 0">Не познавате устройство? Излезте от него и сменете паролата си.</p></section>
  <div class="dve"><section class="karta redove-v"><h2>Влизане</h2>
    ${red('Парола', pr.imaParola ? (pr.parolaOt ? `Сменена на ${den(pr.parolaOt)}` : 'Има парола') : 'Няма. С нея влизате, без да чакате писмо.', link('parola', '', pr.imaParola ? 'Сменете' : 'Сложете'))}
    ${[['google', 'Google'], ['microsoft', 'Microsoft']].filter(([k]) => vlizane[k] || pr.svarzani.includes(k)).map(([k, t]) => (pr.svarzani.includes(k) ? red(t, 'Свързан', link('razvarzhi', k, 'Премахнете', `Премахнете ${t}`)) : red(t, 'Не е свързан', h`<a href="/api/oauth/${k}/nachalo?svarzhi=1" aria-label="Свържете ${t}">Свържете</a>`)))}
    ${red('Код от телефона', pr.vtori ? `Включен, остават ${pr.rezervni} резервни кода` : 'Изключен. С него чужд човек не влиза, дори да знае паролата Ви.', h`<a href="#kod">${pr.vtori ? 'Отворете' : 'Включете'}</a>`)}
    ${red('Писмо при ново устройство', pr.pismoNovo ? 'Включено' : 'Изключено', link('pismo', pr.pismoNovo ? '' : '1', pr.pismoNovo ? 'Изключете' : 'Включете'))}</section>
  <section class="karta redove-v"><h2>Колко време оставате в профила</h2>${red('Обикновено', '12 часа след влизане')}${red('Със „Запомнете това устройство“', '30 дни, ако го отметнете при влизане')}</section></div>`; },
  kod: () => {
    if (kodove) return h`<h1>Запазете резервните кодове</h1><p class="s">Всеки влиза по веднъж, ако загубите телефона. Показват се само сега.</p><div class="butoni lb"><button type="button" data-a="kodPdf">Свалете ги като PDF</button><button type="button" class="vtori" data-a="kodGotovo">Запазих ги</button></div>
      <article class="list" id="kodove" data-predmet="Резервни кодове"><header><img src="/brand/logos/bulvhod-logo-color.svg" alt="БулВход"><p>${pr.imeyl}</p></header><h2>Резервни кодове за вход</h2><p>Издадени на ${den(Date.now())} Всеки код важи за едно влизане. Пазете листа там, където пазите документите си.</p><table><tbody>${[0, 2, 4, 6].map((i) => h`<tr><td><b>${kodove[i]}</b></td><td><b>${kodove[i + 1]}</b></td></tr>`)}</tbody></table></article>`;
    if (noviKod) return h`<p class="nad"><a href="#ustroystva">Вход и устройства</a></p><h1>Довършете включването</h1>
      <div class="kol"><section class="karta fo"><h2>1. Сканирайте кода</h2><p>Отворете приложение за кодове, например Microsoft Authenticator или Google Authenticator, и добавете нов профил.</p><div class="qr-pole" style="width:210px">${qr(noviKod.adres, 'QR код за приложението')}</div><details><summary>Въведете ключа на ръка</summary><p class="tekst"><b>${noviKod.tayna.match(/.{4}/g).join(' ')}</b></p><p class="s">Вид: по време, 6 цифри, 30 секунди.</p></details></section>
      <form class="karta fo" data-f="kodPotvardi"><h2>2. Въведете шестте цифри</h2><label for="k-k">Код от приложението<input id="k-k" name="kod" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label><p class="greshka" role="alert"></p><div class="butoni"><button>Включете</button><button type="button" class="vtori" data-a="kodOtkaz">Откажете се</button></div><p class="s">След това получавате осем резервни кода.</p></form></div>`;
    if (!pr.vtori) return h`<h1>${az.operator ? 'Включете кода от телефона' : 'Код от телефона при вход'}</h1><p class="s">${az.operator ? 'Операторският панел се отваря само с него.' : 'По желание. След паролата, Google или Microsoft се иска и 6-цифрен код от приложение на телефона.'}</p><div class="butoni lb"><button type="button" data-a="kodNachalo">Включете кода</button></div>
      <div class="kol"><section class="karta"><h2>Какво Ви трябва</h2><p>Телефон с безплатно приложение за кодове: Microsoft Authenticator, Google Authenticator или друго. Кодът излиза и без интернет.</p></section><section class="karta nebe"><h2>Ако загубите телефона</h2><p>Влизате с резервен код. Ако и тях ги няма, екипът на БУЛАДМИН проверява кой пита и изключва кода.</p></section></div>`;
    return h`<h1>Кодът от телефона е включен</h1><p class="s">Иска се при всяко влизане, освен на устройство, което сте запомнили за 30 дни.</p>
      <div class="kol"><section class="karta redove-v"><h2>Управление</h2>${red('Резервни кодове', `Остават ${pr.rezervni} от 8`, link('kodNovi', '', 'Нови кодове'))}${red('Нов телефон', 'Изключете кода и го включете с новото приложение', '')}${az.operator ? red('Изключване', 'За екипа на БУЛАДМИН кодът е задължителен.', '') : red('Изключване', 'Иска един последен код', link('kodSpri', '', 'Изключете'))}</section><section class="karta nebe"><h2>Не казвайте кода</h2><p>Екипът на БУЛАДМИН никога не го иска, нито по телефона, нито с писмо.</p></section></div>`;
  },
  izvestiya: () => {
    const p = pr.izvestiya, kl = (kade, k, da, spryan) => h`<label class="klyuch"><input type="checkbox" role="switch" data-izv="${kade}|${k}" ${da ? 'checked' : ''} ${spryan ? 'disabled' : ''} aria-label="${VIDOVE[k]}, ${kade === 'poshta' ? 'по имейл' : 'на екрана'}"></label>`;
    const T = { vklyucheno: ['Включени на това устройство', link('telSpri', '', 'Изключете')], izklyucheno: ['Изключени на това устройство', h`<button type="button" data-a="telVkl">Включете</button>`], zabraneno: ['Браузърът ги е забранил. Разрешете ги от настройките му за www.bulvhod.eu.', ''], ekran: ['На iPhone първо добавете БулВход на началния екран: „Споделяне“, после „Към начален екран“. Отворете оттам и включете известията.', ''], nyama: ['Този браузър не ги поддържа.', ''] }[tozi] ?? ['Проверява се.', ''];
    return h`<h1>${izv?.novi ? (izv.novi === 1 ? '1 ново известие' : `${izv.novi} нови известия`) : 'Известия'}</h1>
    <div class="kol shir"><section class="karta"><h2>Последните</h2>${!izv ? h`<p>Зарежда се.</p>` : izv.spisak.length ? h`<ul class="spisak">${izv.spisak.map((x) => h`<li><span class="g"><a href="/portal/?v=${x.vhod}#${x.kam}"><b>${x.zaglavie}</b></a><br><span class="s tekst">${x.tekst}</span><br><span class="s">${koga(x.koga)}${az.vhodove.length > 1 && `, ${az.vhodove.find((v) => v.id === x.vhod)?.vhod ?? ''}`}</span></span>${!x.vidyano && zn('chaka', 'Ново')}</li>`)}</ul>` : h`<p class="s">Още няма. Тук идват поканите, анкетите, отговорите на сигнали и новите такси.</p>`}</section>
    <div class="kup"><section class="karta"><h2>За какво да Ви пишем</h2><table><thead><tr><th></th><th>Имейл</th><th>Екран</th></tr></thead><tbody>${Object.entries(VIDOVE).map(([k, t]) => h`<tr><td>${t}</td><td>${VINAGI_PO_POSHTA.includes(k) ? kl('poshta', k, true, true) : kl('poshta', k, p.poshta[k] !== false)}</td><td>${kl('telefon', k, p.telefon[k] !== false)}</td></tr>`)}</tbody></table><p class="s" style="margin:12px 0 0">Поканите за общо събрание идват по имейл винаги.</p></section>
      <section class="karta redove-v"><h2>На екрана на телефона</h2>${red('Известия', ...T)}${pr.telefoni.map((x) => red(x.ustroystvo, `Включено на ${den(x.koga)}`, ''))}<p class="s">През доставчика на известия минава само сигнал, без текст.</p></section></div></div>`;
  },
  pomosht: () => pomosht.pomosht(),
  danni: () => h`<h1>Моите данни</h1><div class="dve"><section class="karta redove-v"><h2>Профил</h2>
    ${red('Име', pr.ime || 'Не е въведено', link('ime', '', 'Променете'))}${red('Имейл', pr.imeyl)}${pr.aktiviran && red('Активиран', den(pr.aktiviran))}
    ${red('Копие на данните', 'Файл с всичко за профила Ви', link('kopie', '', 'Свалете'))}
    ${red('Изтриване на профила', pr.postoyanen ? 'Администраторът на платформата не може да изтрие своя профил.' : 'Данните на входа остават при домоуправителя', !pr.postoyanen && link('iztriy', '', 'Изтрийте'))}</section>
  <section class="karta redove-v"><h2>Приети условия</h2>${pr.prieti.length ? pr.prieti.map((x) => { return red(DOKUMENTI[x.vid] ?? x.vid, `Версия ${x.versiya}, на ${den(x.koga)}${x.es ? `, за ${az?.vhodove.find((v) => v.id === x.es)?.vhod ?? 'вход'}` : ''}`, h`<a href="${adresNa(x.vid, x.versiya)}">Вижте</a>`); }) : h`<p>Още не сте приели условията. <a href="/vhod/?usloviya=1">Прочетете ги</a></p>`}
    <p class="s" style="margin-top:14px">Какво пазим и какви са правата Ви, пише в <a href="https://legal.buladmin.eu/bulvhod/lichni-danni/">Лични данни</a>. За данните на входа пишете на домоуправителя.</p></section></div>`,
};
const LENTA = { vhodove: 'moite', izvestiya: 'izvestiya', pomosht: 'pomosht' };
function risuvay() {
  const red_ = (k, n = 0) => (az || k === 'danni') && [`#${k}`, ...EKRANI[k], n], kade = ekran === 'kod' ? 'ustroystva' : ekran;
  relsa([[null, [red_('vhodove'), red_('izvestiya', izv ? izv.novi : az?.novi)]], ['Профил', [red_('ustroystva'), red_('danni')]], ['Помощ', [red_('pomosht', pomosht.chakatMe())]], az?.operator && ['БУЛАДМИН', [['/operator/', 'Операторски панел', 'landmark', 0]]]].filter(Boolean), `#${kade}`);
  document.title = `${EKRANI[ekran][0]} | БулВход`;
  $('#main').innerHTML = sLenta(LENTA[ekran] ?? 'profil', R[ekran]());
}
const KOD_POLE = h`<label for="d-k">Код от приложението или резервен код<input id="d-k" name="kod" autocomplete="one-time-code" maxlength="10" required></label>`;
const sled2 = new URLSearchParams(location.search).has('operator') ? '/operator/' : null; // дошъл е от панела, който иска код
Object.assign(K, { risuvay: () => risuvay(), kazhi });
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
    ime: () => pitay('Вашето име', h`<label for="d-i">Три имена<input id="d-i" name="ime" value="${pr.ime}" autocomplete="name" maxlength="120" required></label><p class="s">Името в книгата на входа се променя от домоуправителя.</p>`, 'Запазете', async (f) => { zameni(await prati('promeniprofil', { ime: f.ime })); if (az) { az.ime = pr.ime; liceto(); } return 'Името е записано.'; }),
    kodNachalo: async () => { noviKod = await prati('vtorinachalo'); risuvay(); $('#k-k').focus(); },
    kodOtkaz: () => { noviKod = null; risuvay(); },
    kodPdf: () => svaliList($('#kodove'), 'bulvhod-rezervni-kodove'),
    kodGotovo: () => { kodove = null; if (sled2) location.assign(sled2); else risuvay(); },
    kodNovi: () => pitay('Нови резервни кодове', h`<p>Старите спират веднага.</p>${KOD_POLE}`, 'Издайте нови', async (f) => { ({ kodove } = await prati('vtorirezervni', f)); await zaredi(); return 'Запазете новите кодове.'; }),
    kodSpri: () => pitay('Изключете кода от телефона', h`<p>Влизането ще става само с парола, връзка, Google или Microsoft.</p>${KOD_POLE}`, 'Изключете', async (f) => { await prati('vtorispri', f); await zaredi(); return 'Кодът от телефона е изключен.'; }),
    telVkl: async () => { zameni(await tel.vklyuchi()); tozi = await tel.sastoyanie(); risuvay(); kazhi('Известията са включени на това устройство.'); },
    telSpri: async () => { const r = await tel.izklyuchi(); if (r) zameni(r); tozi = await tel.sastoyanie(); risuvay(); kazhi('Известията са изключени на това устройство.'); },
    ...pomosht.deystviya,
    kopie: async () => { await zapaziFayl('moite-danni-bulvhod.json', JSON.stringify(await cheti('danni'), null, 2), 'application/json'); },
    iztriy: () => pitay('Изтрийте профила', h`<p>Излизате от всички устройства и губите достъп. Остава само записът кои условия сте приели. Задълженията, плащанията и декларациите са данни на етажната собственост и се пазят от нея.</p><label for="d-m">Напишете имейла си, за да потвърдите<input id="d-m" name="imeyl" type="email" autocomplete="off" required></label>`, 'Изтрийте профила', async (f) => { await prati('iztriyprofil', f); sessionStorage.clear(); location.assign('/'); }),
  },
  formi: { ...pomosht.formi, kodPotvardi: async (f) => { ({ kodove } = await prati('vtoripotvardi', f)); noviKod = null; await zaredi(); return 'Кодът от телефона е включен.'; }, tarsi: async (f) => { tarseno = f.q; ({ es: namereni } = await cheti(`es?q=${encodeURIComponent(f.q)}`)); return namereni.length ? '' : 'Няма намерен вход.'; } },
});
document.addEventListener('change', async (e) => {
  const k = e.target.dataset.izv;
  if (!k) return;
  const [kade, vid] = k.split('|'), p = structuredClone(pr.izvestiya);
  if (e.target.checked) delete p[kade][vid]; else p[kade][vid] = false;
  try { zameni(await prati('predpochitaniya', p)); kazhi('Записано.'); } catch (g) { e.target.checked = !e.target.checked; kazhi(g.message); }
});
function smeni() {
  const [k, ...put] = location.hash.slice(1).split('/');
  ekran = !az ? 'danni' : Object.hasOwn(EKRANI, k) ? k : 'vhodove';
  K.put = put;
  risuvay();
  const sam = (f) => (g) => { if (ekran === f) kazhi(g.message); };
  if (ekran === 'pomosht') pomosht.zarediZapitvaniya().then(() => ekran === 'pomosht' && !$('#main form textarea')?.value && risuvay(), sam('pomosht'));
  if (ekran === 'izvestiya') {
    // Отворени веднъж, известията вече не са нови; броят остава на екрана до следващото отваряне.
    cheti('izvestiya').then(async (x) => { izv = x; if (ekran === 'izvestiya') risuvay(); if (x.novi) await prati('izvestiya'); if (az) az.novi = 0; }).catch(sam('izvestiya'));
    tel.sastoyanie().then((x) => { tozi = x; if (ekran === 'izvestiya') risuvay(); });
  }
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
