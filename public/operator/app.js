import { Html, h, parche, $, znak, opts } from '../kasa/src/html.js';
import { format, procheti, sbor } from '../kasa/src/pari.js';
import { dnesVSofia, pokazhiData as data } from '../kasa/src/dati.js';
import { cheti, prati, koySam, izhod, neTragna } from '../obshto/api.js';
import { kazhi, koyE, pitay, svarzhi } from '../obshto/ekran.js';
import { DOSTAVCHIK, PLANOVE, EDINITSI, sastoyanie, sastoyanieNa, smetka, lipsva, zaIzdavane, otvoreno, iban } from '../abonament/src/abonament.js';
import { dobaviDni } from '../abonament/src/srokove.js';
import { broyObekti, znakSt, stIskane } from '../abonament/izgled.js';

const EKRANI = { vhodove: 'Входове', iskaniya: 'Искания и плащания', tseni: 'Цени и правила', operatori: 'Оператори', zhurnal: 'Журнал' };
let p, s, ekran = 'vhodove', filtar = '';
const den = () => dnesVSofia();
const kratko = (c) => (c === null ? '' : format(c).replace(/\s*€/, ''));
const pari = (t) => { const c = procheti(t); if (!c) throw new Error('Въведете сума като 24,00.'); return c; };
async function zaredi() { p = await cheti('op/pregled'); s = sastoyanie(p.dnevnik); }
async function zapishi(komanda) { ({ dnevnik: p.dnevnik } = await prati('op/abonament', { komanda })); s = sastoyanie(p.dnevnik); }

function vhodove() {
  const za = zaIzdavane(s, den()), n = s.nastroyki;
  const nyama = [...new Set(Object.keys(PLANOVE).flatMap((x) => lipsva(n, x)))];
  const chakat = [...s.iskaniya.values()].filter((i) => i.st === 'chaka');
  const vidimi = p.es.filter((x) => `${x.ime} ${x.adres} ${x.upravitel} ${x.podal}`.toLowerCase().includes(filtar.toLowerCase()));
  const red = (e) => {
    const x = s.vhodove.get(e.id), o = x && otvoreno(s, e.id), c = x && smetka(n, x.plan, x.obekti);
    return h`<tr><td><b>${e.ime}</b><br><span class="s">${e.adres}<br>${e.upravitel}, ${e.podal}</span></td>
    <td data-l="Достъп"><span>${e.st === 'aktivna' ? znak('ok', `От ${data(e.data)}`) : znak('zle', 'Спрян')}<br>${e.sayt ? h`<a href="${e.url || '#'}" target="_blank" rel="noopener">SharePoint</a>` : e.greshka ? h`${znak('zle', 'Сайтът не се създава')}<br><span class="s">${e.greshka}</span><br><button type="button" class="link" data-a="sayt" data-id="${e.id}">Опитайте пак</button>` : h`<span class="s">Сайтът се създава</span>`}</span></td>
    <td data-l="Абонамент"><span>${x ? h`${znakSt(sastoyanieNa(s, e.id, den()))}<br><span class="s">${PLANOVE[x.plan].ime}, ${c ? format(c.obshto) : 'няма цена'}</span><br><button type="button" class="link" data-a="obekti" data-id="${e.id}">${broyObekti(x.obekti)}</button>` : 'Няма'}</span></td>
    <td data-l="Действие"><div class="butoni"><a class="kopche vtori" href="/portal/?op=${e.id}">Отворете</a>${o ? h`<a href="#iskaniya">Искане № ${o.nomer} чака</a>` : za.includes(e.id) && !lipsva(n, x.plan).length && h`<button type="button" data-a="izday" data-id="${e.id}">Издайте искане</button>`}<button type="button" class="link" data-a="${e.st === 'aktivna' ? 'spri' : 'pusni'}" data-id="${e.id}">${e.st === 'aktivna' ? 'Спрете достъпа' : 'Пуснете достъпа'}</button></div></td></tr>`;
  };
  return h`<h1>${za.length ? `${za.length === 1 ? 'Един вход чака' : `${za.length} входа чакат`} искане за плащане` : chakat.length ? `Чакате ${format(sbor(chakat, (i) => i.smetka.obshto))} от ${chakat.length === 1 ? 'един вход' : `${chakat.length} входа`}` : p.es.length === 1 ? '1 регистриран вход' : `${p.es.length} регистрирани входа`}</h1>
  <p class="s">Исканията се издават ${n.dniPredi} дни преди края на периода.</p>
  ${nyama.length > 0 && h`<div class="vnimanie"><span>За да тръгнат плащанията, липсва: ${nyama.join(', ')}.</span><a href="#tseni">Цени и правила</a></div>`}
  <form data-f="filtar" class="shir"><label for="q">Търсене по име, адрес или имейл<input id="q" name="q" value="${filtar}"></label><p class="greshka"></p></form>
  <section class="karta shir">${vidimi.length ? h`<table class="karti"><thead><tr><th>Вход</th><th>Достъп и данни</th><th>Абонамент</th><th>Действие</th></tr></thead><tbody>${vidimi.map(red)}</tbody></table>` : h`<p>${p.es.length ? 'Няма такъв вход.' : 'Още никой не е регистрирал вход.'}</p>`}</section>`;
}
const ime = (id) => s.vhodove.get(id).ime;
function iskaniya() {
  const vsichki = [...s.iskaniya.values()].reverse(), chakat = vsichki.filter((i) => i.st === 'chaka');
  return h`<h1>${chakat.length ? `Неплатени: ${format(sbor(chakat, (i) => i.smetka.obshto))}` : 'Няма неплатени искания'}</h1>
  <p class="s">Искането не е фактура. Издайте фактурата от счетоводната програма и запишете номера ѝ тук.</p>
  ${vsichki.length > 0 && h`<section class="karta shir"><table class="karti"><thead><tr><th>Искане</th><th>Период</th><th class="n">Сума</th><th>Фактура</th><th>Плащане</th></tr></thead><tbody>
  ${vsichki.map((i) => h`<tr><td>№ ${i.nomer}, ${ime(i.vhod)}</td><td data-l="Период"><span>${PLANOVE[i.plan].ime}<br><span class="s">${data(i.ot)} до ${data(i.do)}</span></span></td><td class="n" data-l="Сума">${format(i.smetka.obshto)}</td>
  <td data-l="Фактура">${i.faktura ? h`<span>${i.faktura.nomer}<br><span class="s">${data(i.faktura.data)}</span></span>` : i.st === 'otkazano' ? 'Няма' : h`<button type="button" class="vtori" data-a="faktura" data-id="${i.nomer}">Запишете номер</button>`}</td>
  <td data-l="Плащане"><div>${stIskane(i, den())}<div class="butoni">${i.st === 'chaka' && h`<button type="button" class="link" data-a="plateno" data-id="${i.nomer}">Получен превод</button><button type="button" class="link" data-a="otkazhi" data-id="${i.nomer}">Откажете</button>`}${i.st === 'plateno' && h`<button type="button" class="link" data-a="storno" data-id="${i.nomer}">Поправете</button>`}</div></div></td></tr>`)}</tbody></table></section>`}`;
}
function tseni() {
  const n = s.nastroyki, pole = (id, etiket, val, oshte = '') => h`<label for="${id}">${etiket}<input id="${id}" name="${id}" value="${val}" ${new Html(oshte)}></label>`;
  return h`<h1>Цени и правила</h1><p class="s">Нова цена важи за следващите искания. Вече издадените не се променят. Пробният период важи за нови регистрации.</p>
  <form data-f="tseni"><div class="dve"><section class="karta"><h2>Цени</h2><div class="poleta">
    ${pole('mesechen', 'На месец, без ДДС', kratko(n.tseni.mesechen), 'inputmode="decimal" placeholder="Още не е решена"')}${pole('godishen', 'На година, без ДДС', kratko(n.tseni.godishen), 'inputmode="decimal" placeholder="Още не е решена"')}
    <label for="edinitsa">Цената е<select id="edinitsa" name="edinitsa">${opts(Object.entries(EDINITSI), n.edinitsa)}</select></label>
    <label for="dds">ДДС<select id="dds" name="dds">${opts([['', 'Изберете'], ['20', 'Начислява се 20%'], ['0', 'Не се начислява']], n.dds === null ? '' : String(n.dds))}</select></label></div>
    <p id="sravnenie" class="pregled shir" aria-live="polite"></p>${pole('iban', `IBAN на ${DOSTAVCHIK}`, n.iban, 'autocomplete="off"')}</section>
  <section class="karta"><h2>Срокове</h2><div class="poleta">${pole('probniDni', 'Пробен период, дни', n.probniDni, 'type="number" min="0" max="365" required')}${pole('dniPredi', 'Искане преди края, дни', n.dniPredi, 'type="number" min="0" max="28" required')}${pole('gratisniDni', 'Пълен достъп след края, дни', n.gratisniDni, 'type="number" min="0" max="90" required')}</div>
    <h3>Когато не е платено</h3><p>След тези дни касата остава само за четене. Декларациите, справките и документите продължават да работят. Щом преводът дойде, всичко се отключва.</p></section></div>
  <p class="greshka shir" role="alert"></p><div class="butoni shir"><button>Запазете</button></div></form>`;
}
function sravni() {
  const el = $('[data-f=tseni]');
  if (!el) return;
  const f = Object.fromEntries(new FormData(el)), n = { tseni: { mesechen: procheti(f.mesechen) || null, godishen: procheti(f.godishen) || null }, edinitsa: f.edinitsa, dds: f.dds === '' ? null : Number(f.dds) };
  const x = Object.keys(PLANOVE).map((k) => [k, smetka(n, k, 20)]).filter(([, c]) => c);
  $('#sravnenie').textContent = x.length ? `Вход с 20 обекта плаща ${x.map(([k, c]) => `${format(c.obshto)} ${PLANOVE[k].na}`).join(' или ')}.` : 'Въведете цена и ДДС, за да видите колко плаща вход с 20 обекта.';
}
const operatori = () => h`<h1>Оператори</h1><p>Операторът вижда всички входове и абонаментите и може да работи като домоуправител във всеки вход. Действията му остават в журнала. Влиза с връзка по имейл, Google или Microsoft; паролата сама не отваря панела.</p>
  <div class="dve"><section class="karta"><table><tbody>${p.operatori.map((x) => h`<tr><td>${x.imeyl}</td><td class="n">${x.postoyanen ? h`<span class="s">от настройките</span>` : x.imeyl !== p.az && h`<button type="button" class="link" data-a="mahniOperator" data-id="${x.imeyl}">Премахнете</button>`}</td></tr>`)}</tbody></table></section>
  <section class="karta"><h2>Добавете оператор</h2><form data-f="operator"><label for="o-i">Имейл<input id="o-i" name="imeyl" type="email" required></label><p class="greshka" role="alert"></p><div><button>Добавете</button></div></form></section></div>`;
const zhurnal = () => h`<h1>Журнал</h1><p class="s">Последните 100 действия на операторите и новите регистрации.</p><section class="karta shir">${p.zhurnal.length ? h`<table class="karti"><thead><tr><th>Кога</th><th>Кой</th><th>Какво</th><th>Вход</th></tr></thead><tbody>${p.zhurnal.map((z) => h`<tr><td>${new Date(z.koga).toLocaleString('bg-BG', { timeZone: 'Europe/Sofia', dateStyle: 'short', timeStyle: 'short' })}</td><td data-l="Кой">${z.koy}</td><td data-l="Какво">${z.kakvo}</td><td data-l="Вход">${p.es.find((x) => x.id === z.es)?.ime ?? ''}</td></tr>`)}</tbody></table>` : h`<p>Още няма записи.</p>`}</section>`;

function risuvay() {
  $('#nav').innerHTML = parche(Object.entries(EKRANI).map(([k, x]) => h`<a href="#${k}" ${k === ekran ? new Html('aria-current="page"') : ''}>${x}</a>`));
  $('#main').innerHTML = parche({ vhodove, iskaniya, tseni, operatori, zhurnal }[ekran]());
  sravni();
}
const vzemi = (id) => s.iskaniya.get(Number(id));
const tekst = (i) => `${ime(i.vhod)}, искане № ${i.nomer}: ${format(i.smetka.obshto)}`;
const dataPole = (etiket) => h`<label for="d-d">${etiket}<input type="date" id="d-d" name="data" value="${den()}" max="${den()}" required></label>`;
const prichina = (t = 'Причина') => h`<label for="d-pr">${t}<input id="d-pr" name="prichina" required></label>`;
const koyEs = (id) => p.es.find((x) => x.id === id).ime;

svarzhi({
  risuvay,
  deystviya: {
    izday: async (vhod) => { await zapishi({ tip: 'iskane', vhod }); risuvay(); kazhi(`Издадено е искане № ${s.iskaniya.size}.`); },
    sayt: async (id) => { await prati('op/sayt', { id }); kazhi('Опитът започна. Презаредете след минута.'); },
    spri: (id) => pitay('Спрете достъпа', h`<p>Никой от ${koyEs(id)} няма да може да влезе, докато не го пуснете. Данните остават.</p>`, 'Спрете достъпа', async () => { await prati('op/spri', { id }); await zaredi(); return 'Достъпът е спрян.'; }),
    pusni: async (id) => { await prati('op/pusni', { id }); await zaredi(); risuvay(); kazhi('Достъпът е пуснат.'); },
    mahniOperator: (m) => pitay('Премахнете оператора', h`<p>${m} губи достъп до панела веднага.</p>`, 'Премахнете', async () => { await prati('op/operator', { imeyl: m, dobavi: false }); await zaredi(); return 'Операторът е премахнат.'; }),
    obekti: (vhod) => pitay('Брой обекти', h`<p>${ime(vhod)}. Промяната важи от следващото искане.</p><label for="d-o">Обекти<input id="d-o" name="obekti" type="number" min="1" value="${s.vhodove.get(vhod).obekti}" required></label>`, 'Запазете', async (f) => { await zapishi({ tip: 'obekti', vhod, obekti: Number(f.obekti) }); return 'Броят е променен.'; }),
    faktura: (id) => pitay('Запишете фактурата', h`<p>${tekst(vzemi(id))}</p><div class="poleta"><label for="d-n">Номер<input id="d-n" name="nomer" inputmode="numeric" placeholder="0000000123" required></label>${dataPole('Дата')}</div>`, 'Запишете', async (f) => { await zapishi({ tip: 'faktura', iskane: Number(id), nomer: f.nomer, dataFaktura: f.data }); return 'Фактурата е записана.'; }),
    plateno: (id) => pitay('Получен превод', h`<p>${tekst(vzemi(id))}</p><div class="poleta"><label for="d-s">Получена сума<input id="d-s" name="suma" inputmode="decimal" required></label>${dataPole('Дата на превода')}</div><label for="d-r">Номер или основание от извлечението<input id="d-r" name="referentsiya" required></label>`, 'Отбележете като платено', async (f) => { await zapishi({ tip: 'plateno', iskane: Number(id), suma: pari(f.suma), dataPlashtane: f.data, referentsiya: f.referentsiya }); return `Платено до ${data(vzemi(id).do)}`; }),
    storno: (id) => pitay('Поправете плащането', h`<p>${tekst(vzemi(id))}. Искането отново става неплатено.</p>${prichina()}`, 'Върнете като неплатено', async (f) => { await zapishi({ tip: 'storno', iskane: Number(id), prichina: f.prichina }); return 'Плащането е върнато.'; }),
    otkazhi: (id) => pitay('Откажете искането', h`<p>${tekst(vzemi(id))}</p>${prichina(vzemi(id).faktura ? 'Кредитно известие, номер и дата' : 'Причина')}`, 'Откажете искането', async (f) => { await zapishi({ tip: 'otkazhi_iskane', iskane: Number(id), prichina: f.prichina }); return 'Искането е отказано.'; }),
  },
  formi: {
    filtar: async (f) => { filtar = f.q.trim(); return ''; },
    operator: async (f) => { await prati('op/operator', { imeyl: f.imeyl, dobavi: true }); await zaredi(); return 'Операторът е добавен.'; },
    tseni: async (f) => {
      const x = f.iban.trim() ? iban(f.iban) : '';
      if (x === null) throw new Error('Проверете IBAN: контролното число не излиза.');
      await zapishi({ tip: 'nastroyki', nastroyki: { tseni: Object.fromEntries(Object.keys(PLANOVE).map((k) => [k, f[k].trim() ? pari(f[k]) : null])), edinitsa: f.edinitsa, dds: f.dds === '' ? null : Number(f.dds), iban: x, probniDni: Number(f.probniDni), dniPredi: Number(f.dniPredi), gratisniDni: Number(f.gratisniDni) } });
      return 'Запазено.';
    },
  },
});
document.addEventListener('input', (e) => { if (e.target.closest('[data-f=tseni]')) sravni(); });
function smeni() { const x = location.hash.slice(1); ekran = Object.hasOwn(EKRANI, x) ? x : 'vhodove'; risuvay(); scrollTo(0, 0); }
try {
  const az = await koySam();
  koyE(az, h`<a href="/profil/">Профил</a>`);
  izhod($('#izlez'));
  await zaredi();
  addEventListener('hashchange', smeni);
  smeni();
} catch (g) { neTragna(g); }
