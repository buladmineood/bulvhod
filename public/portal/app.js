import { Html, parche, h, $, znak, opts } from '../kasa/src/html.js';
import { svaliList } from '../kasa/src/svali.js';
import { format } from '../kasa/src/pari.js';
import { dnesVSofia, sega, pokazhiData } from '../kasa/src/dati.js';
import { pokazhiProcent } from '../kasa/src/taksi.js';
import { cheti, prati, zapishi as naSarvara, lenta, kamVlizane, neTragna, chakat } from '../obshto/api.js';
import { moiteObekti, upravlenieto } from './src/portal.js';
import { moga, POMOSHTNIK } from './src/prava.js';
import { segashni, spisak as horata } from './src/dostap.js';
import { ORGANI, VIDOVE, STAPKI, posledenIzbor, imeOrgan, dlazhnost, mandat, nayKasenKray, vpisvane, vazmozhniStapki, danniZaObshtinata, predavane } from './src/organi.js';
import { razglobi } from './src/kais.js';
import { sastoyanie } from '../kasa/src/dnevnik.js';
import * as tabla from './tabla.js';
import * as dostapat from './hora.js';
import { meniu } from './meniu.js';
import { sLenta, relsa } from '../obshto/relsa.js';
import { plyusDni } from './src/srokove.js';
import { tochno } from './src/moduli/obshto.js';
import { K, zaredi as zarediModuli, svaliPokazan } from './ekrani/k.js';
import * as eSabraniya from './ekrani/sabraniya.js';
import * as eAnkety from './ekrani/ankety.js';
import * as eSignali from './ekrani/signali.js';
import * as eNaemi from './ekrani/naemi.js';
import * as eKontragenti from './ekrani/kontragenti.js';
import * as eKalendar from './ekrani/kalendar.js';
import * as eDelo from './ekrani/delo.js';
import * as eDeklaratsii from './ekrani/deklaratsii.js';
import * as ePomosht from './ekrani/pomosht.js';

const MODULI = [eSabraniya, eAnkety, eSignali, eNaemi, eKontragenti, eKalendar, eDelo, eDeklaratsii, ePomosht];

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
let operator = false, dalzhina = 0; // дължината на касовия дневник, както я знае екранът
const imamObekt = () => moiteObekti(s, v.koy, dnes()).length > 0;
const vizhda = () => Boolean(vKasata) || Boolean(K.m?.mozhe.vodi);
/** Име, кога се вижда и какво рисува всеки екран. */
const EKRANI = {
  tablo: ['Табло', () => Boolean(vKasata), () => tabla.tablo(s, kasata, { dnes: dnes(), chas: Number(tochno(sega()).slice(11, 13)), rolya: vKasata, zayavki, kam, ime: az(), sabitiya: eKalendar.sabitiyata(dnes(), plyusDni(dnes(), 6)), oshte: chakatMe(), anketa: K.m.ankety.find((x) => !x.kray) })],
  vhod: ['Моят вход', () => !vKasata || imamObekt(), () => tabla.moyatVhod(pari, moiteObekti(s, v.koy, dnes()), dnes(), { ime: az(), sabitiya: eKalendar.sabitiyata(dnes(), plyusDni(dnes(), 6)), oshte: chakatSobstvenik() })],
  kalendar: ['Календар', () => true, eKalendar.kalendar],
  hora: ['Хора и достъп', () => moga_('hora.kani'), () => { const x = { s, sastoyaniya, zayavki, dnes: dnes(), filtar: v.grupa, id: K.put[0], dom: moga_('organi.zapishi') }; return x.id ? dostapat.chovek(x) : dostapat.hora(x); }],
  kniga: ['Декларации', () => moga_('kniga.vizh'), eDeklaratsii.kniga],
  obekti: ['Обекти', () => moga_('obekti.promeni'), obekti],
  moite: ['Моите обекти', imamObekt, eDeklaratsii.moite],
  dokumenti: ['Документи', () => true, eDelo.dokumenti],
  razhodi: ['Разходи', () => true, () => tabla.razhodi(pari, v.mesetsRazhodi)],
  otcheti: ['Отчети', () => true, () => tabla.otcheti(pari, v.otchet, primer)],
  naemi: ['Наеми', () => true, eNaemi.naemi],
  zaemane: ['Общо помещение', () => true, eNaemi.zaemane],
  kontragenti: ['Контрагенти', () => K.m.mozhe.vizhda || K.m.mozhe.vodi || K.put[0] === 'oferti', eKontragenti.kontragenti],
  sabraniya: ['Общи събрания', () => true, eSabraniya.sabraniya],
  ankety: ['Анкети', () => true, eAnkety.ankety],
  organi: ['Избор и мандат', () => moga_('organi.zapishi'), organi],
  obshtina: ['Община', () => moga_('organi.zapishi'), obshtina],
  kontakti: ['Кой управлява', () => moga_('organi.vizh'), kontakti],
  signali: ['Сигнали', () => true, eSignali.signali],
  poddrazhka: ['Поддръжка', () => true, eKalendar.poddrazhka],
  delo: ['Деловодство', () => K.m.mozhe.vizhda || K.m.mozhe.vodi, eDelo.delo],
  pomosht: ['Помощ от БУЛАДМИН', () => true, ePomosht.pomosht],
};
const az = () => (operator ? '' : s.hora.find((x) => x.id === v.koy)?.ime ?? '');
/** Какво от модулите чака управлението. */
function chakatMe() {
  const r = [], m = K.m, mz = m.mozhe;
  if (mz.vodi) {
    for (const x of m.signali.filter((y) => y.st === 'nov').slice(0, 3)) r.push(['wrench', x.zaglavie, `Сигнал, ${x.kade || pokazhiData(x.den)}`, `#signali/${x.id}`, 'Отворете']);
    for (const x of m.iskaniya) r.push(['stamp', `Документ за задължения, ${obekt(x.obekt)?.ime}`, `Поискан от ${x.ot}`, `#delo/zadalzheniya/${x.obekt}`, 'Издайте']);
    for (const x of eKalendar.prosrocheni()) r.push(['calendar-check', x.ime, `Проверката изтече на ${pokazhiData(x.sledvashta)}`, '#poddrazhka', 'Вижте']);
  }
  if (mz.upravlyava) for (const x of m.zaemaniya.filter((y) => y.st === 'chaka' && y.data >= dnes())) r.push(['key-round', `Заявка за ${pokazhiData(x.data)}, ${x.ot} ч.`, x.ime, '#zaemane', 'Решете']);
  if (mz.potvarzhdava) for (const x of m.kontragenti.filter((y) => y.chakaIban && !y.chakaIban.moy)) r.push(['landmark', `Нова сметка на ${x.ime}`, 'Трябва да я потвърди втори човек', `#kontragenti/${x.id}`, 'Проверете']);
  return [...r, ...glasove()];
}
const glasove = () => K.m.ankety.filter((x) => x.za.length).map((x) => ['vote', x.vapros, `Гласува се до ${pokazhiData(x.do.slice(0, 10))}`, `#ankety/${x.id}`, 'Гласувайте']);
function chakatSobstvenik() {
  const r = moiteObekti(s, v.koy, dnes()).filter((o) => o.deklaratsiya.st !== 'ok' && o.deklaratsii.at(-1)?.st !== 'podadena').map((o) => ['file-text', `Декларация за ${o.ime}`, o.deklaratsiya.tekst, '#moite', 'Попълнете']);
  for (const x of K.m.sabraniya.filter((y) => y.st === 'pokaneno' && !y.otmeneno && y.data >= dnes())) r.push(['gavel', `Общо събрание на ${pokazhiData(x.data)}`, `${x.chas} ч., ${x.myasto}`, `#sabraniya/${x.id}`, 'Дневен ред']);
  return [...r, ...glasove()];
}
function broyki_() {
  const m = K.m, mz = m.mozhe;
  return {
    hora: zayavki.length, kniga: moga_('deklaratsiya.vpishi') ? s.deklaratsii.filter((d) => d.st === 'podadena').length : 0,
    signali: mz.vodi ? m.signali.filter((x) => x.st === 'nov').length : 0, ankety: glasove().length, poddrazhka: mz.vodi ? eKalendar.prosrocheni().length : 0,
    delo: mz.vodi ? eDelo.chakashti().length : 0, zaemane: mz.upravlyava ? m.zaemaniya.filter((x) => x.st === 'chaka' && x.data >= dnes()).length : 0, pomosht: ePomosht.chakatMe(),
    kasa: vKasata === 'domoupravitel' ? [...(kasata?.razhodi.values() ?? [])].filter((x) => x.st === 'chaka').length : vKasata === 'kasier' ? [...(kasata?.razhodi.values() ?? [])].filter((x) => x.st === 'odobren').length : 0,
  };
}
function priemi(x) {
  if (x.bezDostap) { location.assign('/profil/'); return; } // току-що е предал управлението и няма обект тук
  ({ s, vnoska: vnoskata, dalgove, broy: broyki, pari, vKasata } = x);
  v.koy = x.koy;
  Object.assign(K, { s, koy: v.koy, dalgove, broyki, padezhDen: pari.padezhDen });
  chakat(x.chakat);
}
async function zapishi(k, oshte) { priemi(await naSarvara(`${pat}/portal`, k, oshte)); if (DELO.has(k.tip)) await zarediModuli(); }
const DELO = new Set(['deklaratsiya', 'deklaratsiya_za', 'dostap', 'kraydostap', 'izbor', 'pomoshtnik']); // от тях зависят и модулите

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

const dostapatNa = (id) => horata(s, sastoyaniya, dnes(), sega()).find((x) => x.id === id);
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
async function zarediKasata() {
  if (!vKasata) return;
  const { dnevnik, rolya } = await cheti(`${pat}/kasa`);
  dalzhina = dnevnik.length;
  K.kasata = kasata = sastoyanie(dnevnik);
  K.zapishiKasa = rolya === 'kasier' ? async (k) => { await naSarvara(`${pat}/kasa`, k, { ot: dalzhina }); await zarediKasata(); await zarediModuli(); } : null;
}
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
  svaliPokazan,
  ...Object.assign({}, ...MODULI.map((x) => x.deystviya)),
  svaliObshtina: () => svali($('#list'), 'danni-za-obshtinata'),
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
  otnachalo: () => pitay('Върнете примера в начало', h`<p>Всички записи в примера ще се изтрият, и в портала, и в касата.</p>`, 'Изтрийте моите записи', async () => { await prati(`${pat}/otnachalo`); priemi(await cheti(`${pat}/portal`)); await zarediModuli(); Object.assign(v, { obekt: null, chernova: null, za: null }); return 'Примерът е в начално състояние.'; }),
};
const FORMI = {
  ...Object.assign({}, ...MODULI.map((x) => x.formi)),
  spisak: async (f, el) => {
    const hora = otSpisak(f.spisak);
    let broy = 0;
    try { for (const x of hora) { await zapishi({ ime: x.ime, imeyl: x.imeyl, rolya: x.rolya, obekt: x.obekt, ot: f.ot, tip: 'dostap' }); broy++; } }
    catch (g) { el.elements.spisak.value = hora.slice(broy).map((x) => x.red).join('\n'); throw Object.assign(new Error(`${broy ? `Поканени: ${broy}. ` : ''}Спря на „${hora[broy].red}“: ${g.message}`), { status: g.status }); }
    await novini();
    zatvori();
    return `Поканени: ${broy}.`;
  },
  prozorets: async (f, el) => { const n = sled, t = await n(f, el); if (sled === n) zatvori(); return t; },
  izbor: async (f, el) => { await zapishi(chetiIzbor(el)); zatvori(); return 'Изборът е записан. Уведомете общината за промяната.'; },
  obshtina: async (f) => { await zapishi({ ...f, tip: 'obshtina' }); v.stapka = null; return 'Стъпката е записана.'; },
  pomoshtnik: async (f, el) => { await zapishi({ tip: 'pomoshtnik', potrebitel: el.dataset.id, prava: Object.keys(POMOSHTNIK).filter((k) => f[k]), do: f.do }); return 'Правата са записани и важат веднага.'; },
  sgrada: async (f) => { await zapishi({ ...f, tip: 'sgrada' }); return 'Идентификаторът е записан.'; },
};

// ---- рисуване и събития
let t;
function kazhi(x) { clearTimeout(t); $('#saobshtenie').textContent = x; t = setTimeout(() => { $('#saobshtenie').textContent = ''; }, 6000); }
const PROMYANA = Object.assign({}, ...MODULI.map((x) => x.pri));
function risuvay() {
  const vidimi = Object.keys(EKRANI).filter((k) => EKRANI[k][1]());
  if (!vidimi.includes(v.ekran)) { v.ekran = vidimi[0] ?? null; K.put = []; }
  $('#vhod').textContent = `${s.es.ime}, ${s.es.adres}`;
  const x = { upravlenie: vizhda(), dom: moga_('organi.zapishi'), obekt: imamObekt(), kani: moga_('hora.kani'), kniga: moga_('kniga.vizh'), obekti: moga_('obekti.promeni'), kontakti: moga_('organi.vizh'), zala: K.m.zali.some((z) => !z.spryana), naemi: K.m.naemi.length > 0, oferti: K.m.sravneniya.length > 0, abonament: K.abonament };
  relsa(meniu(x, broyki_(), (put, e) => (put === 'portal' ? `#${e}` : kam(put, e))), v.ekran === 'kontragenti' && !x.upravlenie ? '#kontragenti/oferti' : `#${v.ekran}`);
  $('#main').innerHTML = sLenta(v.ekran, v.ekran ? EKRANI[v.ekran][2]() : h`<h1>Нямате достъп до този вход</h1><p>Домоуправителят дава достъп до обект по Вашия имейл.</p>`);
  document.title = `${EKRANI[v.ekran]?.[0] ?? 'Портал'} | БулВход`;
  if (v.ekran === 'obekti') pokazhiSgradata();
  const posle = K.poslePrerisuvane;
  K.poslePrerisuvane = null;
  posle?.();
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
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  b.disabled = true;
  try { await DEYSTVIYA[b.dataset.a](b.dataset.id, b); } catch (g) { if (g.status === 401) return kamVlizane(); kazhi(g.message); if (g instanceof TypeError) console.error(g); } finally { b.disabled = false; }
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
  if (dataset.pri) PROMYANA[dataset.pri]?.(e.target);
  if (dataset.c) { v[dataset.c] = e.target.value; risuvay(); $(`#${id}`)?.focus(); }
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
const NACHALNO = ['obekt', 'chernova', 'za', 'sabranie', 'anketa', 'hod', 'qDelo'];
function ekran() {
  const [x, ...put] = location.hash.slice(1).split('/'), nov = EKRANI[x] ? x : null, star = v.ekran;
  if (nov === 'pomosht' && star && star !== 'pomosht') K.otKade = EKRANI[star][0];
  for (const k of NACHALNO) v[k] = null;
  if (x !== 'otcheti') v.otchet = null;
  v.ekran = nov;
  K.put = put;
  kazhi('');
  risuvay();
  scrollTo(0, 0);
  if (nov === 'pomosht') ePomosht.zarediZapitvaniya().then(() => { if (v.ekran === 'pomosht' && !$('#main form :is(input,textarea):focus')) risuvay(); }, (g) => kazhi(g.message));
  // Другите пишат едновременно: при всяко отваряне екранът се опреснява, освен ако вече се попълва форма.
  if (star && nov) Promise.all([zarediModuli(), zarediKasata()]).then(() => { if (v.ekran === nov && !$('#prozorets').open && !$('#main form')) risuvay(); }, () => {});
}
try {
  const l = await lenta('portal');
  ({ pat, primer } = l);
  primer &&= l.v.id === 'primer';
  kam = (put, ekran) => `/${put}/?${l.dopalva}#${ekran}`;
  operator = Boolean(l.op);
  Object.assign(K, { pat, id: l.v.id, v, abonament: l.abonament, otvori, pitay, zatvori, risuvay, kazhi, zapishiPortal: zapishi });
  priemi(await cheti(`${pat}/portal`));
  await Promise.all([novini(), zarediKasata(), zarediModuli(), ePomosht.zarediZapitvaniya().catch(() => {})]);
  addEventListener('hashchange', ekran);
  ekran();
} catch (g) { neTragna(g); }
