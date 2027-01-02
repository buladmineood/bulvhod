import { h, parche, $, opts } from '../kasa/src/html.js';
import { dnesVSofia, pokazhiData } from '../kasa/src/dati.js';
import { NACHINI, VID_RAZHOD } from '../kasa/src/zues.js';
import { VIDOVE, nayKasenKray } from '../portal/src/organi.js';
import { PLANOVE, smetka } from '../abonament/src/abonament.js';
import { NIVA } from '../abonament/src/niva.js';
import { format } from '../kasa/src/pari.js';
import { cheti, prati, koySam, izhod, neTragna } from '../obshto/api.js';
import { koyE, svarzhi, pitay } from '../obshto/ekran.js';
import { adresNa } from '../obshto/versii.js';
import * as kadastar from './kadastar.js';

const CHERNOVA = 'bulvhod-registratsiya';
const KOLONI = [['ime', 'Обект', 'Ап. 1'], ['etazh', 'Етаж', '1'], ['plosht', 'Площ, м²', '65,40'], ['idealni', 'Идеални части, %', '4,215'], ['lica', 'Живеещи', '2'], ['deca', 'Деца до 6 г.', '0'], ['zhivotni', 'Животни', '0'], ['dalg', 'Стар дълг поддържане, €', '0,00'], ['dalgR', 'Стар дълг ремонт, €', '0,00']];
const BYUDZHET = ['II.1', 'II.2', 'II.3', 'II.4', 'II.5', 'II.7', 'I.1', 'I.3', 'I.4', 'I.5', 'IV.4'];
const ZA_ZHIVOTNI = ['II.1', 'II.2', 'II.3', 'II.4', 'II.5']; // при делене на човек животното се смята за живеещ за тези разходи
const dnes = dnesVSofia(), godina = dnes.slice(0, 4);
let az, usloviya, savet = 0, redove = [{}, {}, {}, {}], sled = 0;

const pole = (ime, etiket, oshte = {}) => h`<label for="r-${ime}">${etiket}<input id="r-${ime}" name="${ime}" type="${oshte.tip ?? 'text'}" value="${oshte.st ?? ''}" placeholder="${oshte.primer ?? ''}" ${oshte.po === true ? '' : 'required'} ${oshte.pari ? 'inputmode="decimal"' : ''} autocomplete="${oshte.ac ?? 'off'}">${oshte.belezhka && h`<small>${oshte.belezhka}</small>`}</label>`;
const chlen = (i) => h`<fieldset class="chast"><legend>${i === 0 ? (savet ? 'Вие, председател' : 'Вие') : `Член ${i + 1}`}</legend><div class="poleta">${pole(`c-ime-${i}`, i === 0 ? 'Три имена или фирма' : 'Три имена', { ac: i ? 'off' : 'name', st: i ? '' : az.ime })}${pole(`c-tel-${i}`, 'Телефон', { tip: 'tel', ac: i ? 'off' : 'tel' })}${i === 0 ? h`<label>Имейл<input value="${az.imeyl}" disabled></label>` : pole(`c-imeyl-${i}`, 'Имейл', { tip: 'email' })}</div></fieldset>`;
const tablitsa = () => h`<table><thead><tr>${KOLONI.map(([, t]) => h`<th>${t}</th>`)}<th></th></tr></thead><tbody>${redove.map((r, i) => h`<tr>${KOLONI.map(([k, t, p], j) => h`<td data-l="${t}"><input data-o="${i}|${j}" aria-label="${t}, ред ${i + 1}" value="${r[k] ?? ''}" placeholder="${p}" ${j > 0 ? 'inputmode="decimal"' : ''} autocomplete="off"></td>`)}<td><button type="button" class="vtori maha" data-a="maha" data-id="${i}" aria-label="Махнете ред ${i + 1}">×</button></td></tr>`)}</tbody></table>`;
const tsena = (v) => {
  const p = $('.stapki')?.elements.plan?.value ?? 'mesechen', bezDds = usloviya.dds === null, c = smetka({ ...usloviya, dds: usloviya.dds ?? 0 }, v, p, Math.max(1, popalneni().length));
  return c ? `${format(c.obshto)} ${PLANOVE[p].na}${bezDds ? ', без ДДС' : ''}` : 'цената ще се обяви преди първото плащане';
};

// В приложението за телефон цени и планове не се показват: започва се с основния, а се сменя от сайта.
const vPrilozhenie = /\bBulVhod\//.test(navigator.userAgent);
function risuvay() {
  $('#main').innerHTML = parche(h`<div class="marka-karta zaglavna"><p><a href="/profil/" style="color:#fff">Към профила</a></p><h1>Регистрирайте етажна собственост</h1></div>
  <p>Входът тръгва веднага, с ${usloviya.probniDni} дни пробен период. Пригответе протокола от избора Ви, списъка с идеалните части и парите в касата и по сметките.</p>
  <form class="stapki" data-f="registratsiya">
  ${kadastar.sektsiya()}
  <section class="karta"><h2>1. Сградата</h2><div class="poleta">${pole('ime', 'Име', { primer: 'ул. „Примерна“ 5, вх. Б', belezhka: 'По него съседите намират входа.' })}${pole('adres', 'Пълен адрес', { primer: 'гр. Примерград, ул. „Примерна“ 5, вх. Б' })}</div>
    <div class="poleta">${pole('identifikator', 'Идентификатор в кадастъра (по желание)', { po: true, primer: '00000.1234.567.2' })}${pole('eik', 'БУЛСТАТ на етажната собственост (ако има)', { po: true })}</div></section>
  <section class="karta"><h2>2. Обектите</h2><p id="otKadastar"></p><p>Апартаменти, магазини, ателиета и гаражи с идеални части. Може да копирате колоните от Excel и да ги поставите в първото поле.</p>
    <div class="obekti scroll" id="obekti">${tablitsa()}</div><p id="sbor" class="sbor" aria-live="polite"></p>
    <div class="redove"><label for="r-broy">Още редове<input id="r-broy" type="number" min="1" max="200" value="5"></label><button type="button" class="vtori" data-a="oshte">Добавете</button></div></section>
  <section class="karta"><h2>3. Кой управлява</h2><p class="s">Данните са от протокола на общото събрание. Касиера и контрольора въвеждате после, от „Избор и мандат“. Без касиер не се приемат плащания.</p>
    <div class="poleta"><label for="r-vid">Избран е<select id="r-vid" name="vid" data-c="vid">${opts(Object.entries(VIDOVE.upravlenie), 'upravitel')}</select></label><label for="r-broyChl" id="broyChl" hidden>Брой членове<select id="r-broyChl" data-c="broy">${opts(['3', '5', '7', '9'].map((n) => [n, n]), '3')}</select></label>
    <span id="registar" hidden>${pole('registar', '№ в регистъра на професионалните управители', { po: true })}</span></div>
    <div class="poleta">${pole('sabranie', 'Общо събрание на', { tip: 'date' })}${pole('protokol', 'Протокол №')}${pole('ot', 'Мандат от', { tip: 'date' })}${pole('do', 'Мандат до', { tip: 'date', belezhka: 'Най-много две години.' })}${pole('predstaveni', 'Представени, % от всички', { pari: true })}${pole('za', 'Гласували „за“, % от всички', { pari: true })}</div>
    <div id="chlenove">${chlen(0)}</div></section>
  <section class="karta"><h2>4. Таксите</h2><div class="poleta"><label for="r-nachin">Поддържането се дели<select id="r-nachin" name="nachin" data-c="nachin">${opts(Object.entries(NACHINI).map(([k, x]) => [k, x.ime]), 'litsa')}</select><small id="osnovanie">${NACHINI.litsa.osnovanie}</small></label>
    ${pole('remont', 'Ремонт и обновяване, общо на месец, €', { pari: true, belezhka: 'Дели се по идеални части.' })}${pole('zaplata', `Минимална заплата за ${godina} г., €`, { pari: true, st: godina === '2026' ? '620,20' : '', belezhka: 'От нея се смята най-малката вноска за ремонт.' })}${pole('padezhDen', 'Плаща се до, ден от месеца', { tip: 'number', st: '15' })}
    <label for="r-mnozhitel">Дейност с посетители плаща<select id="r-mnozhitel" name="mnozhitel">${opts([['3', '3 пъти'], ['4', '4 пъти'], ['5', '5 пъти']], '3')}</select><small>чл. 51, ал. 5</small></label></div>
    <h3 style="margin:8px 0 0">Месечен бюджет за поддържане, €</h3><div class="poleta">${BYUDZHET.map((k) => pole(`b-${k}`, VID_RAZHOD[k].replace(/^Разходи за /, '').replace(/^./, (c) => c.toUpperCase()), { pari: true, po: true, primer: '0,00' }))}</div></section>
  <section class="karta"><h2>5. Парите днес</h2><p class="s">Колко има в деня на регистрацията. Празно поле е нула.</p><div class="poleta">${pole('s-poddrazhka-kasa', 'В брой, за поддържане, €', { pari: true, po: true })}${pole('s-remont-kasa', 'В брой, за ремонт, €', { pari: true, po: true })}${pole('s-poddrazhka-smetka_poddrazhka', 'По сметката за поддържане, €', { pari: true, po: true })}${pole('s-remont-smetka_remont', 'По сметката за ремонт, €', { pari: true, po: true })}</div></section>
  <section class="karta" ${vPrilozhenie && 'hidden'}><h2>6. Абонамент</h2><label for="r-plan">Плащане<select id="r-plan" name="plan" data-c="plan">${opts(Object.entries(PLANOVE).filter(([k]) => k === 'mesechen' || usloviya.godishni).map(([k, p]) => [k, p.ime]), 'mesechen')}</select></label>
    <fieldset>${Object.entries(NIVA).map(([k, p]) => h`<label class="izbor"><input type="radio" name="nivo" value="${k}" ${k === 'osnoven' ? 'checked' : ''}><span><b>${p.ime}</b>, <span data-tsena="${k}"></span><br><span class="s">${p.za}</span></span></label>`)}</fieldset>
    <p class="s">През пробния период не се плаща и са отключени всички функции. Планът се сменя по всяко време. Ако след него няма плащане, още ${usloviya.gratisniDni} дни всичко работи, после касата остава само за четене.</p></section>
  <section class="karta"><h2>${vPrilozhenie ? '6' : '7'}. Потвърдете от името на входа</h2>
    <label class="izbor potvardi"><input type="checkbox" name="saglasen" required><span>Общото събрание ме избра да управлявам този вход и данните са верни.</span></label>
    <label class="izbor potvardi"><input type="checkbox" name="usloviya" required><span>Приемам <a href="${adresNa('usloviya')}" target="_blank" rel="noopener">условията за ползване</a> от името на етажната собственост.</span></label>
    <label class="izbor potvardi"><input type="checkbox" name="dogovor" required><span>Приемам <a href="${adresNa('dogovor')}" target="_blank" rel="noopener">договора за обработване на лични данни</a>. БУЛАДМИН пази данните на входа по указания на етажната собственост.</span></label>
    <p class="s">Записват се версията, датата и кой е приел. При нова версия питаме отново при влизане.</p></section>
  <p class="greshka" role="alert"></p><div class="butoni"><button>Регистрирайте входа</button></div></form>`);
  savet = 0;
  sboruvay();
}
const chislo = (x) => Number(String(x ?? '').replace(/\s|%/g, '').replace(',', '.')) || 0;
const popalneni = () => redove.filter((r) => String(r.ime ?? '').trim());
function sboruvay() {
  const o = popalneni(), n = Math.round(o.reduce((a, r) => a + chislo(r.idealni), 0) * 1000) / 1000;
  $('#sbor').textContent = o.length ? `${o.length} ${o.length === 1 ? 'обект' : 'обекта'}, общо ${String(n).replace('.', ',')}% идеални части.${Math.abs(n - 100) > 0.05 ? ' Сборът обикновено е 100%.' : ''}` : '';
  for (const el of document.querySelectorAll('[data-tsena]')) el.textContent = tsena(el.dataset.tsena);
}
const risuvayObekti = () => { $('#obekti').innerHTML = parche(tablitsa()); sboruvay(); };
function risuvayChlenove(broy) { const f = forma(); savet = broy; $('#chlenove').innerHTML = parche(Array.from({ length: broy || 1 }, (_, i) => chlen(i))); vazstanovi(f); }

// ---- черновата е само в този раздел и се маха след регистрацията
const forma = () => Object.fromEntries(new FormData($('.stapki')));
const zapazi = () => { clearTimeout(sled); sled = setTimeout(() => sessionStorage.setItem(CHERNOVA, JSON.stringify({ f: forma(), redove, savet })), 400); };
function vazstanovi(f) { for (const [k, x] of Object.entries(f)) { const p = $('.stapki').elements[k]; if (p && p.type !== 'checkbox' && k !== 'plan') p.value = x; } }
function smeniVid(vid) { $('#broyChl').hidden = vid !== 'savet'; $('#registar').hidden = vid !== 'profesionalen'; $('#r-registar').required = vid === 'profesionalen'; risuvayChlenove(vid === 'savet' ? Number($('#r-broyChl').value) : 0); }

function danni(f) {
  const obekti = popalneni().map((r, i) => {
    const etazh = String(r.etazh ?? '').trim();
    if (etazh && !/^-?\d{1,2}$/.test(etazh)) throw new Error(`${r.ime}: етажът е число. За партер напишете 0.`);
    if (!etazh) throw new Error(`${r.ime}: въведете етаж. За партер напишете 0.`);
    return { id: String(i + 1), ime: r.ime.trim(), etazh: Number(etazh), plosht: r.plosht ?? '', idealni: String(r.idealni ?? '').trim(), lica: chislo(r.lica), deca: chislo(r.deca), zhivotni: chislo(r.zhivotni),
      ...(r.identifikator?.startsWith(`${f.identifikator.trim()}.`) && { identifikator: r.identifikator, prednaznachenie: r.prednaznachenie, iztochnik: r.iztochnik }) };
  });
  if (!obekti.length) throw new Error('Въведете поне един обект.');
  const dalgove = popalneni().flatMap((r, i) => [['poddrazhka', r.dalg], ['remont', r.dalgR]].filter(([, x]) => chislo(x) > 0).map(([fond, suma]) => ({ obekt: String(i + 1), fond, suma })));
  const byudzhet = BYUDZHET.filter((k) => chislo(f[`b-${k}`]) > 0).map((k) => ({ vid: k, suma: f[`b-${k}`], ...(ZA_ZHIVOTNI.includes(k) && { zhivotni: true }) }));
  if (!byudzhet.length) throw new Error('Въведете поне една сума в месечния бюджет.');
  return {
    es: { ime: f.ime.trim(), adres: f.adres.trim(), identifikator: f.identifikator.trim() }, obekti,
    nastroyki: { nachin: f.nachin, mnozhitel: Number(f.mnozhitel), padezhDen: Number(f.padezhDen), remont: f.remont, byudzhet, zaplati: [{ ot: `${godina}-01`, suma: f.zaplata }] },
    salda: Object.keys(f).filter((k) => k.startsWith('s-') && chislo(f[k]) > 0).map((k) => { const [, fond, myasto] = k.split('-'); return { fond, myasto, suma: f[k] }; }),
    zadalzheniya: dalgove,
    izbori: [{ organ: 'upravlenie', vid: f.vid, sabranie: f.sabranie, ot: f.ot, do: f.do, protokol: f.protokol, predstaveni: chislo(f.predstaveni), za: chislo(f.za), registar: f.registar,
      chlenove: Array.from({ length: savet || 1 }, (_, i) => ({ ime: f[`c-ime-${i}`], telefon: f[`c-tel-${i}`], imeyl: i ? f[`c-imeyl-${i}`] : az.imeyl, predsedatel: Boolean(savet) && i === 0 })) }],
  };
}

function popalni() {
  const x = kadastar.izbranoto();
  if (!x) return;
  const sloji = () => {
    for (const k of ['ime', 'adres', 'identifikator']) $('.stapki').elements[k].value = x[k];
    redove = x.redove;
    risuvayObekti();
    $('#otKadastar').textContent = ['От кадастъра са попълнени имената, етажите и площите. Идеалните части и живеещите ги няма там: въведете ги Вие. Сверете и етажите, защото в кадастъра партерът често е етаж 1.', x.poKontur && `При ${x.poKontur} от обектите няма площ по документ и е дадена площта на контура. Сверете я с нотариалния акт.`, x.bezNomer && `${x.bezNomer} апартамента са без номер. „Обект 5“ е номер в кадастъра, а не на вратата: поправете имената.`].filter(Boolean).join(' ');
    zapazi();
    $('.stapki').elements.ime.focus();
  };
  if (!popalneni().length) return sloji();
  pitay('Заменете обектите', h`<p>Въведените досега ${popalneni().length} реда ще се заменят с ${x.redove.length} обекта от кадастъра.</p>`, 'Заменете ги', async () => { sloji(); });
}

svarzhi({
  risuvay: () => {},
  deystviya: {
    tarsi: kadastar.tarsi, sgrada: kadastar.izberi, popalni,
    oshte: () => { redove.push(...Array.from({ length: Math.min(200, Math.max(1, Number($('#r-broy').value) || 1)) }, () => ({}))); risuvayObekti(); zapazi(); },
    maha: (i) => { redove.splice(Number(i), 1); if (!redove.length) redove.push({}); risuvayObekti(); zapazi(); },
  },
  formi: {
    registratsiya: async (f) => {
      const r = await prati('registratsiya', { danni: danni(f), plan: f.plan, nivo: f.nivo, eik: f.eik, saglasen: f.saglasen === 'on', usloviya: f.usloviya === 'on', dogovor: f.dogovor === 'on' });
      clearTimeout(sled);
      sessionStorage.removeItem(CHERNOVA);
      $('#main').innerHTML = parche(h`<div class="marka-karta zaglavna"><h1>Входът е регистриран</h1></div><p style="margin-top:20px">${r.ime} работи в пробен период до ${pokazhiData(r.probenDo)} Всичко, което запишете оттук нататък, остава.</p>
      <section class="karta" style="margin-top:20px"><h2>Какво следва</h2><p>Изберете касиер от „Избор и мандат“, за да се приемат плащания. После поканете собствениците: един по един или от списък.</p><div class="butoni"><a class="kopche" href="/portal/?v=${r.id}#hora">Поканете собствениците</a><a class="kopche vtori" href="/portal/?v=${r.id}#organi">Въведете касиер</a></div></section>`);
      scrollTo(0, 0);
    },
  },
});
document.addEventListener('input', (e) => {
  if (e.target.dataset.o) { const [i, j] = e.target.dataset.o.split('|'); redove[i][KOLONI[j][0]] = e.target.value; sboruvay(); }
  if (e.target.id === 'r-ot' && e.target.value) $('#r-do').value = nayKasenKray(e.target.value);
  if (e.target.closest('.stapki')) zapazi();
});
// Enter в търсенето търси, а не праща регистрацията.
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ['k-mesto', 'k-q'].includes(e.target.id)) { e.preventDefault(); $('[data-a="tarsi"]').click(); } });
document.addEventListener('change', (e) => {
  const c = e.target.dataset.c;
  if (c === 'vid') smeniVid(e.target.value);
  if (c === 'broy') risuvayChlenove(Number(e.target.value));
  if (c === 'plan') sboruvay();
  if (c === 'nachin') $('#osnovanie').textContent = NACHINI[e.target.value].osnovanie;
});
document.addEventListener('paste', (e) => {
  const o = e.target.dataset?.o, t = e.clipboardData.getData('text');
  if (!o || !/[\t\n]/.test(t.trimEnd())) return;
  e.preventDefault();
  const [i, j] = o.split('|').map(Number);
  t.trimEnd().split(/\r?\n/).slice(0, 500).forEach((red, a) => red.split('\t').slice(0, KOLONI.length - j).forEach((x, b) => { const r = (redove[i + a] ??= {}); if (j + b === 0 && r.ime !== x.trim()) for (const k of ['identifikator', 'prednaznachenie', 'iztochnik']) delete r[k]; r[KOLONI[j + b][0]] = x.trim(); }));
  risuvayObekti();
  zapazi();
});
try {
  [az, usloviya] = [await koySam(), await cheti('usloviya')];
  koyE(az, h`<a href="/profil/">Профил</a>`);
  izhod($('#izlez'));
  if (!az.registratsiya) throw new Error('Регистрацията на нови входове ще отвори скоро.');
  await kadastar.zaredi();
  const c = JSON.parse(sessionStorage.getItem(CHERNOVA) ?? 'null');
  if (c) redove = c.redove;
  risuvay();
  if (c) { vazstanovi(c.f); if (c.savet) $('#r-broyChl').value = String(c.savet); smeniVid(c.f.vid); vazstanovi(c.f); $('#osnovanie').textContent = NACHINI[c.f.nachin].osnovanie; }
} catch (g) { neTragna(g); }
