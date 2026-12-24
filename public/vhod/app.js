import { cheti, prati } from '../obshto/api.js';
import { h, parche, $ } from '../kasa/src/html.js';

const OBYASNENIE = $('#obyasnenie').textContent;
let imeyl = '';

async function poiskay(m) {
  const { kod } = await prati('kod', { imeyl: m });
  imeyl = m;
  $('#f-imeyl').hidden = true;
  $('#f-kod').hidden = false;
  $('#obyasnenie').textContent = kod
    ? 'В примера кодът е попълнен вместо Вас. Иначе пристига по имейл.'
    : `Ако ${m} е свързан с вход, кодът е изпратен. Важи 10 минути.`;
  $('#kod').value = kod ?? '';
  $('#kod').focus();
}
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
forma('#f-kod', async () => { await prati('vlez', { imeyl, kod: $('#kod').value }); location.assign('/portal/'); });
$('#nazad').addEventListener('click', () => {
  $('#f-kod').hidden = true;
  $('#f-imeyl').hidden = false;
  $('#obyasnenie').textContent = OBYASNENIE;
  $('#imeyl').focus();
});

const { primer, hora, otvoren } = await cheti('rezhim').catch(() => ({ primer: false }));
if (otvoren === false) {
  $('h1').textContent = 'Входът още не е отворен';
  $('#obyasnenie').textContent = 'Подготвяме платформата за първия пробен вход. Влизането с имейл ще започне тогава.';
  $('#f-imeyl').hidden = true;
}
if (primer) {
  $('#primer').hidden = false;
  $('#hora').innerHTML = parche(hora.map((x) => h`<button type="button" class="chovek" data-m="${x.imeyl}"><b>${x.ime.split(' ').slice(0, 2).join(' ')}</b><span>${x.roli.join(', ')}</span></button>`));
  $('#hora').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (b) { $('#nazad').click(); poiskay(b.dataset.m).catch((g) => { $('#f-imeyl .greshka').textContent = g.message; }); }
  });
}
