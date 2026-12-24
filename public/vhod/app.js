import { cheti, prati, sledVlizane } from '../obshto/api.js';
import { h, parche, $ } from '../kasa/src/html.js';

const OBYASNENIE = $('#obyasnenie').textContent;
let imeyl = '';
const vlyazoh = () => location.assign(sledVlizane() ?? '/profil/');

function pokazhi(koe) {
  $('#nachini').hidden = koe === 'kod';
  for (const x of ['kod', 'imeyl', 'parola']) $(`#f-${x}`).hidden = x !== koe;
  $('#obshta').textContent = '';
  if (koe !== 'kod') $('#obyasnenie').textContent = OBYASNENIE;
}
function chakamKod(m, kod) {
  imeyl = m;
  pokazhi('kod');
  $('#obyasnenie').textContent = kod ? 'При локална работа кодът е попълнен вместо Вас.' : `Изпратихме код на ${m}. Важи 10 минути. Ако го няма, вижте и в нежелана поща.`;
  $('#kod').value = kod ?? '';
  $('#kod').focus();
}
async function poiskay(m) { chakamKod(m, (await prati('kod', { imeyl: m })).kod); }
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
forma('#f-imeyl', () => poiskay($('#imeyl').value.trim()));
forma('#f-parola', async () => { await prati('parola', { imeyl: $('#imeyl-p').value.trim(), parola: $('#parola').value }); vlyazoh(); });
forma('#f-kod', async () => { await prati('vlez', { imeyl, kod: $('#kod').value }); vlyazoh(); });
$('#s-parola').addEventListener('click', () => { pokazhi('parola'); $('#imeyl-p').value ||= $('#imeyl').value; $($('#imeyl-p').value ? '#parola' : '#imeyl-p').focus(); });
$('#s-kod').addEventListener('click', () => { pokazhi('imeyl'); $('#imeyl').value ||= $('#imeyl-p').value; $('#imeyl').focus(); });
$('#nazad').addEventListener('click', () => { pokazhi('imeyl'); $('#imeyl').focus(); });

const q = new URLSearchParams(location.search);
if (q.has('greshka')) $('#obshta').textContent = 'Влизането не завърши. Опитайте пак или поискайте код по имейл.';
if (q.has('potvardi')) {
  chakamKod(q.get('potvardi'));
  $('#obyasnenie').textContent = `Потвърдете, че ${q.get('potvardi')} е Ваш. Изпратихме код на този имейл. Следващия път няма да е нужен.`;
}
history.replaceState(null, '', location.pathname);

const { primer, hora, otvoren, vlizane = {} } = await cheti('rezhim').catch(() => ({ primer: false }));
for (const d of ['google', 'microsoft']) $(`#d-${d}`).hidden = !vlizane[d];
$('#ili').hidden = !vlizane.google && !vlizane.microsoft;
if (otvoren === false) {
  $('h1').textContent = 'Входът още не е отворен';
  $('#obyasnenie').textContent = 'Подготвяме платформата. Влизането ще започне скоро.';
  $('#nachini').hidden = true;
}
if (primer) {
  $('#primer').hidden = false;
  $('#hora').innerHTML = parche(hora.map((x) => h`<button type="button" class="chovek" data-m="${x.imeyl}"><b>${x.ime.split(' ').slice(0, 2).join(' ')}</b><span>${x.roli.join(', ')}</span></button>`));
  $('#hora').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (b) poiskay(b.dataset.m).catch((g) => { $('#obshta').textContent = g.message; });
  });
}
