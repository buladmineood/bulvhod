import { cheti, prati, sledVlizane, chakaDrugade, pomniKam } from '../obshto/api.js';
import { pokazhiChas, pokazhiData } from '../kasa/src/dati.js';
import { h, parche, $ } from '../kasa/src/html.js';
import { VERSII, adresNa } from '../obshto/versii.js';

const vlyazoh = (r) => (r?.kod ? iskaKod() : location.assign(sledVlizane() ?? '/profil/'));
let rezerven = false;
function iskaKod() {
  ekran('kod', 'Въведете кода от телефона', rezerven ? 'Всеки резервен код важи за едно влизане.' : 'Отворете приложението за кодове и препишете шестте цифри за БулВход. Сменят се на 30 секунди.');
  $('#kod-etiket').textContent = rezerven ? 'Резервен код' : 'Код от приложението';
  Object.assign($('#kod'), { value: '', inputMode: rezerven ? 'text' : 'numeric', maxLength: rezerven ? 10 : 7 });
  $('#s-rezerven').textContent = rezerven ? 'Имам телефона, ще въведа кода от него' : 'Нямам телефона, имам резервен код';
  $('#kod').focus();
}
let t = null; // жетонът от връзката

function ekran(koy, zaglavie, obyasnenie = '') {
  for (const x of document.querySelectorAll('[data-ekran]')) x.hidden = x.dataset.ekran !== koy;
  $('#zaglavie').textContent = zaglavie;
  $('#obyasnenie').textContent = obyasnenie;
  $('#obyasnenie').hidden = !obyasnenie;
  $('#obshta').textContent = '';
  if (koy !== 'vhod') $('#primer').hidden = true;
  if (koy !== 'vhod') document.querySelector(`[data-ekran=${koy}] input:not([hidden])`)?.focus({ preventScroll: true });
}
const vhod = () => { ekran('vhod', 'Влезте в БулВход'); $('#primer').hidden = !primer; };
const poiskay = (nov) => {
  $('#imeyl').value ||= $('#imeyl-p').value;
  if (nov) ekran('poiskay', 'Нов профил', 'Ще Ви пратим връзка, с която да потвърдите имейла си. Ако домоуправителят Ви е поканил, използвайте същия имейл.');
  else ekran('poiskay', 'Забравена парола', 'Ще Ви пратим връзка. С нея влизате и може да сложите нова парола.');
};
const prateno = (m) => ekran('prateno', 'Проверете пощата си', `Изпратихме връзка на ${m}. За нов профил важи 24 часа, за съществуващ един час. Ако я няма, вижте и в нежелана поща.`);

/** Връзката само се поглежда. Изразходва се, когато човекът запази парола или продължи без нея. */
async function otvori(zheton) {
  t = zheton;
  const v = await prati('vizhvrazka', { t });
  if (v.nyama) return ekran('poiskay', 'Връзката вече е използвана', 'Всяка връзка работи веднъж. Влезте с паролата си или поискайте нова връзка.');
  if (!v.vazhi) return ekran('iztekla', 'Връзката е изтекла', `Важеше до ${pokazhiChas(v.do)} Ще Ви пратим нова на ${v.imeyl}.`);
  $('#imeyl-n').value = v.imeyl;
  $('#u-nova').hidden = v.usloviya;
  for (const x of document.querySelectorAll('#u-nova input')) x.required = !v.usloviya;
  $('#bez-parola').textContent = v.imaParola ? 'Влезте, без да сменяте паролата' : 'Продължете без парола';
  ekran('nova', v.imaParola ? 'Сложете нова парола' : 'Изберете парола', v.vid === 'aktivirane' ? `Имейлът ${v.imeyl} е потвърден.` : `За профила ${v.imeyl}.`);
}
const zapomni = () => $('.zapomni').checked;
const izbori = () => ({ zapomni: zapomni(), ...(!$('#u-nova').hidden && { usloviya: $('#u-nova [name=usloviya]').checked, lichniDanni: $('#u-nova [name=danni]').checked }) });
for (const x of document.querySelectorAll('[data-vid]')) x.href = adresNa(x.dataset.vid);
for (const x of document.querySelectorAll('.versiya')) x.textContent = `версия ${VERSII.usloviya.nomer} от ${pokazhiData(VERSII.usloviya.ot)}`;
// Отметката е една и съща на всички екрани и важи и за Google и Microsoft.
for (const x of document.querySelectorAll('.zapomni')) x.addEventListener('change', () => {
  for (const y of document.querySelectorAll('.zapomni')) y.checked = x.checked;
  for (const d of ['google', 'microsoft']) $(`#d-${d}`).href = `/api/oauth/${d}/nachalo${x.checked ? '?zapomni=1' : ''}`;
});
function forma(id, pri) {
  $(id).addEventListener('submit', async (e) => {
    e.preventDefault();
    const gr = $('.greshka', e.target), b = $('.buton', e.target);
    gr.textContent = '';
    b.disabled = true;
    try { await pri(); } catch (g) { gr.textContent = g.message; }
    b.disabled = false;
  });
}
forma('#f-kod', async () => { await prati('vtorikod', { kod: $('#kod').value.trim(), zapomni: $('#kod-pomni input').checked }); vlyazoh(); });
$('#s-rezerven').addEventListener('click', () => { rezerven = !rezerven; iskaKod(); });
$('#kod').addEventListener('input', () => { if (!rezerven && /^\d{6}$/.test($('#kod').value.trim())) $('#f-kod').requestSubmit(); });
forma('#f-parola', async () => { const r = await prati('parola', { imeyl: $('#imeyl-p').value.trim(), parola: $('#parola').value, zapomni: zapomni() }); vlyazoh(r); });
forma('#f-imeyl', async () => { const m = $('#imeyl').value.trim(), r = await prati('vrazka', { imeyl: m }); if (r.t) await otvori(r.t); else prateno(m); });
forma('#f-nova', async () => vlyazoh(await prati('aktivirai', { t, parola: $('#nova').value, ...izbori() })));
forma('#f-usloviya', async () => { await prati('priemi', { usloviya: $('#u-otnovo [name=usloviya]').checked, lichniDanni: $('#u-otnovo [name=danni]').checked }); vlyazoh(); });
forma('#f-iztekla', async () => { const r = await prati('novavrazka', { t, prilozhenie: q.get('prilozhenie') }); if (r.t) await otvori(r.t); else prateno(r.imeyl); });
$('#bez-parola').addEventListener('click', async () => { if ([...document.querySelectorAll('#u-nova input')].some((x) => !x.reportValidity())) return; try { vlyazoh(await prati('aktivirai', { t, ...izbori() })); } catch (g) { $('#obshta').textContent = g.message; } });
$('#s-zabravena').addEventListener('click', () => poiskay(false));
$('#s-nov').addEventListener('click', () => poiskay(true));
for (const b of document.querySelectorAll('[data-nazad]')) b.addEventListener('click', vhod);

/** Приложението за телефон е отворило тази страница: влезлият потвърждава и се връща в него с еднократен код. */
async function kamPrilozhenieto(proba) {
  const az = await cheti('profil').catch((g) => { if (g.status === 401) return null; throw g; });
  if (!az) { pomniKam(`/vhod/?prilozhenie=${proba}`); return false; }
  if (!az.usloviya) { pomniKam(`/vhod/?prilozhenie=${proba}`); ekran('usloviya', 'Преди да продължите', 'Условията за ползване са нови. Прочетете ги и решете дали да ги приемете.'); return true; }
  ekran('prilozhenie', 'Влизане в приложението', `Приложението БулВход на този телефон ще се отвори с профила ${az.imeyl}. Продължете само ако Вие сте го пуснали.`);
  $('#kam-prilozhenie').onclick = async (e) => {
    e.target.disabled = true;
    try { location.assign(`bulvhod://vlizane?k=${(await prati('prilozhenie', { proba })).k}`); } catch (g) { $('#obshta').textContent = g.message; }
    e.target.disabled = false;
  };
  $('#na-sayta').onclick = () => location.assign('/profil/');
  $('#drug-profil').onclick = async () => { await prati('izlez').catch(() => {}); pomniKam(`/vhod/?prilozhenie=${proba}`); vhod(); };
  return true;
}

const q = new URLSearchParams(location.search), otPismo = () => /^#t=([0-9a-f]{64})$/.exec(location.hash)?.[1];
const zheton = otPismo();
const sNachalo = q.get('greshka') || q.get('potvardi');
history.replaceState(null, '', location.pathname); // връзката не остава в историята на браузъра
addEventListener('hashchange', () => { const x = otPismo(); if (x) { history.replaceState(null, '', location.pathname); otvori(x).catch((g) => { $('#obshta').textContent = g.message; }); } });

const { primer, hora, otvoren, vlyazal, vlizane = {} } = await cheti('rezhim').catch(() => ({ primer: false }));
for (const d of ['google', 'microsoft']) $(`#d-${d}`).hidden = !vlizane[d];
$('#ili').hidden = !vlizane.google && !vlizane.microsoft;
if (primer) {
  $('#hora').innerHTML = parche(hora.map((x) => h`<button type="button" class="chovek" data-m="${x.imeyl}"><b>${x.ime.split(' ').slice(0, 2).join(' ')}</b><span>${x.roli.join(', ')}</span></button>`));
  $('#hora').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    try { vlyazoh(await prati('aktivirai', { t: (await prati('vrazka', { imeyl: b.dataset.m })).t, usloviya: true, lichniDanni: true })); } catch (g) { $('#obshta').textContent = g.message; }
  });
}
if (otvoren === false) { ekran('prateno', 'Входът още не е отворен', 'Подготвяме платформата. Влизането ще започне скоро.'); $('[data-ekran=prateno] .link').hidden = true; }
else if (zheton) {
  // Нов човек, тръгнал от приложението: след условията се връща в него.
  if (/^[\w-]{43}$/.test(q.get('prilozhenie') ?? '')) pomniKam(`/vhod/?prilozhenie=${q.get('prilozhenie')}`);
  await otvori(zheton).catch((g) => { vhod(); $('#obshta').textContent = g.message; });
}
else if (q.has('kod')) iskaKod();
else if (/^[\w-]{43}$/.test(q.get('prilozhenie') ?? '')) { if (!(await kamPrilozhenieto(q.get('prilozhenie')).catch((g) => { vhod(); $('#obshta').textContent = g.message; return true; }))) vhod(); }
else if (q.has('usloviya')) ekran('usloviya', 'Преди да продължите', 'Условията за ползване са нови. Прочетете ги и решете дали да ги приемете.');
else if (q.has('potvardi')) ekran('prateno', 'Потвърдете имейла си', `Изпратихме връзка на ${sNachalo}. Отворете я в този браузър и следващия път ще влизате направо.`);
// Вече е в профила си. Ако друга страница току-що го е пратила тук, влизането не важи за нея и формата остава.
else if (vlyazal && !sNachalo && !chakaDrugade()) location.replace('/profil/');
else { vhod(); if (sNachalo) $('#obshta').textContent = 'Влизането не завърши. Опитайте пак или влезте с имейл.'; }
