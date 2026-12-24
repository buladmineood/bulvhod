import { Html, parche, h, $, znak, opts } from '../kasa/src/html.js';
import { svaliList } from '../kasa/src/svali.js';
import { format } from '../kasa/src/pari.js';
import { dnesVSofia, pokazhiData } from '../kasa/src/dati.js';
import { pokazhiProcent } from '../kasa/src/taksi.js';
import { cheti, prati, zapishi as naSarvara, lenta, kamVlizane, neTragna, chakat } from '../obshto/api.js';
import { moiteObekti, upravlenieto, knigata, horaV, Greshka } from './src/portal.js';
import { moga, POMOSHTNIK } from './src/prava.js';
import { segashni, spisak as horata } from './src/dostap.js';
import { ORGANI, VIDOVE, STAPKI, posledenIzbor, imeOrgan, dlazhnost, mandat, nayKasenKray, vpisvane, vazmozhniStapki, danniZaObshtinata, predavane } from './src/organi.js';
import { POVODI } from './src/deklaratsii.js';
import { razglobi } from './src/kais.js';
import { sastoyanie } from '../kasa/src/dnevnik.js';
import * as tabla from './tabla.js';
import * as dostapat from './hora.js';

const LOGO = new URL('../brand/logos/bulvhod-logo-color.svg', import.meta.url).href;

// ---- състояние на екрана
// `s` е само частта, която сървърът е решил, че този човек може да види (src/izgled.js).
let s, vnoskata, dalgove, broyki, pat, pari, vKasata, zayavki = [], kasata = null, primer = false, kam = null;
let sastoyaniya = null; // профилите на хората: активен, поканен, последен вход
let kad = null, kartata = null; // сградата в кадастъра и картата ѝ
const v = { ekran: null, koy: null, obekt: null, chernova: null, chovek: null, grupa: 'vsichki' };
let sled = null;

const dnes = () => dnesVSofia();
const vnoska = () => vnoskata;
const moga_ = (d) => moga(s, v.koy, d, { dnes: dnes() });
const kvm = (x) => `${String(x).replace('.', ',')} м²`;
const procent = (x) => String(x / 1000).replace('.', ',');
const obekt = (id) => s.obekti.find((o) => o.id === id);
const imamObekt = () => moiteObekti(s, v.koy, dnes()).length > 0;
const EKRANI = {
  tablo: ['Табло', () => Boolean(vKasata)],
  hora: ['Хора и достъп', () => moga_('hora.kani')],
  vhod: ['Моят вход', () => !vKasata || imamObekt()],
  moite: ['Моите обекти', imamObekt],
  razhodi: ['Разходи', () => !vKasata || imamObekt()],
  otcheti: ['Отчети', () => !vKasata || imamObekt()],
  kontakti: ['Кой управлява', () => moga_('organi.vizh')],
  organi: ['Избор и мандат', () => moga_('organi.zapishi')],
  obshtina: ['Община', () => moga_('organi.zapishi')],
  kniga: ['Декларации', () => moga_('kniga.vizh')],
  obekti: ['Обекти', () => moga_('obekti.promeni')],
};
function priemi(x) {
  if (x.bezDostap) { location.assign('/profil/'); return; } // току-що е предал управлението и няма обект тук
  ({ s, vnoska: vnoskata, dalgove, broy: broyki, pari, vKasata } = x);
  v.koy = x.koy;
  chakat(x.chakat);
}
async function zapishi(k, oshte) { priemi(await naSarvara(`${pat}/portal`, k, oshte)); }

// ---- за собственика
function moite() {
  if (v.obekt) return deklaratsiyaForma();
  const moi = moiteObekti(s, v.koy, dnes());
  const karta = (o) => {
    const suma = dalgove[o.id];
    const p = o.deklaratsii.at(-1);
    return h`<section class="karta"><div><h2>${o.ime}</h2><p class="s">${o.etazh ? `Етаж ${o.etazh}` : 'Партер'}. ${o.rolya === 'polzvatel' ? 'Ползвател' : 'Собственик'} от ${pokazhiData(o.ot)}</p></div>
    <dl class="kade"><div><dt>Идеални части</dt><dd>${pokazhiProcent(o.idealni)}</dd></div><div><dt>Площ</dt><dd>${kvm(o.plosht)}</dd></div><div><dt>Задължения към входа</dt><dd>${format(suma)}</dd></div></dl>
    <div><h3 style="margin-top:0">Декларация за книгата</h3>${znak(o.deklaratsiya.st, o.deklaratsiya.tekst)}</div>
    <div class="butoni">${p?.st !== 'podadena' && h`<button type="button" data-a="popalni" data-id="${o.id}">${!p ? 'Попълнете декларация' : p.st === 'varnata' ? 'Поправете декларацията' : 'Подайте промяна'}</button>`}${p && h`<button type="button" class="vtori" data-a="vizh" data-id="${p.id}">Вижте подадената</button>`}</div></section>`;
  };
  return h`<h1>${moi.length === 1 ? 'Вашият обект' : `Вашите ${moi.length} обекта`}</h1><p class="s">Виждате само обектите, за които домоуправителят Ви е дал достъп.</p><div class="apartamenti">${moi.map(karta)}</div>`;
}

const REDOVE = {
  sasobstvenitsi: { ime: 'съсобственик', poleta: [['ime', 'Три имена или фирма']] },
  domakinstvo: { ime: 'човек', poleta: [['ime', 'Три имена']] },
  otsastvie: { ime: 'отсъствие', poleta: [['koy', 'Кой'], ['ot', 'От', 'date'], ['do', 'До', 'date']] },
  obitateli: { ime: 'обитател', poleta: [['ime', 'Три имена или фирма'], ['domakinstvo', 'Живеят с него (имена, със запетая)'], ['ot', 'Живее от', 'date'], ['do', 'До (ако се е изнесъл)', 'date']] },
  zhivotni: { ime: 'животно', poleta: [['vid', 'Вид'], ['broy', 'Брой', 'number'], ['pasport', 'Паспорт № (за куче)']] },
};
/** Нова декларация започва от последната подадена; без такава от данните за обекта. */
function novaChernova(o) {
  const p = o.deklaratsii.at(-1)?.danni;
  const az = s.hora.find((x) => x.id === v.koy);
  const chisla = (x) => String(x).replace('.', ',');
  if (!p) return { povod: 'pridobivane', vid: 'chovek', ime: az.ime, imeyl: az.imeyl, ot: o.ot, zhivee: true, plosht: chisla(o.plosht), prednaznachenie: o.prednaznachenie, idealni: procent(o.idealni), sasobstvenitsi: [], domakinstvo: [], otsastvie: [], obitateli: [], zhivotni: [], deca: 0 };
  return { ...structuredClone(p), povod: o.deklaratsii.at(-1).st === 'varnata' ? p.povod : 'promyana', vid: p.podatel.vid, ime: p.podatel.ime, eik: p.podatel.eik, plosht: chisla(p.plosht), idealni: procent(p.idealni) };
}
function redove(k) {
  const { ime, poleta } = REDOVE[k];
  return h`${v.chernova[k].map((r, i) => h`<div class="red-pole">${poleta.map(([p, t, tip]) => h`<label for="${k}-${i}-${p}">${t}<input id="${k}-${i}-${p}" name="${k}|${i}|${p}" type="${tip ?? 'text'}" ${tip === 'number' ? new Html('min="1" max="99"') : ''} value="${r[p] ?? ''}" autocomplete="off"></label>`)}<button type="button" class="vtori" data-a="mahni" data-id="${k}|${i}" aria-label="Махнете ${ime} ${i + 1}">Махнете</button></div>`)}
  <div><button type="button" class="link" data-a="dobavi" data-id="${k}">Добавете ${ime}</button></div>`;
}
function deklaratsiyaForma() {
  const o = moiteObekti(s, v.koy, dnes()).find((x) => x.id === v.obekt);
  const c = v.chernova;
  const polzvatel = o.rolya === 'polzvatel';
  return h`<button type="button" class="link" data-a="nazad">Към обектите</button><h1>Декларация за ${o.ime}</h1>
  <p class="s">За книгата на етажната собственост, по чл. 7, ал. 3 ЗУЕС. Подава се до 15 дни от придобиването, отдаването под наем или промяната.</p>
  <form class="dalga" data-f="deklaratsiya">
    <label for="k-povod">Защо я подавате<select id="k-povod" name="povod">${opts(Object.entries(POVODI), c.povod)}</select></label>
    <fieldset class="chast"><legend>Обектът</legend><div class="poleta">
      <label for="k-pl">Застроена площ, м²<input id="k-pl" name="plosht" inputmode="decimal" value="${c.plosht}" required></label>
      <label for="k-pr">Предназначение<input id="k-pr" name="prednaznachenie" value="${c.prednaznachenie}" required></label>
      <label for="k-id">Идеални части, %<input id="k-id" name="idealni" inputmode="decimal" value="${c.idealni}" required></label></div>
      <p class="s">Както са в документа Ви за собственост.</p></fieldset>
    <fieldset class="chast"><legend>${polzvatel ? 'Ползвател' : 'Собственик'}</legend><div class="poleta">
      <label for="k-vid">Подавате като<select id="k-vid" name="vid" data-c="vid">${opts([['chovek', 'Човек'], ['firma', 'Фирма']], c.vid)}</select></label>
      <label for="k-ime">${c.vid === 'firma' ? 'Наименование' : 'Три имена'}<input id="k-ime" name="ime" value="${c.ime}" required></label>
      ${c.vid === 'firma' && h`<label for="k-eik">ЕИК или БУЛСТАТ<input id="k-eik" name="eik" inputmode="numeric" value="${c.eik ?? ''}" required></label>`}
      <label for="k-ot">Ползвате обекта от<input type="date" id="k-ot" name="ot" value="${c.ot}" required></label>
      <label for="k-im">Имейл за уведомяване <small>(ако имате)</small><input type="email" id="k-im" name="imeyl" value="${c.imeyl ?? ''}"></label></div>
      ${c.vid !== 'firma' && h`<label class="izbor"><input type="checkbox" name="zhivee" ${c.zhivee ? 'checked' : ''}>Живея в този обект</label>`}
      ${!polzvatel && redove('sasobstvenitsi')}
      ${polzvatel && h`<label for="k-prava">Какво сте уговорили със собственика за общите части<textarea id="k-prava" name="prava" rows="2">${c.prava ?? ''}</textarea><small>Например кой плаща таксите. Не пишете ЕГН, номер на документ или здравни данни.</small></label>`}</fieldset>
    <fieldset class="chast"><legend>Живеят с Вас</legend><p class="s">Членовете на домакинството, без Вас.</p>${redove('domakinstvo')}</fieldset>
    <fieldset class="chast"><legend>Обитатели</legend><p class="s">Наематели и други хора, които живеят тук самостоятелно повече от 30 дни.</p>${redove('obitateli')}</fieldset>
    <fieldset class="chast"><legend>Кога обектът не се ползва</legend><p class="s">Периодите се виждат само от управителния съвет и контрольора.</p>${redove('otsastvie')}</fieldset>
    <fieldset class="chast"><legend>Животни, които се извеждат</legend>${redove('zhivotni')}</fieldset>
    <fieldset class="chast"><legend>За таксата</legend><label for="k-deca">Колко от вписаните са деца под 6 години<input id="k-deca" name="deca" type="number" min="0" max="20" value="${c.deca}"></label><p class="s">Не се вписва в книгата. За деца под 6 години не се плаща поддържане (чл. 51, ал. 2).</p></fieldset>
    <label class="izbor"><input type="checkbox" name="verno" required>Данните са верни</label>
    <p class="s">Подаването е задължение по закон, затова не искаме съгласие. Декларацията виждат Вие, управителният съвет, контрольорът и органите по чл. 7, ал. 4 ЗУЕС.</p>
    <p class="greshka" role="alert"></p><div class="butoni"><button>Подайте декларацията</button><button type="button" class="vtori" data-a="nazad">Откажете се</button></div></form>`;
}
/** Попълненото във формата, заедно с редовете „списък|номер|поле“. */
function chetiForma(form) {
  const d = { sasobstvenitsi: [], domakinstvo: [], otsastvie: [], obitateli: [], zhivotni: [], zhivee: false, verno: false };
  for (const [k, x] of new FormData(form)) {
    const [spisak, i, pole] = k.split('|');
    if (pole) (d[spisak][i] ??= {})[pole] = x; else d[k] = x;
  }
  return d;
}

function kontakti() {
  const u = upravlenieto(s, v.koy, dnes(), vnoska());
  return h`<h1>Кой управлява входа</h1>${u.vpisano ? znak('ok', `Вписано в регистъра на етажната собственост с код ${u.kod}`) : znak('chaka', 'Последните промени още не са вписани в общинския регистър')}
  <div class="dve">${u.organi.map((o) => h`<section class="karta"><h2>${o.organ}</h2><p class="s">${o.do ? `Мандат от ${pokazhiData(o.ot)} до ${pokazhiData(o.do)}` : `От ${pokazhiData(o.ot)}`}${o.mandat === 'iztekal' && ' Мандатът е изтекъл. Чака се нов избор.'}${o.registar && ` Регистър на професионалните управители: ${o.registar}.`}</p>
  ${o.chlenove.map((c) => h`<div class="chovek"><p><b>${c.ime}</b><br><span class="s">${c.dlazhnost}</span></p><p><a href="tel:${c.telefon.replace(/[^\d+]/g, '')}">${c.telefon}</a>${c.imeyl && h`<br><a href="mailto:${c.imeyl}">${c.imeyl}</a>`}</p></div>`)}</section>`)}</div>`;
}

// ---- за домоуправителя
function organi() {
  const d = dnes();
  return h`<h1>Избор и мандат</h1><p class="s">Нов избор заменя предишния. Правата в платформата преминават към новите хора веднага след записа.</p>
  <div class="dve">${Object.keys(ORGANI).map((organ) => {
    const i = posledenIzbor(s, organ);
    if (!i) return h`<section class="karta"><h2>${ORGANI[organ]}</h2><p>Няма записан избор.</p><button type="button" data-a="izbor" data-id="${organ}">Запишете избор</button></section>`;
    const m = mandat(i, d);
    return h`<section class="karta"><h2>${imeOrgan(i)}</h2>${znak({ deystva: 'ok', skoro: 'chaka', iztekal: 'zle' }[m.st], m.tekst)}
    <p class="s" style="margin-top:8px">${i.protokol}, прието с ${String(i.za).replace('.', ',')}% идеални части.</p>
    ${i.chlenove.map((c, n) => h`<div class="chovek"><p><b>${c.ime}</b><br><span class="s">${dlazhnost(i, c)}</span></p><p>${c.telefon}<br>${c.imeyl || 'Без имейл'}${c.imeyl && !c.pokazhiImeyl && h`<br><span class="s">Имейлът не се вижда от собствениците</span>`}</p><div class="butoni"><button type="button" class="link" data-a="kontakt" data-id="${organ}|${n}">Променете контактите</button></div></div>`)}
    <button type="button" class="vtori" data-a="izbor" data-id="${organ}">Запишете нов избор</button></section>`;
  })}</div>`;
}
const chlenPoleta = (i, savet, organ, c = {}) => h`<fieldset class="chast" data-chlen><legend>${savet ? `Член ${i + 1}` : 'Кой е избран'}</legend><div class="poleta">
  <label for="c-i-${i}">Три имена${!savet && organ === 'upravlenie' && ' или фирма'}<input id="c-i-${i}" name="ime|${i}" list="horata" value="${c.ime ?? ''}" autocomplete="off" required></label>
  <label for="c-t-${i}">Телефон<input id="c-t-${i}" name="telefon|${i}" type="tel" value="${c.telefon ?? ''}" required></label>
  <label for="c-m-${i}">Имейл ${organ !== 'upravlenie' && h`<small>(по желание)</small>`}<input id="c-m-${i}" name="imeyl|${i}" type="email" value="${c.imeyl ?? ''}" ${organ === 'upravlenie' ? 'required' : ''}></label></div>
  ${savet && h`<label class="izbor"><input type="radio" name="predsedatel" value="${i}" ${c.predsedatel ? 'checked' : ''} required>Председател</label>`}
  ${organ !== 'upravlenie' && h`<label class="izbor"><input type="checkbox" name="pokazhi|${i}" ${c.pokazhiImeyl ? 'checked' : ''}>Съгласен е имейлът да се вижда от собствениците</label>`}</fieldset>`;
function izborForma(organ, vid, broy, c = {}) {
  const savet = vid === 'savet';
  const ot = c.ot || dnes();
  return h`<form data-f="izbor" data-organ="${organ}"><h2 id="dz">Нов избор: ${ORGANI[organ].toLowerCase()}</h2>
  <datalist id="horata">${s.hora.map((x) => h`<option value="${x.ime}"></option>`)}</datalist>
  <div class="poleta">${Object.keys(VIDOVE[organ]).length > 1 && h`<label for="i-vid">Избран е<select id="i-vid" name="vid" data-i="1">${opts(Object.entries(VIDOVE[organ]), vid)}</select></label>`}
  ${savet && h`<label for="i-broy">Брой членове<select id="i-broy" name="broy" data-i="1">${opts([3, 5, 7, 9].map((n) => [String(n), String(n)]), String(broy))}</select></label>`}
  <label for="i-s">Общо събрание на<input type="date" id="i-s" name="sabranie" max="${dnes()}" value="${c.sabranie || dnes()}" required></label>
  <label for="i-p">Протокол №<input id="i-p" name="protokol" value="${c.protokol ?? ''}" required></label>
  <label for="i-ot">Мандат от<input type="date" id="i-ot" name="ot" value="${ot}" required></label>
  <label for="i-do">Мандат до ${organ === 'kasier' && h`<small>(по желание)</small>`}<input type="date" id="i-do" name="do" value="${c.do ?? (organ === 'kasier' ? '' : nayKasenKray(ot))}" ${organ === 'kasier' ? '' : 'required'}></label>
  <label for="i-pr">Представени, % от всички<input id="i-pr" name="predstaveni" inputmode="decimal" value="${c.predstaveni ?? ''}" required></label>
  <label for="i-za">Гласували „за“, % от всички<input id="i-za" name="za" inputmode="decimal" value="${c.za ?? ''}" required></label>
  ${vid === 'profesionalen' && h`<label for="i-r">№ в регистъра на професионалните управители<input id="i-r" name="registar" value="${c.registar ?? ''}" required></label>`}</div>
  <p class="s">${organ === 'kasier' ? 'Законът не определя мандат за касиера.' : 'Мандатът е най-много две години.'} Въведете телефона и имейла, които да виждат собствениците.</p>
  ${Array.from({ length: savet ? broy : 1 }, (_, i) => chlenPoleta(i, savet, organ, c.chlenove?.[i]))}
  ${organ !== 'upravlenie' && h`<label class="izbor"><input type="checkbox" name="nesvarzani" ${c.nesvarzani ? 'checked' : ''} required>Избраният не е съпруг, домакинство или близък роднина на член на управлението или контрола (чл. 24, ал. 7)</label>`}
  <p class="greshka" role="alert"></p><div class="butoni"><button>Запишете избора</button><button type="button" class="vtori" data-a="zatvori">Назад</button></div></form>`;
}
function chetiIzbor(form) {
  const f = Object.fromEntries(new FormData(form));
  const organ = form.dataset.organ;
  const chlenove = [...form.querySelectorAll('[data-chlen]')].map((_, i) => ({
    ime: f[`ime|${i}`], telefon: f[`telefon|${i}`], imeyl: f[`imeyl|${i}`], predsedatel: f.predsedatel === String(i), pokazhiImeyl: Boolean(f[`pokazhi|${i}`]),
  }));
  const chislo = (x) => Number(String(x).replace(',', '.').replace('%', ''));
  return { ...f, tip: 'izbor', organ, vid: f.vid ?? Object.keys(VIDOVE[organ])[0], chlenove, predstaveniT: f.predstaveni, zaT: f.za, predstaveni: chislo(f.predstaveni), za: chislo(f.za) };
}

function listObshtina() {
  const d = danniZaObshtinata(s, vnoska());
  return h`<article class="list" id="list"><header><img src="${LOGO}" alt="БулВход"><p>${d.adres}</p></header>
  <h2>Данни за регистъра на етажната собственост</h2><p class="s">По чл. 47е, ал. 1 ЗУЕС. Подава се в общината или района по местонахождение на сградата, заедно с копие от протокола.</p>
  <table><tbody><tr><td>Адрес</td><td>${d.adres}</td></tr><tr><td>Идентификатор на сградата</td><td>${d.identifikator || 'Не е въведен'}</td></tr><tr><td>Брой самостоятелни обекти</td><td>${d.obekti}</td></tr><tr><td>Месечни вноски за фонд „Ремонт и обновяване“</td><td>${format(d.vnoska)} общо, по идеални части</td></tr></tbody></table>
  ${d.organi.map((o) => h`<h3>${o.organ}</h3><p>${o.protokol} ${o.do ? `Мандат от ${pokazhiData(o.ot)} до ${pokazhiData(o.do)}` : `От ${pokazhiData(o.ot)}`}${o.registar && ` Регистър: ${o.registar}.`}</p><table><thead><tr><th>Име</th><th>Длъжност</th><th>Телефон</th><th>Имейл</th></tr></thead><tbody>${o.chlenove.map((c) => h`<tr><td>${c.ime}</td><td>${c.dlazhnost}</td><td>${c.telefon}</td><td>${c.imeyl ?? '–'}</td></tr>`)}</tbody></table>`)}
  <div class="podpisi"><span>Дата</span><span>Председател на управителния съвет (управител)</span></div></article>`;
}
const NOMER = { podadeno: 'Входящ номер от общината', vpisano: 'Код на етажната собственост', ukazanie: 'Номер на писмото', otkaz: 'Номер на отказа' };
function obshtina() {
  const x = vpisvane(s, vnoska());
  const pred = predavane(s);
  const mozhe = vazmozhniStapki(s);
  const st = mozhe.includes(v.stapka) ? v.stapka : mozhe[0];
  return h`<h1>Вписване в общината</h1>${znak({ vpisano: 'ok', chaka: 'chaka' }[x.st] ?? 'zle', x.tekst)}
  ${x.st === 'nyama' && h`<p class="s">Един месец е по указанието на район „Надежда“ в София. Законът задължава управителя да уведоми общината, но не посочва срок. Проверете при Вашата община.</p>`}
  ${pred && h`<div class="vnimanie"><span>Предишното управление предава документите и парите с протокол до ${pokazhiData(pred)} (чл. 23, ал. 7).</span></div>`}
  <div class="dve"><section class="karta"><h2>Запишете стъпка</h2><form data-f="obshtina"><div class="poleta">
    <label for="o-st">Какво стана<select id="o-st" name="stapka" data-c="stapka">${opts(mozhe.map((k) => [k, STAPKI[k]]), st)}</select></label>
    <label for="o-d">Дата<input type="date" id="o-d" name="data" value="${dnes()}" max="${dnes()}" required></label></div>
    <label for="o-n">${NOMER[st]}<input id="o-n" name="nomer" ${['podadeno', 'vpisano'].includes(st) ? 'required' : ''}></label>
    ${['ukazanie', 'otkaz'].includes(st) && h`<label for="o-b">Какво пише общината<textarea id="o-b" name="belezhka" rows="2" required></textarea></label>`}
    <p class="greshka" role="alert"></p><button>Запишете</button></form>
    <p class="s" style="margin-top:12px">БулВход подготвя данните и следи сроковете. Подаването става от Вас, на гише или по реда на общината.</p></section>
  <section class="karta"><h2>Досега</h2>${s.obshtina.length ? h`<table><tbody>${[...s.obshtina].reverse().map((z) => h`<tr><td>${pokazhiData(z.data)}</td><td>${STAPKI[z.stapka]}${z.nomer && `, № ${z.nomer}`}${z.belezhka && h`<br><span class="s">${z.belezhka}</span>`}</td></tr>`)}</tbody></table>` : h`<p>Няма записани стъпки.</p>`}</section></div>
  <div class="butoni" style="margin:28px 0 12px"><button type="button" class="vtori" data-a="svaliObshtina">Свалете PDF</button></div>${listObshtina()}`;
}

function kniga() {
  const red = { zle: 0, chaka: 1, ok: 2 };
  const vs = knigata(s, v.koy, dnes()).sort((a, b) => red[a.st] - red[b.st]);
  const chakat = vs.filter((x) => x.deklaratsii.at(-1)?.st === 'podadena').length;
  const vpisva = moga_('deklaratsiya.vpishi');
  return h`<h1>${chakat ? `${chakat === 1 ? '1 декларация чака' : `${chakat} декларации чакат`} вписване` : 'Няма чакащи декларации'}</h1><p class="s">Книгата съдържа лични данни. Достъп имат управителният съвет и контролът (чл. 7, ал. 4 ЗУЕС).${!vpisva && ' Вписва само председателят или управителят.'}</p>
  <section class="karta" style="margin-top:20px"><table class="karti"><thead><tr><th>Обект</th><th>Кой</th><th>Състояние</th><th></th></tr></thead><tbody>${vs.map((x) => { const p = x.deklaratsii.at(-1); return h`<tr><td data-l="Обект">${x.obekt.ime}</td><td data-l="Кой">${x.chovek.ime}<br>${x.vrazka.rolya === 'polzvatel' ? 'ползвател' : 'собственик'}</td><td data-l="Състояние">${znak(x.st, x.tekst)}</td><td>${p && h`<button type="button" class="${p.st === 'podadena' && vpisva ? '' : 'vtori'}" data-a="vizh" data-id="${p.id}">${p.st === 'podadena' && vpisva ? 'Прегледайте' : 'Вижте'}</button>`}</td></tr>`; })}</tbody></table></section>`;
}
/** Листът следва реда и полетата на утвърдения образец. */
function listDeklaratsiya(d) {
  const o = obekt(d.obekt), x = d.danni;
  const litse = x.podatel.ime + (x.podatel.eik && `, ЕИК ${x.podatel.eik}`);
  const domakinstvo = x.domakinstvo.map((r) => r.ime).join(', ') || '–';
  const ots = x.otsastvie.map((r) => `${r.koy}: ${pokazhiData(r.ot)} до ${pokazhiData(r.do)}`).join('; ');
  const tabl = (glava, redove) => h`<table><thead><tr>${glava.map((t) => h`<th>${t}</th>`)}</tr></thead><tbody>${redove.length ? redove.map((r) => h`<tr>${r.map((t) => h`<td>${t}</td>`)}</tr>`) : h`<tr><td colspan="${glava.length}">Няма</td></tr>`}</tbody></table>`;
  return h`<article class="list" id="dz"><header><img src="${LOGO}" alt="БулВход"><p>${s.es.adres}</p></header>
  <h2>Декларация за вписване в книгата на етажната собственост</h2><p class="s">По чл. 7, ал. 3 ЗУЕС и образеца, утвърден със Заповед № РД-02-14-1294 от 1 декември 2023 г. на министъра на регионалното развитие и благоустройството. Подадена на ${pokazhiData(d.data)} ${POVODI[x.povod]}.</p>
  <table><tbody><tr><td>1. Местонахождение</td><td>${o.etazh ? `етаж ${o.etazh}` : 'партер'}, ${o.ime}</td></tr><tr><td>2. Застроена площ</td><td>${kvm(x.plosht)}</td></tr><tr><td>3. Предназначение</td><td>${x.prednaznachenie}</td></tr><tr><td>4. Идеални части</td><td>${pokazhiProcent(x.idealni)}</td></tr></tbody></table>
  <h3>I. Собственик</h3>${tabl(['Име', 'Домакинство', 'Ползва от', 'Имейл и време без ползване'], x.rolya === 'sobstvenik' ? [[litse, domakinstvo, pokazhiData(x.ot), [x.imeyl, ots, x.zhivee ? '' : 'не живее в обекта'].filter(Boolean).join('; ') || '–'], ...x.sasobstvenitsi.map((r) => [r.ime, '', '', ''])] : [])}
  <h3>II. Ползвател</h3>${tabl(['Име', 'Домакинство', 'Ползва от', 'Имейл и време без ползване', 'Права и задължения'], x.rolya === 'polzvatel' ? [[litse, domakinstvo, pokazhiData(x.ot), [x.imeyl, ots].filter(Boolean).join('; ') || '–', x.prava || '–']] : [])}
  <h3>III. Обитатели</h3>${tabl(['Име', 'Домакинство', 'Вписан от', 'Отписан на'], x.obitateli.map((r) => [r.ime, r.domakinstvo || '–', pokazhiData(r.ot), r.do ? pokazhiData(r.do) : '–']))}
  <h3>IV. Животни, които се извеждат</h3>${tabl(['Вид', 'Брой', 'Паспорт № (за куче)'], x.zhivotni.map((r) => [r.vid, String(r.broy), r.pasport || '–']))}
  ${d.st === 'vpisana' && h`<p style="margin-top:14px">Вписана в книгата на ${pokazhiData(d.vpisanaNa)}</p>`}
  <h3>Дата на съставяне: ${pokazhiData(d.data)}</h3>${podpisi([[x.rolya === 'polzvatel' ? 'Ползвател' : 'Собственик', [x.podatel, ...x.sasobstvenitsi].map((r) => r.ime).join(', ')], ['Обитател', x.obitateli.map((r) => r.ime).join(', ')], ['Председател на управителния съвет (управител)', '']])}
  <h3>Промени</h3><table><thead><tr><th>Дата на вписване</th><th>Вписана промяна</th><th>Деклариращ, име и подпис</th><th>Председател (управител), име и подпис</th></tr></thead><tbody><tr class="prazen"><td></td><td></td><td></td><td></td></tr></tbody></table>
  <p class="s">При промяна се попълват само редовете, в които има такава.</p></article>`;
}
const podpisi = (redove) => h`<table><thead><tr><th>Качество</th><th>Три имена</th><th>Подпис</th></tr></thead><tbody>${redove.map(([k, ime]) => h`<tr class="prazen"><td>${k}</td><td>${ime}</td><td></td></tr>`)}</tbody></table>`;
/** Своята декларация вижда подателят, чуждата само който има достъп до книгата. */
function nameriDeklaratsiya(id) {
  const vidimi = [...moiteObekti(s, v.koy, dnes()).flatMap((o) => o.deklaratsii), ...(moga_('kniga.vizh') ? knigata(s, v.koy, dnes()).flatMap((x) => x.deklaratsii) : [])];
  const d = vidimi.find((x) => x.id === Number(id));
  if (!d) throw new Greshka('Нямате достъп до тази декларация.');
  return d;
}

function obekti() {
  const vr = (o) => s.vrazki.filter((x) => x.obekt === o.id && (x.do == null || x.do >= dnes()));
  return h`<h1>${s.obekti.length === 1 ? '1 обект' : `${s.obekti.length} обекта`}</h1><p class="s">Кой има достъп до всеки обект, се променя от <a href="#hora">Хора и достъп</a>.</p>
  <section class="karta" style="margin-top:20px"><h2>Сградата в кадастъра</h2><form data-f="sgrada"><label for="s-id">Идентификатор на сградата<input id="s-id" name="identifikator" value="${s.es.identifikator}" placeholder="00000.1234.567.1" required></label><p class="greshka" role="alert"></p><div><button class="vtori">Запазете</button></div></form>
  <p class="s" id="k-kazva" style="margin-top:12px"></p><div class="karta-myasto" id="k-karta" role="region" aria-label="Карта на сградата" hidden></div></section>
  <section class="karta"><table class="karti"><thead><tr><th>Обект</th><th>Идентификатор и площ</th><th>Хора</th><th></th></tr></thead><tbody>${s.obekti.map((o) => h`<tr><td data-l="Обект">${o.ime}</td><td data-l="Кадастър">${o.identifikator || 'Няма идентификатор'}<br>${kvm(o.plosht)}, ${o.prednaznachenie}</td>
  <td data-l="Хора"><span class="ryadko">${vr(o).length ? vr(o).map((x) => h`<span><a href="#hora/${x.potrebitel}">${s.hora.find((p) => p.id === x.potrebitel).ime}</a>, ${x.rolya === 'polzvatel' ? 'ползвател' : 'собственик'}${x.do ? ` до ${pokazhiData(x.do)}` : ''}</span>`) : 'Никой'}</span></td>
  <td><button type="button" class="link" data-a="obekt" data-id="${o.id}">Поправете данните</button></td></tr>`)}</tbody></table></section>`;
}

// ---- прозорец
function otvori(html, pri = null, shirok = false) { sled = pri; const p = $('#prozorets'); p.classList.toggle('shirok', shirok); p.innerHTML = parche(html); if (!p.open) p.showModal(); }
const zatvori = () => $('#prozorets').close();
const pitay = (zaglavie, tyalo, buton, pri) => otvori(h`<form data-f="prozorets"><h2 id="dz">${zaglavie}</h2>${tyalo}<p class="greshka" role="alert"></p><div class="butoni"><button>${buton}</button><button type="button" class="vtori" data-a="zatvori">Назад</button></div></form>`, pri);
const svali = (el, ime) => svaliList(el, ime).catch(() => kazhi('Файлът не беше свален.'));

const dostapatNa = (id) => horata(s, sastoyaniya, dnes(), Date.now()).find((x) => x.id === id);
const ednakvo = (a, b) => { const x = (t) => String(t).toLowerCase().replace(/апартамент/g, 'ап').replace(/[^\p{L}\d]/gu, ''); return x(a) === x(b); };
const dostapPoleta = (z) => h`<div class="poleta"><label for="d-i">Три имена<input id="d-i" name="ime" value="${z?.ime ?? ''}" required></label><label for="d-e">Имейл за вход<input id="d-e" name="imeyl" type="email" value="${z?.imeyl ?? ''}" ${z ? 'disabled' : ''} required></label><label for="d-r">Качество<select id="d-r" name="rolya">${opts([['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']], z?.rolya)}</select></label><label for="d-o">От дата<input id="d-o" name="ot" type="date" value="${dnes()}" required></label></div><p class="s">Човекът получава писмо. От тази дата тече и 15-дневният срок за декларация. Проверете документа за собственост, преди да дадете достъп.</p>`;
/** Редовете от списъка с покани. Всичко се проверява, преди да тръгне първото писмо. */
function otSpisak(t) {
  return t.split('\n').map((x) => x.trim()).filter(Boolean).map((red) => {
    const [ob, ime, imeyl, rolya = ''] = red.split(/\t|;|,(?=\s)/).map((x) => x.trim());
    const o = s.obekti.find((x) => ednakvo(x.ime, ob ?? '') || x.id === ob);
    if (!o) throw new Error(`Няма обект „${ob}“. Напишете го както е в таблицата.`);
    if (!ime || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(imeyl ?? '')) throw new Error(`Проверете името и имейла в реда „${red}“.`);
    return { red, obekt: o.id, ime, imeyl, rolya: /^(ползвател|наемател)/i.test(rolya) ? 'polzvatel' : 'sobstvenik' };
  });
}
/** Дневникът на касата е само за управлението; сървърът го отказва на останалите. */
async function zarediKasata() { if (vKasata) kasata = sastoyanie((await cheti(`${pat}/kasa`)).dnevnik); }
async function novini() { [{ zayavki }, { sastoyaniya }] = moga_('hora.kani') ? await Promise.all([cheti(`${pat}/zayavki`), cheti(`${pat}/hora`)]) : [{ zayavki: [] }, { sastoyaniya: null }]; }

const DEYSTVIYA = {
  otchet: async (period) => { try { v.otchet = await cheti(`${pat}/otchet?period=${period}`); if (v.ekran === 'otcheti') { risuvay(); $('#list').scrollIntoView({ block: 'nearest' }); } else location.hash = 'otcheti'; } catch (g) { if (g.status === 401) return kamVlizane(); kazhi(g.message); } },
  svaliOtchet: (period) => svali($('#list'), `otchet-${period}`),
  kakSePlashta: () => {
    const k = posledenIzbor(s, 'kasier')?.chlenove[0], u = posledenIzbor(s, 'upravlenie')?.chlenove ?? [];
    const chovek = (c) => h`<p><b>${c.ime}</b><br>${c.telefon}${c.imeyl && h`<br><a href="mailto:${c.imeyl}">${c.imeyl}</a>`}</p>`;
    otvori(h`<h2 id="dz">Как се плаща</h2><p>В брой при касиера срещу квитанция или по сметките на входа. Номерата на сметките дават касиерът и домоуправителят. За основание напишете обекта и месеца.</p>${k && h`<h3>Касиер</h3>${chovek(k)}`}<h3>Управление</h3>${u.map(chovek)}<div class="butoni"><button type="button" data-a="zatvori">Затворете</button></div>`);
  },
  zatvori,
  popalni: (id) => { v.obekt = id; v.chernova = novaChernova(moiteObekti(s, v.koy, dnes()).find((o) => o.id === id)); risuvay(); scrollTo(0, 0); },
  nazad: () => { v.obekt = null; v.chernova = null; risuvay(); scrollTo(0, 0); },
  dobavi: (k) => { zapomni(); v.chernova[k].push({}); risuvay(); $(`[name="${k}|${v.chernova[k].length - 1}|${REDOVE[k].poleta[0][0]}"]`).focus(); },
  mahni: (id) => { const [k, i] = id.split('|'); zapomni(); v.chernova[k].splice(Number(i), 1); risuvay(); $(`[data-a=dobavi][data-id=${k}]`).focus(); },
  vizh: (id) => {
    const d = nameriDeklaratsiya(id);
    const vpisva = d.st === 'podadena' && moga_('deklaratsiya.vpishi');
    const o = obekt(d.obekt), x = d.danni;
    const razliki = [x.idealni !== o.idealni && `идеални части ${pokazhiProcent(x.idealni)}, а при Вас са ${pokazhiProcent(o.idealni)}`, x.plosht !== o.plosht && `площ ${kvm(x.plosht)}, а при Вас е ${kvm(o.plosht)}`].filter(Boolean);
    otvori(h`${listDeklaratsiya(d)}${vpisva && razliki.length > 0 && h`<div class="vnimanie">Декларирано е друго: ${razliki.join('; ')}. Вписването не променя данните на обекта.</div>`}
    <div class="butoni">${vpisva && h`<button type="button" data-a="vpishi" data-id="${d.id}">Впишете в книгата</button><button type="button" class="vtori" data-a="varni" data-id="${d.id}">Върнете за поправка</button>`}<button type="button" class="vtori" data-a="svaliDekl" data-id="${d.id}">Свалете PDF</button><button type="button" class="vtori" data-a="zatvori">Затворете</button></div>`, null, true);
  },
  svaliDekl: (id) => svali($('#prozorets .list'), `deklaratsiya-${id}`),
  svaliObshtina: () => svali($('#list'), 'danni-za-obshtinata'),
  vpishi: (id) => {
    const d = nameriDeklaratsiya(id), n = horaV(s, d.obekt, d.id, dnes()), sega = broyki[d.obekt];
    const pole = (k, t) => h`<label for="n-${k}">${t}<input id="n-${k}" name="${k}" type="number" min="0" max="99" value="${n[k]}" required><small>Сега в касата: ${sega[k]}</small></label>`;
    pitay(`Впишете декларацията за ${obekt(d.obekt).ime}`, h`<p>По тези числа се смятат следващите такси. Вече начислените месеци не се променят.</p><div class="poleta">${pole('lica', 'Живеещи')}${pole('deca', 'От тях под 6 години')}${pole('zhivotni', 'Животни')}</div>`, 'Впишете', async (f) => {
     await zapishi({ tip: 'vpishi', id: d.id, lica: Number(f.lica), deca: Number(f.deca), zhivotni: Number(f.zhivotni) });
      return 'Декларацията е вписана в книгата.';
    });
  },
  varni: (id) => pitay('Върнете за поправка', h`<label for="d-pr">Какво да се поправи<textarea id="d-pr" name="prichina" rows="3" required></textarea><small>Ще го види този, който е подал декларацията.</small></label>`, 'Върнете декларацията', async (f) => { await zapishi({ tip: 'varni', id: Number(id), prichina: f.prichina }); return 'Декларацията е върната за поправка.'; }),
  izbor: (organ) => { const vid = Object.keys(VIDOVE[organ])[0]; otvori(izborForma(organ, vid, 3), null, true); },
  kontakt: (id) => {
    const [organ, n] = id.split('|'), c = posledenIzbor(s, organ).chlenove[n];
    pitay(c.ime, h`<div class="poleta"><label for="d-t">Телефон<input id="d-t" name="telefon" type="tel" value="${c.telefon}" required></label><label for="d-m">Имейл<input id="d-m" name="imeyl" type="email" value="${c.imeyl}" ${organ === 'upravlenie' ? 'required' : ''}></label></div>${organ !== 'upravlenie' && h`<label class="izbor"><input type="checkbox" name="pokazhiImeyl" ${c.pokazhiImeyl ? 'checked' : ''}>Съгласен е имейлът да се вижда от собствениците</label>`}<p class="s">Ако данните са вписани в общината, след промяната се подава ново уведомление.</p>`, 'Запазете', async (f) => { await zapishi({ ...f, tip: 'kontakt', organ, chlen: Number(n) }); return 'Контактите са променени.'; });
  },
  grupa: (k) => { v.grupa = k; risuvay(); $(`[data-a=grupa][data-id=${k}]`)?.focus(); },
  dostap: () => pitay('Добавете човек', h`<label for="d-ob">Обект<select id="d-ob" name="obekt" required><option value="">Изберете</option>${opts(s.obekti.map((o) => [o.id, o.ime]))}</select></label>${dostapPoleta()}`, 'Дайте достъп', async (f) => { await zapishi({ ...f, tip: 'dostap' }); await novini(); return `Достъпът до ${obekt(f.obekt).ime} е записан, поканата е изпратена.`; }),
  dostapNa: (id) => { const c = s.hora.find((x) => x.id === id); pitay(`Обект за ${c.ime}`, h`<div class="poleta"><label for="d-ob">Обект<select id="d-ob" name="obekt" required><option value="">Изберете</option>${opts(s.obekti.map((o) => [o.id, o.ime]))}</select></label><label for="d-r">Качество<select id="d-r" name="rolya">${opts([['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']])}</select></label><label for="d-o">От дата<input id="d-o" name="ot" type="date" value="${dnes()}" required></label></div><p class="s">Проверете документа за собственост или договора за наем. Човекът получава писмо.</p>`, 'Дайте достъп', async (f) => { await zapishi({ ...f, tip: 'dostap', ime: c.ime, imeyl: c.imeyl }); await novini(); return 'Достъпът е записан.'; }); },
  pokaniChovek: async (id) => {
    const c = dostapatNa(id);
    try { await prati(`${pat}/pokana`, c.vrazka && !sastoyaniya?.[id]?.profil ? { vrazka: c.vrazka } : { chovek: id }); await novini(); risuvay(); kazhi(`Писмото до ${c.imeyl} е изпратено.`); } catch (g) { if (g.status === 401) return kamVlizane(); kazhi(g.message); }
  },
  pokaniVsichki: () => pitay('Поканете всички без достъп', h`<p>Писмо с връзка получава всеки, който няма активен профил и няма действаща покана.</p>`, 'Изпратете поканите', async () => {
    let n = 0, r;
    do { r = await prati(`${pat}/pokanivsichki`); n += r.prateni; } while (r.ostavat && r.prateni);
    await novini();
    return n ? `Изпратени покани: ${n}.` : 'Днес на тези хора вече са изпратени по три покани.';
  }),
  spriVsichko: (id) => {
    const c = dostapatNa(id), vr = segashni(s, id, dnes()).filter((x) => x.id && x.do == null);
    pitay('Спрете достъпа', h`<p>${c.ime} няма да вижда ${c.obekti.join(', ')} след тази дата. Записите за обектите остават.</p><label for="d-d">Последен ден<input id="d-d" name="do" type="date" value="${dnes()}" required></label>`, 'Спрете достъпа', async (f) => { for (const x of vr) await zapishi({ tip: 'kraydostap', vrazka: x.id, do: f.do }); await novini(); return 'Краят на достъпа е записан.'; });
  },
  priemi: (id) => {
    const z = zayavki.find((x) => x.id === Number(id)), ednakav = s.obekti.find((o) => ednakvo(o.ime, z.obekt));
    pitay('Дайте достъп', h`<p>Човекът е написал обекта като „${z.obekt}“.</p><label for="d-ob">Обект<select id="d-ob" name="obekt" required>${!ednakav && h`<option value="">Изберете</option>`}${opts(s.obekti.map((o) => [o.id, o.ime]), ednakav?.id)}</select></label>${dostapPoleta(z)}`, 'Дайте достъп', async (f) => { await zapishi({ ...f, imeyl: z.imeyl, tip: 'dostap' }, { zayavka: z.id }); await novini(); return `${z.ime} има достъп и получава писмо.`; });
  },
  otkazhi: (id) => pitay('Откажете заявката', h`<label for="d-pr">Причина<textarea id="d-pr" name="prichina" rows="3" required></textarea><small>Човекът ще я получи по имейл.</small></label>`, 'Откажете', async (f) => { ({ zayavki } = await prati(`${pat}/zayavka`, { id: Number(id), prichina: f.prichina })); return 'Заявката е отказана.'; }),
  spisak: () => otvori(h`<form data-f="spisak"><h2 id="dz">Поканете собствениците от списък</h2><p>По един човек на ред: обект, три имена, имейл. Може да копирате трите колони от Excel. За ползвател добавете четвърта колона „ползвател“.</p>
    <label for="d-sp">Списък<textarea id="d-sp" name="spisak" rows="10" required placeholder="${s.obekti[0].ime}; Име Презиме Фамилия; ime@primer.bg"></textarea></label><label for="d-o">Достъп от дата<input id="d-o" name="ot" type="date" value="${dnes()}" required></label>
    <p class="s">Всеки получава писмо с покана. От датата тече и 15-дневният срок за декларация.</p><p class="greshka" role="alert"></p><div class="butoni"><button>Поканете</button><button type="button" class="vtori" data-a="zatvori">Назад</button></div></form>`, null, true),
  spri: (id) => { const x = s.vrazki.find((y) => y.id === id); if (x.rolya === 'pomoshtnik') return pitay('Махнете правата', h`<p>${s.hora.find((p) => p.id === x.potrebitel).ime} спира да е помощник веднага.</p>`, 'Махнете правата', async () => { await zapishi({ tip: 'kraydostap', vrazka: id }); return 'Правата са махнати.'; }); pitay('Спрете достъпа', h`<p>${s.hora.find((p) => p.id === x.potrebitel).ime} няма да вижда ${obekt(x.obekt).ime} след тази дата.</p><label for="d-d">Последен ден<input id="d-d" name="do" type="date" value="${dnes()}" required></label>`, 'Спрете достъпа', async (f) => { await zapishi({ tip: 'kraydostap', vrazka: id, do: f.do }); return 'Краят на достъпа е записан.'; }); },
  obekt: (id) => { const o = obekt(id); pitay(o.ime, h`${kad?.id === s.es.identifikator && h`<label for="d-kad">От кадастъра<select id="d-kad"><option value="">Изберете, за да се попълнят полетата</option>${opts(kad.obekti.map((x) => [x[0], `${x[1]}${x[5] && `, вх. ${x[5]}`}, ет. ${x[2]}, ${kvm(x[3])}${x[6] ? ' по контура' : ''}`]))}</select></label>`}<div class="poleta"><label for="d-id">Идентификатор <small>(ако е известен)</small><input id="d-id" name="identifikator" value="${o.identifikator}" placeholder="${s.es.identifikator}.12"></label><label for="d-p">Площ, м²<input id="d-p" name="plosht" inputmode="decimal" value="${String(o.plosht).replace('.', ',')}" required></label><label for="d-n">Предназначение<input id="d-n" name="prednaznachenie" value="${o.prednaznachenie}" required></label></div><label for="d-iz">Откъде са данните<input id="d-iz" name="iztochnik" value="${o.iztochnik}" placeholder="Нотариален акт или справка от КАИС, номер и дата"></label>`, 'Запазете', async (f) => { await zapishi({ ...f, tip: 'obekt', obekt: id }); return `Данните на ${o.ime} са записани.`; }); },
  otnachalo: () => pitay('Върнете примера в начало', h`<p>Всички записи в примера ще се изтрият, и в портала, и в касата.</p>`, 'Изтрийте моите записи', async () => { await prati(`${pat}/otnachalo`); priemi(await cheti(`${pat}/portal`)); Object.assign(v, { obekt: null, chernova: null }); return 'Примерът е в начално състояние.'; }),
};
const FORMI = {
  spisak: async (f, el) => {
    const hora = otSpisak(f.spisak);
    let broy = 0;
    try { for (const x of hora) { await zapishi({ ime: x.ime, imeyl: x.imeyl, rolya: x.rolya, obekt: x.obekt, ot: f.ot, tip: 'dostap' }); broy++; } }
    catch (g) { el.elements.spisak.value = hora.slice(broy).map((x) => x.red).join('\n'); throw Object.assign(new Error(`${broy ? `Поканени: ${broy}. ` : ''}Спря на „${hora[broy].red}“: ${g.message}`), { status: g.status }); }
    await novini();
    zatvori();
    return `Поканени: ${broy}.`;
  },
  prozorets: async (f) => { const t = await sled(f); zatvori(); return t; },
  deklaratsiya: async (f, el) => { await zapishi({ tip: 'deklaratsiya', obekt: v.obekt, danni: chetiForma(el) }); v.obekt = null; v.chernova = null; scrollTo(0, 0); return 'Декларацията е подадена. Домоуправителят ще я впише в книгата.'; },
  izbor: async (f, el) => { await zapishi(chetiIzbor(el)); zatvori(); return 'Изборът е записан. Уведомете общината за промяната.'; },
  obshtina: async (f) => { await zapishi({ ...f, tip: 'obshtina' }); v.stapka = null; return 'Стъпката е записана.'; },
  pomoshtnik: async (f, el) => { await zapishi({ tip: 'pomoshtnik', potrebitel: el.dataset.id, prava: Object.keys(POMOSHTNIK).filter((k) => f[k]), do: f.do }); return 'Правата са записани и важат веднага.'; },
  sgrada: async (f) => { await zapishi({ ...f, tip: 'sgrada' }); return 'Идентификаторът е записан.'; },
};

// ---- рисуване и събития
let t;
function kazhi(x) { clearTimeout(t); $('#saobshtenie').textContent = x; t = setTimeout(() => { $('#saobshtenie').textContent = ''; }, 6000); }
function zapomni() { const f = $('[data-f=deklaratsiya]'); if (f) v.chernova = { ...v.chernova, ...chetiForma(f) }; }
function risuvay() {
  const vidimi = Object.keys(EKRANI).filter((k) => EKRANI[k][1]());
  if (!vidimi.includes(v.ekran)) v.ekran = vidimi[0] ?? null;
  $('#vhod').textContent = `${s.es.ime}, ${s.es.adres}`;
  $('#nav').innerHTML = parche(vidimi.map((k) => h`<a href="#${k}" ${k === v.ekran ? new Html('aria-current="page"') : ''}>${EKRANI[k][0]}${k === 'hora' && zayavki.length > 0 && ` (${zayavki.length})`}</a>`));
  $('#main').innerHTML = parche(v.ekran ? ({ tablo: () => tabla.tablo(s, kasata, { dnes: dnes(), rolya: vKasata, zayavki, kam }), vhod: () => tabla.moyatVhod(pari, moiteObekti(s, v.koy, dnes()), dnes()), razhodi: () => tabla.razhodi(pari, v.mesetsRazhodi), otcheti: () => tabla.otcheti(pari, v.otchet, primer), moite, kontakti, organi, obshtina, kniga, obekti, hora: () => { const x = { s, sastoyaniya, zayavki, dnes: dnes(), filtar: v.grupa, id: v.chovek, dom: moga_('organi.zapishi') }; return v.chovek ? dostapat.chovek(x) : dostapat.hora(x); } })[v.ekran]() : h`<h1>Нямате достъп до този вход</h1><p>Домоуправителят дава достъп до обект по Вашия имейл.</p>`);
  if (v.ekran === 'obekti') pokazhiSgradata();
}
/** Картата в „Обекти“. Без нея екранът работи както досега. */
async function pokazhiSgradata() {
  kartata?.mahni();
  kartata = null;
  const id = s.es.identifikator, el = $('#k-karta');
  if (!el || !id) return;
  try {
    if (kad?.id !== id) kad = await cheti(`kadastar/${razglobi(id).ekatte}/${id}`);
    const { karta } = await import('../obshto/karta.js');
    if (!el.isConnected) return;
    el.hidden = false;
    kartata = karta(el, kad);
    kartata.izberi(kad);
    $('#k-kazva').textContent = `${kad.adres}. ${kad.vid}, самостоятелни обекти: ${kad.broy}. По отворените данни на АГКК.`;
  } catch (g) { kad = null; if (el.isConnected) $('#k-kazva').textContent = g.status === 404 ? 'Сградата я няма в данните от кадастъра в БулВход. Въведете площите от документите.' : 'Картата не се отвори.'; }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  try { DEYSTVIYA[b.dataset.a](b.dataset.id); } catch (g) { if (!(g instanceof Greshka)) throw g; kazhi(g.message); }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const el = e.target, gr = $('.greshka', el), b = $('button:not([type])', el);
  gr.textContent = '';
  b.disabled = true; // едно натискане, един запис
  try { const x = await FORMI[el.dataset.f](Object.fromEntries(new FormData(el)), el); risuvay(); kazhi(x); }
  catch (g) { if (g.status === 401) return kamVlizane(); gr.textContent = g.message; gr.scrollIntoView({ block: 'nearest' }); if (g instanceof TypeError) console.error(g); }
  finally { b.disabled = false; }
});
document.addEventListener('change', (e) => {
  const { id, dataset } = e.target;
  if (dataset.c) { if (dataset.c === 'vid') zapomni(); else v[dataset.c] = e.target.value; risuvay(); $(`#${id}`)?.focus(); }
  if (dataset.i) { // друг вид или брой: формата се прерисува с въведеното досега
    const k = chetiIzbor(e.target.form);
    otvori(izborForma(k.organ, k.vid, Number(k.broy ?? 3), { ...k, predstaveni: k.predstaveniT, za: k.zaT }), null, true);
    $(`#${id}`)?.focus();
  }
  if (id === 'd-kad' && e.target.value) {
    const x = kad.obekti.find((y) => String(y[0]) === e.target.value), p = e.target.form.elements;
    p.identifikator.value = `${kad.id}.${x[0]}`; p.plosht.value = String(x[3]).replace('.', ','); p.prednaznachenie.value = x[4]; p.iztochnik.value = `КАИС, отворени данни${x[6] ? ', площ по контура' : ''}`;
  }
  if (id === 'i-ot' && e.target.form.dataset.organ !== 'kasier' && e.target.value) $('#i-do').value = nayKasenKray(e.target.value);
});
function ekran() { const [x, koy] = location.hash.slice(1).split('/'); v.chovek = x === 'hora' && koy ? koy : null; v.ekran = EKRANI[x] ? x : null; v.obekt = null; v.chernova = null; if (x !== 'otcheti') v.otchet = null; kazhi(''); risuvay(); scrollTo(0, 0); if (v.ekran === 'tablo') zarediKasata().then(() => { if (v.ekran === 'tablo') risuvay(); }, () => {}); }
try {
  const l = await lenta('portal');
  ({ pat, primer } = l);
  primer &&= l.v.id === 'primer';
  kam = (put, ekran) => `/${put}/?${l.op ? 'op' : 'v'}=${l.v.id}#${ekran}`;
  priemi(await cheti(`${pat}/portal`));
  await Promise.all([novini(), zarediKasata()]);
  addEventListener('hashchange', ekran);
  ekran();
} catch (g) { neTragna(g); }
