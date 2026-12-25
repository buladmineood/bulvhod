import { format, procheti, sbor } from './src/pari.js';
import { dnesVSofia, periodNa, sledvasht, pokazhiData, pokazhiPeriod, posledenDen } from './src/dati.js';
import { FONDOVE, MESTA, SMETKA_NA, NACHINI, PRIHODI, DRUGI_PRIHODI, RAZHODI, VID_RAZHOD, OSNOVANIYA_REMONT, minimumRemont } from './src/zues.js';
import { smetniTaksi, dushi, pokazhiProcent } from './src/taksi.js';
import { sastoyanie, saldo, dalzhi, avans, predlozhi, posledenPriklyuchen, posledenOtchet, PRAVA, ROLI, Greshka } from './src/dnevnik.js';
import { otchet, kasovaKniga, csv } from './src/otcheti.js';
import { parche, h, $, znak, opts } from './src/html.js';
import { zapaziFayl as zapazi, svaliList as svaliKato, pdfZaPismo } from './src/svali.js';
import { glava as glavaNa, otchetList } from './src/listove.js';
import { napredak } from '../obshto/grafiki.js';
import { sLenta, relsa, ko, av, zn, dva } from '../obshto/relsa.js';
import { dekodiray, razcheti, namiraGlava, poznayKoloni, prochetiPrevodi, razpoznay, stigat, KOLONI } from './src/prevodi.js';
import { sreshtuByudzheta, sravniNachini, zaTsel, proveriRazhod } from './src/izchisleniya.js';
import { povtaryashtiZa } from '../portal/src/moduli/kontragenti.js';
import { vidPrihod } from '../portal/src/moduli/naemi.js';
import { cheti, prati, zapishi as naSarvara, lenta, kamVlizane, neTragna, chakat } from '../obshto/api.js';

// ---- състояние на екрана
let dnevnik, s, pat, primer = false; // идват от сървъра, преди първото рисуване
const EKRANI = { plashtaniya: 'Плащания', taksi: 'Такси', razhodi: 'Разходи', fondove: 'Фондове', prevodi: 'Преводи', priklyuchvane: 'Приключване', izchisleniya: 'Бюджет и изчисления', otcheti: 'Отчети' };
const IKONI = { plashtaniya: 'wallet', taksi: 'calculator', razhodi: 'receipt', fondove: 'coins', prevodi: 'landmark', priklyuchvane: 'lock', izchisleniya: 'scale', otcheti: 'chart-column' };
const v = { ekran: 'plashtaniya', rolya: null, obekt: null, period: null, dokument: 'mesechen', otPeriod: null, spravkaObekt: null, izv: null, nov: null };
let m = null, hora = [], kamP = null, abonament = null; // модулите и хората, доколкото тази роля ги вижда
let sled = null; // какво прави потвърждението в прозореца

const dnes = () => dnesVSofia();
const obekt = (id) => s.obekti.find((o) => o.id === id);
// Помощникът записва само това, за което домоуправителят му е дал право.
const moga = (tip) => PRAVA[tip].includes(v.rolya) && (v.rolya !== 'pomoshtnik' || v.mozhe.includes(tip));
const periodi = () => [...new Set(s.nachisleniya.map((x) => x.period).filter(Boolean))].sort();
const imeZad = (x) => (x.period ? `${pokazhiPeriod(x.period)}, ${x.fond === 'remont' ? 'ремонт' : 'поддържане'}` : `Старо задължение, ${x.fond === 'remont' ? 'ремонт' : 'поддържане'}`);
const dataPole = (id) => h`<label for="${id}">Дата<input type="date" id="${id}" name="data" value="${dnes()}" max="${dnes()}" required></label>`;
const samo = (tip) => h`<p class="s">Това го прави ${PRAVA[tip].filter((r) => r !== 'pomoshtnik').map((r) => ROLI[r].toLowerCase()).join(' или ')}. Сега работите като ${ROLI[v.rolya].toLowerCase()}.</p>`;

/** Сървърът проверява правата и издава номера. Връща и записите на другите оттогава насам. */
async function zapishi(komanda) {
  const { zapis, novi, chakat: n } = await naSarvara(`${pat}/kasa`, komanda, { ot: dnevnik.length });
  chakat(n);
  dnevnik = [...dnevnik, ...novi];
  s = sastoyanie(dnevnik);
  return zapis;
}
const ima = (f) => (m?.granitsi[f] ?? 0) > 0;
async function zarediOkolo() {
  const [a, p] = await Promise.all([cheti(`${pat}/moduli`).catch(() => null), cheti(`${pat}/portal`).catch(() => null)]);
  m = a;
  hora = (p?.s.hora ?? []).map((x) => ({ ime: x.ime, obekti: [...new Set(p.s.vrazki.filter((y) => y.potrebitel === x.id && y.obekt !== null && !y.spryan).map((y) => y.obekt))] })).filter((x) => x.obekti.length);
}
async function zaredi() {
  const r = await cheti(`${pat}/kasa`);
  dnevnik = r.dnevnik;
  chakat(r.chakat);
  s = sastoyanie(dnevnik);
  Object.assign(v, { rolya: r.rolya, mozhe: r.mozhe ?? [], poshta: r.poshta ?? {}, obekt: v.obekt ?? s.obekti[0].id, spravkaObekt: v.spravkaObekt ?? s.obekti[0].id });
}

// ---- писма: тръгват само до хората с достъп до обекта, а имейлите им не стигат до екрана
const pishat = () => ['kasier', 'domoupravitel'].includes(v.rolya);
const dushiPoshta = (id) => { const n = v.poshta[id] ?? 0; return n === 1 ? 'един човек' : `${n} души`; };
const pisma = (n) => (n === 1 ? 'Изпратено е едно писмо.' : `Изпратени са ${n} писма.`);
async function napomni(koi) {
  let vsichko = 0, purvi = null, r;
  do { r = await prati(`${pat}/napomni`, koi); purvi ??= r; vsichko += r.prateni; } while (r.ostavat && r.prateni);
  if (r.demo) return `В демонстрацията писма не се пращат. Тук биха тръгнали ${vsichko}.`;
  return [vsichko || !purvi.veche ? pisma(vsichko).replace('Изпратени са 0 писма.', 'Няма на кого да се прати.') : '', purvi.veche && `${purvi.veche === 1 ? 'Един човек вече е получил' : `${purvi.veche} души вече са получили`} писмо днес.`, purvi.bezImeyl.length && `Без човек с достъп: ${purvi.bezImeyl.join(', ')}.`].filter(Boolean).join(' ');
}
async function pratiKvitantsiya(nomer) {
  const st = $('#kv-st'), b = $('[data-a=pratiKv]');
  if (b) b.disabled = true;
  st.textContent = 'Изпраща се…';
  try {
    const r = await prati(`${pat}/kvitantsiya`, { nomer, pdf: await pdfZaPismo($('#prozorets .list'), `kvitantsiya-${nomer}`) });
    st.textContent = r.demo ? 'В демонстрацията писма не се пращат.' : `Квитанцията е изпратена до ${r.prateni === 1 ? 'един човек' : `${r.prateni} души`}.`;
  } catch (g) { if (g.status === 401) return kamVlizane(); st.textContent = g.message; if (b) b.disabled = false; if (g instanceof TypeError) console.error(g); }
}

// ---- екрани
function plashtaniya() {
  const etazhi = [...new Set(s.obekti.map((o) => o.etazh))].sort((a, b) => b - a);
  const d = dnes();
  const plochka = (o) => {
    const zad = dalzhi(s, o.id);
    const suma = sbor(zad, (x) => x.ostatak);
    const prosrocheno = zad.some((x) => x.padezh < d);
    return h`<button type="button" class="obekt ${suma === 0 ? 'ok' : prosrocheno ? 'zle' : ''}" data-a="obekt" data-id="${o.id}" aria-pressed="${o.id === v.obekt}"><b>${o.ime}</b><span>${suma === 0 ? '✓ Платено' : format(suma)}</span>${suma > 0 && h`<span>${prosrocheno ? 'Просрочено' : 'Дължи'}</span>`}</button>`;
  };
  const vsichko = sbor(s.nachisleniya, (x) => x.ostatak), prosrocheni = s.obekti.filter((o) => dalzhi(s, o.id).some((x) => x.padezh < d));
  return h`<h1>Неплатени вноски: ${format(vsichko)}</h1><p class="s">${moga('plashtane') ? 'Изберете обект, за да приемете плащане.' : 'Изберете обект, за да видите задълженията и квитанциите му.'}</p>
  ${pishat() && prosrocheni.length > 0 && h`<div class="butoni lb"><button type="button" class="vtori" data-a="napomniVsichki">Напомнете на просрочените (${prosrocheni.length})</button></div>`}
  <div class="dve"><div class="vhod"><i></i><div>${etazhi.map((e) => h`<div class="etazh" role="group" aria-label="${e ? `Етаж ${e}` : 'Партер'}">${s.obekti.filter((o) => o.etazh === e).map(plochka)}</div>`)}</div></div>
  <div>${obektPanel()}</div></div>`;
}

function obektPanel() {
  const o = obekt(v.obekt);
  const zad = dalzhi(s, o.id);
  const suma = sbor(zad, (x) => x.ostatak);
  const pred = Object.keys(FONDOVE).map((f) => [f, avans(s, o.id, f)]).filter(([, x]) => x > 0);
  const dok = s.plashtaniya.filter((p) => p.obekt === o.id).reverse();
  const forma = h`<form data-f="plashtane">
    ${zad.length > 0 && h`<fieldset><legend>За какво се плаща</legend>${zad.map((x) => h`<label class="izbor"><input type="checkbox" name="zad" value="${x.id}" checked>${imeZad(x)}<span class="n">${format(x.ostatak)}</span></label>`)}</fieldset>`}
    <label for="pl-suma">Получена сума<input id="pl-suma" class="golyamo" name="suma" inputmode="decimal" autocomplete="off" value="${suma ? format(suma).replace(/\s*€/, '') : ''}" placeholder="0,00" required></label>
    <div class="poleta"><label for="pl-myasto">Как е платено<select id="pl-myasto" name="myasto">${opts([['kasa', 'В брой'], ['smetka_poddrazhka', 'По сметката за поддържане'], ['smetka_remont', 'По сметката за ремонт']])}</select></label>${dataPole('pl-data')}</div>
    <label for="pl-platets">Платил <small>(по желание)</small><input id="pl-platets" name="platets" autocomplete="off"></label>
    ${v.poshta[o.id] > 0 && h`<label class="izbor"><input type="checkbox" name="pismo" checked>Изпратете квитанцията по имейл на ${dushiPoshta(o.id)} с достъп</label>`}
    <div class="pregled" id="pregled" aria-live="polite"></div>
    <p class="greshka" role="alert"></p><button>Приемете плащането</button></form>`;
  const poprav = h`<h3>Начисления</h3><table><tbody>${s.nachisleniya.filter((x) => x.obekt === o.id).slice(-6).reverse().map((x) => h`<tr><td>${imeZad(x)}<br><span class="s">${x.osnovanie}</span></td><td class="n">${format(x.suma)}<br><button type="button" class="link" data-a="popravi" data-id="${x.id}">Поправете</button></td></tr>`)}</tbody></table>`;
  return h`<section class="karta"><h2>${o.ime} ${suma ? `дължи ${format(suma)}` : 'няма задължения'}</h2>
    ${pred.map(([f, x]) => h`<p class="s">Предплатено за ${f === 'remont' ? 'ремонт' : 'поддържане'}: ${format(x)}. Покрива следващите такси.</p>`)}
    ${pishat() && suma > 0 && (v.poshta[o.id] > 0 ? h`<p><button type="button" class="link" data-a="napomni" data-id="${o.id}">Напомнете по имейл</button> <span class="s">до ${dushiPoshta(o.id)} с достъп</span></p>` : h`<p class="s">Никой няма достъп до този обект, затова не може да се прати писмо.</p>`)}
    ${moga('plashtane') ? forma : samo('plashtane')}${moga('korektsiya') && poprav}</section>
  <section class="karta"><h2>Квитанции</h2>${dok.length ? h`<table><tbody>${dok.map((p) => h`<tr><td>№ ${p.nomer} от ${pokazhiData(p.data)}<br><span class="s">${p.storno ? `Сторнирана с № ${p.storno.nomer}: ${p.storno.prichina}` : MESTA[p.myasto]}</span></td><td class="n">${p.storno ? h`<s>${format(p.suma)}</s>` : format(p.suma)}<br><button type="button" class="link" data-a="kvitantsiya" data-id="${p.nomer}">Вижте</button>${!p.storno && moga('storno') && h` <button type="button" class="link" data-a="storno" data-id="${p.nomer}">Сторнирайте</button>`}</td></tr>`)}</tbody></table>` : h`<p class="s">Още няма плащания.</p>`}</section>`;
}

function taksi() {
  const vsichki = periodi();
  // Нова етажна собственост започва от този или от следващия месец. Ако падежът вече е минал, е предложен следващият.
  const tozi = periodNa(dnes()), proekti = vsichki.length ? [sledvasht(vsichki.at(-1))] : [tozi, sledvasht(tozi)];
  const izb = [...vsichki, ...proekti].includes(v.period) ? v.period : vsichki.at(-1) ?? proekti[Number(dnes().slice(8)) > s.nastroyki.padezhDen ? 1 : 0];
  const proekt = proekti.includes(izb), sl = proekt ? izb : proekti[0];
  let redove, greshka = '';
  try {
    redove = proekt ? smetniTaksi(s.obekti, s.nastroyki, sl) : s.obekti.map((o) => {
      const x = (f) => s.nachisleniya.find((n) => n.obekt === o.id && n.period === izb && n.fond === f);
      return { obekt: o.id, poddrazhka: x('poddrazhka')?.suma ?? 0, remont: x('remont')?.suma ?? 0, zashtoPoddrazhka: x('poddrazhka')?.osnovanie, zashtoRemont: x('remont')?.osnovanie };
    });
  } catch (e) { redove = []; greshka = e.message; }
  const n = s.nastroyki;
  let minimum = ''; // в началото на годината новата заплата може още да не е въведена
  try { minimum = format(minimumRemont(n.zaplati, tozi)); } catch { /* казано е при проекта */ }
  const p = sbor(redove, (r) => r.poddrazhka), r = sbor(redove, (x) => x.remont);
  return h`<h1>Такси за ${pokazhiPeriod(izb)}</h1>
  <p>${proekt ? 'Това е проект. Още нищо не е начислено.' : 'Начислени. Падежът е на ' + n.padezhDen + '-о число.'}${!greshka && ` Поддържане ${format(p)}, ремонт ${format(r)}, общо ${format(p + r)}.`}</p>
  ${greshka && h`<div class="vnimanie"><span>${greshka} Полето е по-долу, в „Как се смята“. Без него таксите не могат да се сметнат.</span></div>`}
  <div class="butoni nepechat"><label for="t-period">Месец<select id="t-period" data-c="period">${opts([...vsichki.map((x) => [x, pokazhiPeriod(x)]), ...proekti.map((x) => [x, `${pokazhiPeriod(x)} (проект)`])], izb)}</select></label></div>
  ${proekt && !greshka && (moga('nachislyavane') ? h`<div class="vnimanie"><span>Проверете сумите. След начисляване те стават дължими.</span><button type="button" data-a="nachisli" data-id="${sl}">Начислете за ${pokazhiPeriod(sl)}</button></div>` : samo('nachislyavane'))}
  <div class="dve" style="grid-template-columns:minmax(0,1fr)"><section class="karta scroll"><table class="karti"><thead><tr><th>Обект</th><th>Поддържане: как е сметнато</th><th class="n">Поддържане</th><th>Ремонт: как е сметнато</th><th class="n">Ремонт</th><th class="n">Общо</th></tr></thead><tbody>
  ${redove.map((x) => h`<tr><td>${obekt(x.obekt).ime}</td><td data-l="Брой"><span class="s">${x.zashtoPoddrazhka}</span></td><td class="n" data-l="Поддържане">${format(x.poddrazhka)}</td><td data-l="Дял"><span class="s">${x.zashtoRemont}</span></td><td class="n" data-l="Ремонт">${format(x.remont)}</td><td class="n" data-l="Общо"><b>${format(x.poddrazhka + x.remont)}</b></td></tr>`)}</tbody></table></section></div>
  <div class="dve"><section class="karta"><h2>Как се смята</h2>${nastroykiForma(n)}</section>
  <div><section class="karta"><h2>Напомняния по имейл</h2><p>${s.napomnyaniya ? znak('ok', 'Включени') : 'Изключени'}</p><p>Сутринта след падежа всеки с просрочена вноска получава писмо само за своите обекти. Писмото показва сумите и телефона на касиера.</p>${moga('napomnyaniya') ? h`<button type="button" class="vtori" data-a="napomnyaniya">${s.napomnyaniya ? 'Изключете' : 'Включете напомнянията'}</button>` : samo('napomnyaniya')}</section>
  <section class="karta"><h2>Кое е от закона и кое решава входът</h2>
    <h3>Законът</h3><p>Поддържането се дели поравно на човек, без значение от етажа. Деца под 6 години не плащат. Обект, който е необитаван или се ползва до 30 дни в годината, плаща като един човек. Животно, което се извежда, плаща като един човек за ток, вода, отопление, почистване и асансьор (чл. 51).</p>
    <p>Вноската за ремонт е според идеалните части и не може да е под 1% от минималната заплата${minimum && `: ${minimum} сега`} (чл. 50, ал. 2).</p>
    <h3>Решава общото събрание</h3><p>Бюджетът, сумата за ремонт, друг начин на разпределяне и колко пъти повече плаща дейност с външни посетители: от 3 до 5.</p>
    <h3>Правила на БулВход</h3><p>Падежът. Минимумът за ремонт се прилага за всеки обект. Увеличението за дейност важи за хората с дейност, а не за цялото домакинство, и само при делене на човек. Остатъчните центове отиват при най-големия отрязан дял.</p></section></div></div>`;
}

function nastroykiForma(n) {
  const zakl = !moga('nastroyki');
  const dis = zakl ? 'disabled' : '';
  return h`${zakl && samo('nastroyki')}<form data-f="nastroyki">
    <label for="n-nachin">Поддържането се дели<select id="n-nachin" name="nachin" ${dis}>${opts(Object.entries(NACHINI).map(([k, x]) => [k, x.ime]), n.nachin)}</select><small>${NACHINI[n.nachin].osnovanie}</small></label>
    <fieldset><legend>Месечен бюджет за поддържане: ${format(sbor(n.byudzhet, (r) => r.suma))}</legend><div class="poleta">${n.byudzhet.map((r, i) => h`<label for="n-b${i}"><small>${VID_RAZHOD[r.vid].replace('Разходи за ', '')}${r.zhivotni ? ', и за животни' : ''}</small><input id="n-b${i}" name="b${i}" inputmode="decimal" value="${format(r.suma).replace(/\s*€/, '')}" ${dis}></label>`)}</div></fieldset>
    <div class="poleta"><label for="n-remont">За ремонт на месец<input id="n-remont" name="remont" inputmode="decimal" value="${format(n.remont).replace(/\s*€/, '')}" ${dis}></label>
    <label for="n-mn">Дейност с посетители<select id="n-mn" name="mnozhitel" ${dis}>${opts([['3', '3 пъти'], ['4', '4 пъти'], ['5', '5 пъти']], String(n.mnozhitel))}</select></label>
    <label for="n-pad">Падеж, ден<input id="n-pad" name="padezhDen" type="number" min="1" max="28" value="${n.padezhDen}" ${dis}></label></div>
    <div class="poleta">${n.zaplati.map((z, i) => h`<label for="n-z${i}">Минимална заплата ${z.ot.slice(0, 4)} г.<input id="n-z${i}" name="z${i}" inputmode="decimal" value="${format(z.suma).replace(/\s*€/, '')}" ${dis}></label>`)}<label for="n-zn">Минимална заплата ${Number(n.zaplati.at(-1).ot.slice(0, 4)) + 1} г. <small>(щом я приемат)</small><input id="n-zn" name="zn" inputmode="decimal" ${dis}></label></div>
    ${!zakl && h`<label for="n-resh">Решение на общото събрание<input id="n-resh" name="reshenie" placeholder="Протокол 3 от 10.01.2027 г., т. 2"><small>Не е нужно, ако въвеждате само минималната заплата.</small></label><p class="greshka" role="alert"></p><button>Запазете за следващите месеци</button>`}</form>`;
}

const ST = { chaka: ['chaka', 'Чака одобрение'], odobren: ['chaka', 'Одобрен, за плащане'], platen: ['ok', 'Платен'], otkazan: ['zle', 'Отказан'], storniran: ['zle', 'Сторниран'] };
function razhodi() {
  const nov = v.nov ?? {}, vBroya = (m?.kontragenti ?? []).filter((x) => !x.spryan);
  const vsichki = [...s.razhodi.values()].reverse();
  const red = (r) => h`<div class="razhod"><div><b>${r.dostavchik}</b><p class="s">${r.dokument} · ${VID_RAZHOD[r.vid]} · ${FONDOVE[r.fond]}${r.reshenie && ` · ${r.reshenie}`}${r.platenData && ` · платен на ${pokazhiData(r.platenData)} от „${MESTA[r.myasto]}“`}${r.prichina && ` · ${r.prichina}`}</p></div><div class="n"><b>${format(r.suma)}</b><br>${znak(...ST[r.st])}</div>
    ${r.st === 'chaka' && moga('reshenie_razhod') && h`<div class="butoni"><button type="button" data-a="odobri" data-id="${r.id}">Одобрете ${format(r.suma)}</button><button type="button" class="vtori" data-a="otkazhi" data-id="${r.id}">Откажете</button></div>`}
    ${r.st === 'odobren' && moga('plati_razhod') && h`<div class="butoni"><button type="button" data-a="plati" data-id="${r.id}">Отбележете като платен</button></div>`}
    ${r.st === 'platen' && moga('storno_razhod') && h`<div class="butoni"><button type="button" class="link" data-a="stornoRazhod" data-id="${r.id}">Сторнирайте</button></div>`}</div>`;
  const cakat = vsichki.filter((r) => ['chaka', 'odobren'].includes(r.st));
  const drugi = vsichki.filter((r) => !['chaka', 'odobren'].includes(r.st));
  return h`<h1>${cakat.length ? `${cakat.length === 1 ? 'Един разход чака' : `${cakat.length} разхода чакат`}, общо ${format(sbor(cakat, (r) => r.suma))}` : 'Няма чакащи разходи'}</h1>
  <p class="s">Касиерът въвежда документа, домоуправителят одобрява, касиерът плаща.</p>
  <div class="dve"><div><section class="karta"><h2>За действие</h2>${cakat.length ? cakat.map(red) : h`<p class="s">Всичко е платено.</p>`}</section><section class="karta"><h2>Приключени</h2>${drugi.map(red)}</section></div>
  <section class="karta"><h2>Нов разход</h2>${moga('razhod') ? h`<form data-f="razhod">
    <label for="r-vid">Вид<select id="r-vid" name="vid">${RAZHODI.map(([, ime, redove]) => h`<optgroup label="${ime}">${opts(redove, nov.vid)}</optgroup>`)}</select></label>
    <label for="r-fond">Плаща се от фонд<select id="r-fond" name="fond" data-c="fond">${opts(Object.entries(FONDOVE))}</select></label>
    <div id="r-remont" hidden><label for="r-osn">Основание<select id="r-osn" name="osnovanie">${opts(Object.entries(OSNOVANIYA_REMONT))}</select></label><br><label for="r-resh">Решение, номер и дата<input id="r-resh" name="reshenie" placeholder="Протокол 2 от 05.11.2026 г., т. 3"></label></div>
    <label for="r-dost">На кого<input id="r-dost" name="dostavchik" list="kontragentite" value="${nov.dostavchik ?? ''}" autocomplete="off" required></label><datalist id="kontragentite">${vBroya.map((x) => h`<option value="${x.ime}">`)}</datalist>
    <label for="r-dok">Документ<input id="r-dok" name="dokument" placeholder="Фактура 1204" required></label>
    <div class="poleta"><label for="r-suma">Сума<input id="r-suma" name="suma" inputmode="decimal" placeholder="0,00" value="${nov.suma ? evro(nov.suma) : ''}" required></label>${dataPole('r-data')}</div>
    <div class="vnimanie" id="r-vnimanie" role="status" hidden></div><p class="greshka" role="alert"></p><button>Изпратете за одобрение</button></form>` : samo('razhod')}</section></div>`;
}

function fondove() {
  const tselForma = () => h`<h3>За какво се събира <small class="s">(по желание)</small></h3>${s.tsel && h`${napredak(saldo(s, { fond: 'remont' }) / s.tsel.suma)}<p class="s">${s.tsel.ime}: ${format(saldo(s, { fond: 'remont' }))} от ${format(s.tsel.suma)}</p>`}${moga('tsel') && h`<form data-f="tsel"><div class="poleta"><label for="ts-i">Цел<input id="ts-i" name="ime" maxlength="80" value="${s.tsel?.ime ?? ''}" placeholder="Смяна на входната врата" autocomplete="off"></label><label for="ts-s">Нужна сума<input id="ts-s" name="suma" inputmode="decimal" value="${s.tsel ? evro(s.tsel.suma) : ''}" placeholder="3000,00"></label></div><p class="s">Вижда се от всички във входа. Празни полета махат целта.</p><p class="greshka" role="alert"></p><div><button class="vtori">Запазете целта</button></div></form>`}`;
  const karta = (f) => {
    const drugade = Object.keys(MESTA).filter((m) => m !== SMETKA_NA[f]).map((m) => [m, saldo(s, { fond: f, myasto: m })]).filter(([, x]) => x > 0);
    return h`<section class="karta"><h2>${FONDOVE[f]}</h2><p class="suma">${format(saldo(s, { fond: f }))}</p><dl class="kade">${Object.keys(MESTA).map((m) => [m, saldo(s, { fond: f, myasto: m })]).filter(([m, x]) => x || m === SMETKA_NA[f]).map(([m, x]) => h`<div><dt>${MESTA[m]}</dt><dd>${format(x)}</dd></div>`)}</dl>
    ${drugade.map(([m, x]) => h`<div class="vnimanie"><span>${format(x)} ${m === 'kasa' ? 'са още в касата' : 'са дошли по другата сметка'}.</span>${moga('prehvarlyane') && h`<button type="button" class="vtori" data-a="prehvarli" data-id="${f}|${m}">${m === 'kasa' ? 'Внесени в банката' : 'Прехвърлени'}</button>`}</div>`)}${f === 'remont' && (s.tsel || moga('tsel')) && tselForma()}</section>`;
  };
  const dv = kasovaKniga(dnevnik).filter((d) => d.vid !== 'nachalo').slice(-25).reverse();
  return h`<h1>Във фондовете има ${format(saldo(s))}</h1><p class="s">Парите за ремонт стоят в отделна сметка и се харчат с решение (чл. 50, ал. 3 и 5).</p>
  <div class="dve" style="align-items:stretch">${Object.keys(FONDOVE).map(karta)}</div>
  <div class="dve"><section class="karta"><h2>Последни движения</h2><table><tbody>${dv.map((d) => h`<tr><td>${opisDvizhenie(d)}<br><span class="s">${pokazhiData(d.data)} · ${FONDOVE[d.fond]} · ${MESTA[d.myasto]}</span></td><td class="n">${d.suma > 0 ? '+' : ''}${format(d.suma)}</td></tr>`)}</tbody></table></section>
  <section class="karta"><h2>Друг приход</h2><p class="s">Наем, реклама, дарение, субсидия, кредит.</p>${moga('prihod') ? h`<form data-f="prihod">
    <label for="p-vid">Вид<select id="p-vid" name="vid">${opts(DRUGI_PRIHODI)}</select></label>
    <div class="poleta"><label for="p-fond">За фонд<select id="p-fond" name="fond">${opts(Object.entries(FONDOVE))}</select></label><label for="p-kak">Как е платено<select id="p-kak" name="kak">${opts([['banka', 'По сметката на фонда'], ['kasa', 'В брой']])}</select></label></div>
    <label for="p-ot">От кого<input id="p-ot" name="ot" required></label><label for="p-dok">Договор или документ<input id="p-dok" name="dokument" required></label>
    <div class="poleta"><label for="p-suma">Сума<input id="p-suma" name="suma" inputmode="decimal" placeholder="0,00" required></label>${dataPole('p-data')}</div>
    <p class="greshka" role="alert"></p><button>Запишете прихода</button></form>` : samo('prihod')}</section></div>`;
}

function opisDvizhenie(d) {
  const z = d.zapis;
  if (d.vid === 'nachalo') return 'Начално салдо';
  if (d.vid === 'vnoska') return `Квитанция № ${z.nomer}, ${obekt(z.obekt).ime}`;
  if (d.vid === 'prihod') return `Приход № ${z.nomer}, ${z.ot}`;
  if (d.vid === 'storno') return `Сторно № ${z.nomer} на № ${z.kam}`;
  if (d.vid === 'prehvarlyane') return d.suma < 0 ? `Изнесени за „${MESTA[z.kam]}“, ${z.dokument}` : `Внесени от „${MESTA[z.ot]}“, ${z.dokument}`;
  const r = s.razhodi.get(z.razhod);
  return `${d.vid === 'storno_razhod' ? 'Сторниран разход' : 'Разход'}: ${r.dostavchik}, ${r.dokument}`;
}

const KUPYURI = [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
function priklyuchvane() {
  const poFond = Object.keys(FONDOVE).map((f) => [f, saldo(s, { fond: f, myasto: 'kasa' })]);
  const ima = sbor(poFond, ([, x]) => x);
  const posl = s.priklyuchvaniya.at(-1);
  return h`<h1>В касата трябва да има ${format(ima)}</h1><p class="s">${posl ? `Последно приключена на ${pokazhiData(posl.data)}` : 'Още не е приключвана.'}</p>
  <div class="dve"><section class="karta"><h2>Пребройте парите</h2><dl class="kade">${poFond.map(([f, x]) => h`<div><dt>${FONDOVE[f]}</dt><dd>${format(x)}</dd></div>`)}</dl><br>
  ${moga('priklyuchvane') ? h`<form data-f="priklyuchvane"><details><summary>Бройте по банкноти и монети</summary><br><div class="kupyuri">${KUPYURI.map((k) => h`<label for="k${k}">${k >= 100 ? `${k / 100} €` : `${k} ц.`}<input id="k${k}" data-kupyura="${k}" type="number" min="0" step="1" inputmode="numeric"></label>`)}</div></details>
    <div class="poleta"><label for="z-br">Преброени<input id="z-br" class="golyamo" name="broeno" inputmode="decimal" placeholder="0,00" required></label>${dataPole('z-data')}</div>
    <div class="pregled" id="razlika" aria-live="polite">Въведете преброената сума.</div>
    <label for="z-ob">Обяснение <small>(задължително при разлика)</small><input id="z-ob" name="obyasnenie"></label>
    <p class="greshka" role="alert"></p><button>Приключете касата</button><p class="s">След приключване за този ден не може да се записва в брой.</p></form>` : samo('priklyuchvane')}</section>
  <section class="karta"><h2>Предишни приключвания</h2><table><thead><tr><th>Ден</th><th class="n">Преброени</th><th class="n">Разлика</th></tr></thead><tbody>${[...s.priklyuchvaniya].reverse().map((z) => h`<tr><td>${pokazhiData(z.data)}${z.obyasnenie && h`<br><span class="s">${z.obyasnenie}</span>`}</td><td class="n">${format(z.broeno)}</td><td class="n">${z.razlika === 0 ? znak('ok', 'Няма') : znak('zle', format(z.razlika))}</td></tr>`)}</tbody></table></section></div>`;
}

// ---- документи
const DOKUMENTI = { mesechen: 'Месечен отчет за входа', period: 'Отчет за период', obekt: 'Справка за обект', kniga: 'Касова книга', predavane: 'Предаване на касата' };
const glava = (zaglavie, pod) => glavaNa(s.es, zaglavie, pod, primer);
const listOtchet = (ot, d) => otchetList(s.es, otchet(dnevnik, ot, d), primer);

function otcheti() {
  const mesetsi = []; for (let p = periodNa(dnevnik[0].data); p <= periodNa(dnes()); p = sledvasht(p)) mesetsi.push(p);
  v.mesets ??= mesetsi.at(-2) ?? mesetsi.at(-1); v.otPeriod ??= mesetsi[0]; v.doPeriod ??= mesetsi.at(-1);
  const m = mesetsi.map((p) => [p, pokazhiPeriod(p)]);
  const pole = (id, ime, spisak, izb) => h`<label for="${id}">${ime}<select id="${id}" data-c="${id.slice(2)}">${opts(spisak, izb)}</select></label>`;
  const filtri = { mesechen: () => pole('o-mesets', 'Месец', m, v.mesets), period: () => h`${pole('o-otPeriod', 'От', m, v.otPeriod)}${pole('o-doPeriod', 'До', m, v.doPeriod)}`, obekt: () => pole('o-spravkaObekt', 'Обект', s.obekti.map((o) => [o.id, o.ime]), v.spravkaObekt) };
  const pub = s.otcheti.get(v.mesets);
  return h`<h1>Отчети</h1><div class="poleta nepechat" style="align-items:end;max-width:760px">${pole('o-dokument', 'Документ', Object.entries(DOKUMENTI), v.dokument)}${filtri[v.dokument]?.()}</div>
  <div class="butoni nepechat" style="margin:16px 0"><button type="button" class="vtori" data-a="svali">Свалете PDF</button><button type="button" class="vtori" data-a="excel">Свалете за Excel</button></div>
  ${v.dokument === 'mesechen' && h`<div class="nepechat">${pub ? h`<p>${znak('ok', `Публикуван на ${pokazhiData(pub.data)}`)} Месецът е заключен.</p>` : moga('otchet') ? h`<form data-f="otchet" class="karta" style="max-width:860px;margin-bottom:20px"><h2>Публикувайте отчета за ${pokazhiPeriod(v.mesets)}</h2><p class="s">Въведете салдата от банковите извлечения към ${pokazhiData(posledenDen(v.mesets))} Ако не съвпадат до цент, отчетът не се публикува.</p><div class="poleta"><label for="b-p">${MESTA.smetka_poddrazhka}<input id="b-p" name="p" inputmode="decimal" placeholder="0,00" required></label><label for="b-r">${MESTA.smetka_remont}<input id="b-r" name="r" inputmode="decimal" placeholder="0,00" required></label></div><p class="greshka" role="alert"></p><button>Публикувайте и заключете месеца</button></form>` : h`<p>${znak('chaka', 'Не е публикуван')} Публикува го домоуправителят.</p>`}</div>`}
  <article class="list" id="list">${({ mesechen: () => listOtchet(v.mesets, v.mesets), period: () => listOtchet(v.otPeriod, v.doPeriod < v.otPeriod ? v.otPeriod : v.doPeriod), obekt: listObekt, kniga: listKniga, predavane: listPredavane })[v.dokument]()}</article>`;
}

function dvizheniyaObekt(id) {
  return [
    ...s.nachisleniya.filter((x) => x.obekt === id).flatMap((x) => [{ data: x.data, t: `Начислено: ${imeZad(x)}`, b: x.osnovanie, x: x.suma - sbor(x.korektsii ?? [], (k) => k.suma) }, ...(x.korektsii ?? []).map((k) => ({ data: k.data, t: `Поправка: ${imeZad(x)}`, b: k.prichina, x: k.suma }))]),
    ...s.plashtaniya.filter((p) => p.obekt === id).flatMap((p) => [{ data: p.data, t: `Платено, квитанция № ${p.nomer}`, b: MESTA[p.myasto], x: -p.suma }, ...(p.storno ? [{ data: p.storno.data, t: `Сторно № ${p.storno.nomer} на № ${p.nomer}`, b: p.storno.prichina, x: p.suma }] : [])]),
  ].sort((a, b) => a.data.localeCompare(b.data));
}
function listObekt() {
  const o = obekt(v.spravkaObekt);
  let saldoDo = 0;
  const zad = dalzhi(s, o.id);
  return h`${glava(`Справка за ${o.ime}`, `Към ${pokazhiData(dnes())} Идеални части ${pokazhiProcent(o.idealni)}.`)}
  <table><thead><tr><th>Дата</th><th>Основание</th><th class="n">Сума</th><th class="n">Дължи</th></tr></thead><tbody>${dvizheniyaObekt(o.id).map((r) => { saldoDo += r.x; return h`<tr><td class="d">${pokazhiData(r.data)}</td><td>${r.t}<br><span class="s">${r.b}</span></td><td class="n">${format(r.x)}</td><td class="n">${format(saldoDo)}</td></tr>`; })}</tbody></table>
  <h3>Неплатено: ${format(sbor(zad, (x) => x.ostatak))}</h3>${zad.length > 0 && h`<table><tbody>${zad.map((x) => h`<tr><td>${imeZad(x)}</td><td>${x.period ? `падеж ${pokazhiData(x.padezh)}` : ''}</td><td class="n">${format(x.ostatak)}</td></tr>`)}</tbody></table>`}
  <p class="s">Справката е за собственика и за домоуправителя. Не се поставя на входа.</p><div class="podpisi"><span>Касиер</span><span>Домоуправител</span></div>`;
}
function listKniga() {
  const salda = {};
  return h`${glava('Касова книга', `Всички движения до ${pokazhiData(dnes())} За проверката по чл. 24, ал. 5 ЗУЕС.`)}<div class="scroll"><table><thead><tr><th>Дата</th><th>Документ</th><th>Фонд и място</th><th class="n">Сума</th><th class="n">Салдо там</th></tr></thead><tbody>${kasovaKniga(dnevnik).map((d) => { const k = d.myasto; salda[k] = (salda[k] ?? 0) + d.suma; return h`<tr><td class="d">${pokazhiData(d.data)}</td><td>${opisDvizhenie(d)}</td><td>${FONDOVE[d.fond]}<br><span class="s">${MESTA[d.myasto]}</span></td><td class="n">${format(d.suma)}</td><td class="n">${format(salda[k])}</td></tr>`; })}</tbody></table></div>
  <h3>Приключвания с разлика</h3>${s.priklyuchvaniya.some((z) => z.razlika) ? s.priklyuchvaniya.filter((z) => z.razlika).map((z) => h`<p>${pokazhiData(z.data)} Разлика ${format(z.razlika)}. ${z.obyasnenie}</p>`) : h`<p>Няма.</p>`}`;
}
function listPredavane() {
  const posl = posledenPriklyuchen(s);
  const neprikl = [...new Set(s.dvizheniya.filter((d) => d.myasto === 'kasa' && d.data > posl).map((d) => d.data))].sort();
  const chakat = [...s.razhodi.values()].filter((r) => ['chaka', 'odobren'].includes(r.st));
  return h`${glava('Протокол за предаване на касата', `Към ${pokazhiData(dnes())}`)}
  <table><thead><tr><th>Къде</th>${Object.values(FONDOVE).map((f) => h`<th class="n">${f}</th>`)}<th class="n">Общо</th></tr></thead><tbody>${Object.entries(MESTA).map(([m, t]) => h`<tr><td>${t}</td>${Object.keys(FONDOVE).map((f) => h`<td class="n">${format(saldo(s, { fond: f, myasto: m }))}</td>`)}<td class="n">${format(saldo(s, { myasto: m }))}</td></tr>`)}<tr class="obshto"><td>Общо</td>${Object.keys(FONDOVE).map((f) => h`<td class="n">${format(saldo(s, { fond: f }))}</td>`)}<td class="n">${format(saldo(s))}</td></tr></tbody></table>
  <h3>Преди подписване</h3><p>Неприключени дни в касата: ${neprikl.length ? neprikl.map(pokazhiData).join(', ') : 'няма.'}</p><p>Последен номер на документ: ${s.nomer - 1}. Чакащи разходи: ${chakat.length ? `${chakat.length}, общо ${format(sbor(chakat, (r) => r.suma))}` : 'няма'}.</p><p>Неплатени вноски: ${format(sbor(s.nachisleniya, (x) => x.ostatak))}.</p>
  <div class="podpisi"><span>Предал касиер</span><span>Приел касиер</span><span>Домоуправител</span></div>`;
}
function listKvitantsiya(p) {
  return h`${glava(`Квитанция № ${p.nomer}`, `${pokazhiData(p.data)} ${MESTA[p.myasto]}`)}<p>Получено от ${obekt(p.obekt).ime}${p.platets && `, ${p.platets}`}.${p.storno ? ` Сторнирана с № ${p.storno.nomer} на ${pokazhiData(p.storno.data)}` : ''}</p>
  <table><tbody>${p.redove.map((r) => { const x = s.nachisleniya.find((n) => n.id === r.nachislenie); return h`<tr><td>${x ? imeZad(x) : `Предплатено, ${r.fond === 'remont' ? 'ремонт' : 'поддържане'}`}</td><td class="n">${format(r.suma)}</td></tr>`; })}
  ${Object.keys(FONDOVE).map((f) => [f, sbor(p.redove.filter((r) => r.fond === f), (r) => r.suma)]).filter(([, x]) => x).map(([f, x]) => h`<tr class="grupa"><td>Фонд „${FONDOVE[f]}“</td><td class="n">${format(x)}</td></tr>`)}<tr class="obshto"><td>Общо</td><td class="n">${format(p.suma)}</td></tr></tbody></table><div class="podpisi"><span>Касиер</span></div>`;
}

const neSvali = () => kazhi('Файлът не беше свален.');
const zapaziFayl = (...x) => zapazi(...x).catch(neSvali);
const svaliList = (...x) => svaliKato(...x).catch(neSvali);
const imeFayl = () => ({ mesechen: `otchet-${v.mesets}`, period: `otchet-${v.otPeriod}-${v.doPeriod}`, obekt: `spravka-${v.spravkaObekt}`, kniga: 'kasova-kniga', predavane: 'predavane-kasa' })[v.dokument];
const evro = (c) => format(c).replace(/[\s\u00a0€]/g, '').replace('−', '-');
function excel() {
  // Книгата излиза с отделни колони за филтриране, останалото е таблиците от листа.
  const redove = v.dokument === 'kniga'
    ? [['Дата', 'Документ', 'Фонд', 'Място', 'Сума в евро', 'Записал'], ...kasovaKniga(dnevnik).map((d) => [d.data, opisDvizhenie(d), FONDOVE[d.fond], MESTA[d.myasto], evro(d.suma), d.zapis.koy])]
    : [...$('#list').querySelectorAll('h2, h3, tr')].map((r) => (r.tagName === 'TR' ? [...r.cells].map((c) => (/€$/.test(c.textContent) ? evro(chetiPokazano(c.textContent)) : c.textContent.replace(/\s+/g, ' ').trim())) : [r.textContent]));
  return csv(redove);
}
const chetiPokazano = (t) => (t.trim().startsWith('−') ? -1 : 1) * procheti(t.replace('−', ''));


// ---- преводи от банковото извлечение
const BEZ_PLAN = (t) => h`<div class="kapaka"><b>Не е във Вашия план</b><p>${t} ${abonament ? h`Планът се сменя от <a href="${abonament}">„Абонамент“</a>.` : 'Планът го избира домоуправителят.'}</p></div>`;
/** Наемът влиза само в сметката на своя фонд. */
const naemiPo = (myasto) => (m?.naemi ?? []).filter((x) => SMETKA_NA[x.fond] === myasto);
async function chetiFayl(fayl, myasto) {
  if (!fayl) throw new Greshka('Изберете файла от банката.');
  if (fayl.size > 3_000_000) throw new Greshka('Файлът е над 3 MB. Изтеглете извлечение за по-кратък период.');
  const redove = razcheti(dekodiray(await fayl.arrayBuffer())), g = namiraGlava(redove);
  if (!redove.length || Math.max(...redove.map((r) => r.length)) < 2) throw new Greshka('Файлът не е таблица. От банката изберете CSV.');
  if (g) return podredi(redove, g, fayl.name, myasto);
  v.izv = { ime: fayl.name, myasto, redove, glavaRed: redove.findIndex((r) => r.length === Math.max(...redove.map((x) => x.length))) };
  return 'Покажете кои са колоните.';
}
function podredi(redove, g, ime, myasto) {
  const r = prochetiPrevodi(redove, g), vs = razpoznay(r.prevodi, s, { hora, naemi: naemiPo(myasto) });
  if (!r.prevodi.length) throw new Greshka('Във файла няма входящи преводи.');
  v.izv = { ...r, ime, myasto, prevodi: vs.map((x) => ({ ...x, da: x.st === 'sigurno' })), pisma: true };
  return `Прочетени са ${r.prevodi.length} входящи превода.`;
}
const imeRed = (r) => { const n = r.naem && m.naemi.find((x) => x.id === r.naem); return n ? `Наем за ${pokazhiPeriod(r.period)}, ${n.predmet}` : r.obekt ? obekt(r.obekt).ime : r.ot; };
function prevodi() {
  if (!ima('prevodi')) return h`<h1>Преводи от банката</h1>${BEZ_PLAN('Разпознаването на преводи е в план „Разширен“ и „Професионален“.')}`;
  const i = v.izv, zagl = !i?.prevodi ? 'Преводи от банката' : (() => { const n = i.prevodi.filter((x) => x.st !== 'zapisan'), g = n.filter((x) => x.da); return n.length ? g.length ? `${g.length} от ${n.length} превода са готови за записване` : n.length === 1 ? '1 превод чака избор' : `${n.length} превода чакат избор` : 'Всички преводи са записани'; })();
  if (!moga('plashtane')) return h`<h1>Преводи от банката</h1>${samo('plashtane')}`;
  if (!i) return h`<h1>${zagl}</h1><div class="kol shir"><form class="karta fo" data-f="izvlechenie"><h2>Качете извлечението</h2><label for="iz-m">От коя сметка е<select id="iz-m" name="myasto">${opts(['smetka_poddrazhka', 'smetka_remont'].map((x) => [x, MESTA[x]]))}</select></label><label for="iz-f">Файл CSV<input id="iz-f" name="fayl" type="file" accept=".csv,.txt,text/csv" required><small>Изтегля се от интернет банкирането на входа.</small></label><p class="greshka" role="alert"></p><div><button>Прочетете файла</button></div></form>
    <section class="karta nebe fo"><h2>Как се познава преводът</h2><p>По името на платеца, сумата и основанието. „Ап. 3“ в основанието е най-сигурно.</p><p>Файлът се чете само в браузъра Ви и не се качва на сървъра. Нищо не се записва, докато не потвърдите.</p><p>Ако качите същия файл пак, вече записаните преводи се пропускат.</p></section></div>`;
  if (!i.prevodi) return h`<h1>Кои са колоните</h1><p class="s">Заглавията в този файл не се познават.</p><form class="karta fo" data-f="kolonite"><p class="s">Първи редове: ${i.redove.slice(i.glavaRed, i.glavaRed + 2).map((r) => h`<br>${r.join(' | ').slice(0, 300)}`)}</p><div class="poleta">${Object.entries(KOLONI).map(([k, t]) => h`<label for="kl-${k}">${t}<select id="kl-${k}" name="${k}"><option value="">Няма</option>${i.redove[i.glavaRed].map((x, n) => h`<option value="${n}">${n + 1}. ${x.slice(0, 40)}</option>`)}</select></label>`)}</div><p class="greshka" role="alert"></p><div class="butoni"><button>Прочетете</button><button type="button" class="vtori" data-a="izvDrug">Друг файл</button></div></form>`;
  const vs = i.prevodi, gotovi = vs.filter((x) => x.da && x.st !== 'zapisan'), pr = vs.filter((x) => x.st === 'zapisan').length, ST_P = { sigurno: ['ok', 'Сигурно'], proveri: ['chaka', 'Проверете'], nepoznat: ['zle', 'Непознат'], izbrano: ['ok', 'Избрано от Вас'] };
  return h`<h1>${zagl}</h1><p class="s">${i.ime}, ${MESTA[i.myasto].toLowerCase()}. ${pr ? `Вече записани и пропуснати: ${pr}. ` : ''}${i.izhodyashti ? `Изходящи: ${i.izhodyashti}. ` : ''}${i.drugaValuta ? `В друга валута: ${i.drugaValuta}. ` : ''}</p><div class="butoni lb">${gotovi.length > 0 && h`<button type="button" data-a="izvZapishi">Запишете ${gotovi.length}, ${format(sbor(gotovi, (x) => x.suma))}</button>`}<button type="button" class="vtori" data-a="izvDrug">Качете друг файл</button></div>
  ${i.greshka && h`<p class="greshka" role="alert" style="margin-bottom:16px">${i.greshka}</p>`}<label class="izbor"><input type="checkbox" id="izv-pisma" ${i.pisma ? 'checked' : ''}>Изпратете квитанциите по имейл на хората с достъп</label>
  <section class="karta" style="margin-top:12px"><ul class="spisak">${vs.filter((x) => x.st !== 'zapisan').map((x) => h`<li><label class="izbor"><input type="checkbox" data-izv="${x.id}" ${x.da ? 'checked' : ''} ${x.redove.length ? '' : 'disabled'} aria-label="Запишете превода от ${x.ime || 'непознат'}"></label>${av(x.ime || '?')}<span class="g">${dva(x.ime || 'Без име', `${x.osnovanie ? `„${x.osnovanie}“, ` : ''}${pokazhiData(x.data)}`)}</span><span class="g">${x.redove.map((r) => h`<span style="display:block"><b>${imeRed(r)}</b> ${x.redove.length > 1 ? format(r.suma) : ''}${r.obekt && r.suma > sbor(dalzhi(s, r.obekt), (y) => y.ostatak) ? h`<br><span class="s">Дължи ${format(sbor(dalzhi(s, r.obekt), (y) => y.ostatak))}, останалото е предплатено</span>` : ''}</span>`)}${x.podskazka && h`<span class="s">${obekt(x.podskazka).ime} дължи точно толкова</span>`}</span><span class="n">${format(x.suma)}</span>${zn(...ST_P[x.st])}<button type="button" class="link" data-a="izvIzberi" data-id="${x.id}">${x.redove.length ? 'Променете' : 'Изберете'}</button></li>`)}</ul></section>
  <p class="s" style="margin-top:14px">Преводите между двете сметки на входа и лихвите не са вноски. Оставете ги без отметка и ги запишете от „Фондове“.</p>`;
}

// ---- бюджет и изчисления
function izchisleniya() {
  if (!ima('izchisleniya')) return h`<h1>Бюджет и изчисления</h1>${BEZ_PLAN('Сравненията и повтарящите се разходи са в план „Разширен“ и „Професионален“.')}`;
  const godini = [...new Set([...[...s.razhodi.values()].filter((r) => r.platenData).map((r) => r.platenData.slice(0, 4)), dnes().slice(0, 4)])].sort().reverse(), g = godini.includes(v.godina) ? v.godina : godini.find((x) => [...s.razhodi.values()].some((r) => r.platenData?.startsWith(x))) ?? godini[0], b = sreshtuByudzheta(s, g, dnes()), nay = Math.max(1, ...b.redove.flatMap((r) => [r.plateno, r.byudzhet]));
  const n = s.nastroyki, sega = sbor(n.byudzhet, (r) => r.suma), obshto = v.sm?.byudzhet ?? sega, tozi = periodNa(dnes()), per = n.zaplati.some((z) => z.ot.startsWith(tozi.slice(0, 4))) ? tozi : n.zaplati.at(-1).ot;
  const sr = sravniNachini(s.obekti, n, per, obshto), smt = v.smTsel ?? (s.tsel ? { suma: s.tsel.suma, mesetsi: 12 } : null), rem = saldo(s, { fond: 'remont' }), ts = smt && zaTsel(s.obekti, rem, smt.suma, smt.mesetsi), pov = m ? povtaryashtiZa(m, s, tozi) : [], ime = (x) => VID_RAZHOD[x].replace(/^Разходи за /, '').replace(/^./, (z) => z.toUpperCase());
  return h`<p class="nad">${g} г., фонд „${FONDOVE.poddrazhka}“, ${b.mesetsi === 1 ? '1 месец' : `${b.mesetsi} месеца`}</p><h1>Платени са ${format(b.plateno)} при бюджет ${format(b.byudzhet)}</h1><div class="butoni lb"><a class="kopche" href="#razhodi">Въведете разход</a>${v.rolya === 'domoupravitel' && h`<a class="kopche vtori" href="#taksi">Сменете бюджета</a>`}</div>
  <section class="karta"><div class="gl"><h2>По вид разход</h2>${godini.length > 1 && h`<label for="iz-g" class="izbor godina">Година<select id="iz-g" data-c="godina">${opts(godini.map((x) => [x, x]), g)}</select></label>`}</div><ul class="spisak byudzhet">${b.redove.map((r) => h`<li><span class="g">${ime(r.vid)}</span><span class="lenta-dyal" role="img" aria-label="Платено ${format(r.plateno)}, бюджет ${format(r.byudzhet)}"><i style="width:${r.plateno / nay * 100}%"></i><u style="left:${r.byudzhet / nay * 100}%"></u></span><span class="n">${format(r.plateno)}<br><span class="s">от ${format(r.byudzhet)}</span></span>${r.plateno > r.byudzhet ? zn('zle', `Над с ${format(r.plateno - r.byudzhet)}`) : zn('ok', 'В бюджета')}</li>`)}</ul></section>
  <section class="karta"><h2>Повтарящи се разходи за ${pokazhiPeriod(tozi)}</h2>${pov.length ? h`<ul class="spisak">${pov.map((x) => h`<li><span class="g">${dva(ime(x.vid), `${x.ime}, до ${pokazhiData(x.data)}`)}</span><span class="n">${x.ochakvano ? `${x.suma ? '' : 'около '}${format(x.ochakvano)}` : 'По фактура'}</span>${x.vaveden ? zn('ok', 'Въведен') : moga('razhod') ? h`<button type="button" class="link" data-a="vavediPov" data-id="${x.id}">Въведете</button>` : zn('chaka', 'Още не е въведен')}</li>`)}</ul>` : h`<p class="s">Няма. Добавят се от страницата на контрагента.</p>`}</section>
  <section class="karta"><h2>Как да се раздели бюджетът</h2><form data-f="smetni" class="tarsene" style="margin-bottom:14px"><label for="sm-b">Месечен бюджет, €<input id="sm-b" name="byudzhet" inputmode="decimal" value="${evro(obshto)}" required></label><button class="vtori">Сметнете</button><p class="greshka" role="alert"></p></form>
    <div class="scroll"><table><thead><tr><th>Обект</th>${Object.entries(NACHINI).map(([k, x]) => h`<th class="n">${x.ime}${k === n.nachin && h`<br>${zn('ok', 'Сега')}`}</th>`)}</tr></thead><tbody>${sr.map((r) => h`<tr><td>${r.koy.ime}</td>${Object.keys(NACHINI).map((k) => h`<td class="n">${format(r[k])}</td>`)}</tr>`)}</tbody></table></div><p class="s" style="margin-top:12px">Без решение на събранието се дели поравно на човек (чл. 51, ал. 1). За другите два начина е нужно решение с поне 51% от всички идеални части (чл. 51, ал. 9).</p></section>
  <section class="karta"><h2>Колко да се събира за ремонт</h2><form data-f="tselSmetka" class="tarsene" style="margin-bottom:14px"><label for="tz-s">Нужна сума, €<input id="tz-s" name="suma" inputmode="decimal" value="${smt ? evro(smt.suma) : ''}" required></label><label for="tz-m">За колко месеца<input id="tz-m" name="mesetsi" type="number" min="1" max="120" value="${smt?.mesetsi ?? 12}" required></label><button class="vtori">Сметнете</button><p class="greshka" role="alert"></p></form>
    ${ts && (ts.naMesets ? h`<p>Във фонда има ${format(rem)}. Остават ${format(ts.ostava)}, или <b>${format(ts.naMesets)} на месец</b> от целия вход. Сега се събират по ${format(n.remont)}.</p><div class="scroll"><table><thead><tr><th>Обект</th><th class="n">Идеални части</th><th class="n">На месец</th></tr></thead><tbody>${ts.redove.map((r) => h`<tr><td>${r.obekt.ime}</td><td class="n">${pokazhiProcent(r.obekt.idealni)}</td><td class="n">${format(r.suma)}</td></tr>`)}</tbody></table></div><p class="s" style="margin-top:12px">Вноската не може да е под 1% от минималната заплата за обект (чл. 50, ал. 2).</p>` : h`<p>${zn('ok', 'Парите стигат')} Във фонда има ${format(rem)}.</p>`)}</section>`;
}

// ---- прозорец
function otvori(html, pri) { sled = pri; $('#prozorets').innerHTML = parche(html); $('#prozorets').showModal(); }
const zatvori = () => $('#prozorets').close();
const pitay = (zaglavie, tyalo, buton, pri) => otvori(h`<form data-f="prozorets"><h2 id="dz">${zaglavie}</h2>${tyalo}<p class="greshka" role="alert"></p><div class="butoni"><button>${buton}</button><button type="button" class="vtori" data-a="zatvori">Назад</button></div></form>`, pri);
const prichina = h`<label for="d-pr">Причина<input id="d-pr" name="prichina" required></label>`;
function pokazhiKvitantsiya(nomer) {
  const p = s.plashtaniya.find((x) => x.nomer === nomer);
  otvori(h`<article class="list" id="dz">${listKvitantsiya(p)}</article><p class="s" id="kv-st" role="status"></p><div class="butoni">${pishat() && v.poshta[p.obekt] > 0 && h`<button type="button" class="vtori" data-a="pratiKv" data-id="${nomer}">Изпратете по имейл</button>`}<button type="button" class="vtori" data-a="svaliKv" data-id="${nomer}">Свалете PDF</button><button type="button" data-a="zatvori">Готово</button></div>`);
}

// ---- действия
const DEYSTVIYA = {
  obekt: (id) => { v.obekt = id; risuvay(); if (matchMedia('(max-width:900px)').matches) $('.karta').scrollIntoView({ block: 'start' }); },
  zatvori,
  izvDrug: () => { v.izv = null; risuvay(); },
  izvIzberi: (id) => {
    const x = v.izv.prevodi.find((y) => y.id === id), n = naemiPo(v.izv.myasto).flatMap((y) => (y.mesetsi ?? []).filter((z) => z.st !== 'ok').map((z) => [`naem|${y.id}|${z.period}`, `Наем ${y.predmet}, ${pokazhiPeriod(z.period)}, ${format(z.suma - z.plateno)}`])), koi = [...s.obekti.map((o) => { const d = sbor(dalzhi(s, o.id), (y) => y.ostatak); return [`ob|${o.id}`, `${o.ime}${d ? `, дължи ${format(d)}` : ', няма дълг'}`]; }), ...n];
    const r = x.redove.length ? x.redove : x.podskazka ? [{ obekt: x.podskazka, suma: x.suma }] : [];
    pitay(`${x.ime || 'Превод'}, ${format(x.suma)}`, h`<p class="s">${x.osnovanie || 'Без основание'}, ${pokazhiData(x.data)}</p>${[0, 1, 2].map((i) => h`<div class="poleta"><label for="iz-k${i}">${i ? 'И още' : 'За какво е'}<select id="iz-k${i}" name="k${i}"><option value="">${i ? 'Нищо друго' : 'Изберете'}</option>${opts(koi, r[i] && (r[i].naem ? `naem|${r[i].naem}|${r[i].period}` : `ob|${r[i].obekt}`))}</select></label><label for="iz-s${i}">Сума<input id="iz-s${i}" name="s${i}" inputmode="decimal" value="${r[i] ? evro(r[i].suma) : i ? '' : evro(x.suma)}"></label></div>`)}`, 'Готово', async (f) => {
      const redove = [0, 1, 2].filter((i) => f[`k${i}`]).map((i) => { const [vid, a, b] = f[`k${i}`].split('|'), suma = pari(f[`s${i}`]); return vid === 'ob' ? { obekt: a, suma } : { naem: Number(a), period: b, suma }; });
      if (!redove.length) throw new Greshka('Изберете за какво е преводът.');
      if (new Set(redove.map((y) => y.obekt ?? `${y.naem}|${y.period}`)).size < redove.length) throw new Greshka('Едно и също е избрано два пъти. Съберете сумите в един ред.');
      if (sbor(redove, (y) => y.suma) !== x.suma) throw new Greshka(`Сумите трябва да са общо ${format(x.suma)}.`);
      Object.assign(x, { redove, st: 'izbrano', da: true });
      return '';
    });
  },
  izvZapishi: async () => {
    const g = v.izv.prevodi.filter((x) => x.da && x.st !== 'zapisan'), kv = [];
    let n = 0, pisma_ = 0;
    v.izv.greshka = '';
    try {
      for (const x of g) {
        for (const [i, r] of x.redove.entries()) {
          const prevod = `${x.id}#${i + 1}`, obshto = { suma: r.suma, myasto: v.izv.myasto, data: x.data, prevod };
          if ([...s.plashtaniya, ...s.prihodi].some((y) => y.prevod === prevod && !y.storno)) continue; // останало от прекъснат запис
          if (r.obekt) kv.push((await zapishi({ tip: 'plashtane', obekt: r.obekt, platets: x.ime, ...obshto })).nomer);
          else { const d = m.naemi.find((y) => y.id === r.naem); await zapishi({ tip: 'prihod', vid: vidPrihod(d), fond: d.fond, ot: d.naematel, dokument: `Договор ${d.dok}`, vrazka: { vid: 'naem', id: d.id, period: r.period }, ...obshto }); }
        }
        x.st = 'zapisan';
        n++;
      }
    } catch (e) { v.izv.greshka = `Записани са ${n} от ${g.length}. Спря на превода от ${g[n].ime || 'непознат'}: ${e.message}`; if (e.status === 401) throw e; }
    risuvay();
    if (v.izv.pisma) for (const x of kv) { try { pisma_ += await kvitantsiyaTiho(x); } catch (e) { console.error(e); } }
    kazhi(`Записани преводи: ${n}.${pisma_ ? ` ${primer || pat.endsWith('/primer') ? 'В примера писма не се пращат.' : pisma(pisma_)}` : ''}`);
    if (m) m = await cheti(`${pat}/moduli`).catch(() => m);
  },
  vavediPov: (id) => { const x = povtaryashtiZa(m, s, periodNa(dnes())).find((y) => y.id === Number(id)); v.nov = { vid: x.vid, dostavchik: x.ime, suma: x.ochakvano }; location.hash = 'razhodi'; setTimeout(() => $('#r-dok')?.focus()); },
  kvitantsiya: (id) => pokazhiKvitantsiya(Number(id)),
  otnachalo: () => pitay('Върнете примера в начало', h`<p>Всички записи в примера ще се изтрият, и в касата, и в портала.</p>`, 'Изтрийте моите записи', async () => { await prati(`${pat}/otnachalo`); await zaredi(); Object.assign(v, { period: null, mesets: null }); return 'Примерът е в начално състояние.'; }),
  svali: () => svaliList($('#list'), imeFayl()), svaliKv: (id) => svaliList($('#prozorets .list'), `kvitantsiya-${id}`),
  pratiKv: (id) => pratiKvitantsiya(Number(id)),
  napomni: (id) => pitay(`Напомнете за ${obekt(id).ime}`, h`<p>Писмото е за ${format(sbor(dalzhi(s, id), (x) => x.ostatak))} и отива до ${dushiPoshta(id)} с достъп до обекта.</p>`, 'Изпратете', () => napomni({ obekt: id })),
  napomniVsichki: () => pitay('Напомнете на просрочените', h`<p>Всеки получава отделно писмо само за своите обекти. Един човек получава най-много едно напомняне на ден за обект.</p>`, 'Изпратете', () => napomni({ prosrocheni: true })),
  napomnyaniya: () => { const vkl = !s.napomnyaniya; pitay(vkl ? 'Включете напомнянията' : 'Изключете напомнянията', h`<p>${vkl ? 'Писмата тръгват сами сутринта след всеки падеж, до собствениците и ползвателите с просрочена вноска.' : 'Писма за просрочени вноски ще тръгват само когато натиснете бутона.'}</p>`, vkl ? 'Включете' : 'Изключете', async () => { await zapishi({ tip: 'napomnyaniya', vkl }); return vkl ? 'Напомнянията са включени.' : 'Напомнянията са изключени.'; }); },
  excel: () => zapaziFayl(`${imeFayl()}.csv`, excel(), 'text/csv'),
  nachisli: (period) => pitay(`Начислете за ${pokazhiPeriod(period)}`, h`<p>Таксите стават дължими за всички ${s.obekti.length} обекта.</p><label class="izbor"><input type="checkbox" name="pismo" checked>Изпратете по имейл на хората с достъп какво дължат</label>`, 'Начислете', async (f) => {
    await zapishi({ tip: 'nachislyavane', period });
    const t = `Таксите за ${pokazhiPeriod(period)} са начислени.`;
    if (!f.pismo) return t;
    try { return `${t} ${await napomni({ period })}`; } catch (g) { return `${t} ${g.message}`; } // таксите вече са записани
  }),
  popravi: (id) => { const x = s.nachisleniya.find((n) => n.id === id); pitay('Поправете начисление', h`<p>${obekt(x.obekt).ime}, ${imeZad(x)}: сега ${format(x.suma)}. Старата сума остава в справката.</p><label for="d-s">Нова сума<input id="d-s" name="suma" inputmode="decimal" required></label>${prichina}`, 'Запишете поправката', async (f) => { const nova = pari(f.suma, true); await zapishi({ tip: 'korektsiya', nachislenie: id, suma: nova - x.suma, prichina: f.prichina }); return 'Начислението е поправено.'; }); },
  storno: (id) => { const p = s.plashtaniya.find((x) => x.nomer === Number(id)); pitay(`Сторнирайте квитанция № ${id}`, h`<p>${obekt(p.obekt).ime}, ${format(p.suma)}. Квитанцията остава, а задължението се връща.</p>${p.myasto === 'kasa' && h`<label for="d-ot">Откъде се връщат парите<select id="d-ot" name="ot">${opts([['kasa', 'От касата'], ['smetki', 'От сметките, парите вече са внесени']])}</select></label>`}${prichina}`, 'Сторнирайте', async (f) => { const z = await zapishi({ tip: 'storno', kam: p.nomer, prichina: f.prichina, otSmetkite: f.ot === 'smetki' }); return `Издадено е сторно № ${z.nomer}.`; }); },
  odobri: (id) => { const r = s.razhodi.get(Number(id)); pitay('Одобрете разхода', h`<p>${r.dostavchik}, ${r.dokument}: ${format(r.suma)} от фонд „${FONDOVE[r.fond]}“.</p>${r.osnovanie && h`<p>${OSNOVANIYA_REMONT[r.osnovanie]}. ${r.reshenie}</p>`}`, `Одобрете ${format(r.suma)}`, async () => { await zapishi({ tip: 'reshenie_razhod', razhod: r.id, odobren: true }); return 'Разходът е одобрен.'; }); },
  otkazhi: (id) => pitay('Откажете разхода', prichina, 'Откажете', async (f) => { await zapishi({ tip: 'reshenie_razhod', razhod: Number(id), odobren: false, prichina: f.prichina }); return 'Разходът е отказан.'; }),
  plati: (id) => { const r = s.razhodi.get(Number(id)); pitay('Отбележете плащането', h`<p>${r.dostavchik}, ${r.dokument}: ${format(r.suma)}. БулВход записва плащането, но не нарежда превод.</p><div class="poleta"><label for="d-m">Платено от<select id="d-m" name="myasto">${opts((r.fond === 'remont' ? ['smetka_remont'] : ['smetka_poddrazhka', 'kasa']).map((m) => [m, `${MESTA[m]}: ${format(saldo(s, { fond: r.fond, myasto: m }))}`]))}</select></label>${dataPole('d-d')}</div>`, 'Отбележете като платен', async (f) => { await zapishi({ tip: 'plati_razhod', razhod: r.id, myasto: f.myasto, data: f.data }); return 'Разходът е платен.'; }); },
  stornoRazhod: (id) => pitay('Сторнирайте разхода', h`<p>Парите се връщат там, откъдето са платени.</p>${prichina}`, 'Сторнирайте', async (f) => { await zapishi({ tip: 'storno_razhod', razhod: Number(id), prichina: f.prichina }); return 'Разходът е сторниран.'; }),
  prehvarli: (id) => { const [fond, ot] = id.split('|'); const ima = saldo(s, { fond, myasto: ot }); pitay(ot === 'kasa' ? 'Внесени в банката' : 'Прехвърлени между сметките', h`<p>От „${MESTA[ot]}“ към „${MESTA[SMETKA_NA[fond]]}“. Запишете го, след като сте внесли или превели парите.</p><div class="poleta"><label for="d-s">Сума<input id="d-s" name="suma" inputmode="decimal" value="${evro(ima)}" required></label>${dataPole('d-d')}</div><label for="d-dok">Вносна бележка или превод, номер<input id="d-dok" name="dokument" required></label>`, 'Запишете', async (f) => { await zapishi({ tip: 'prehvarlyane', fond, ot, suma: pari(f.suma), dokument: f.dokument, data: f.data }); return 'Движението е записано.'; }); },
};

/** Квитанцията за писмо, без да се отваря прозорец. */
async function kvitantsiyaTiho(nomer) {
  const p = s.plashtaniya.find((x) => x.nomer === nomer), el = document.createElement('article');
  if (!v.poshta[p.obekt]) return 0;
  el.className = 'list';
  el.innerHTML = parche(listKvitantsiya(p));
  return (await prati(`${pat}/kvitantsiya`, { nomer, pdf: await pdfZaPismo(el, `kvitantsiya-${nomer}`) })).prateni;
}
const pari = (t, nula = false) => { const c = procheti(t); if (c === null || (c === 0 && !nula)) throw new Greshka('Въведете сума като 24,00.'); return c; };
const izbrani = (form) => { const k = [...form.querySelectorAll('[name=zad]')]; return k.every((x) => x.checked) ? null : k.filter((x) => x.checked).map((x) => x.value); };
const FORMI = {
  prozorets: async (f, el) => { const t = await sled(f, el); zatvori(); return t; },
  izvlechenie: async (f, el) => chetiFayl(el.elements.fayl.files[0], f.myasto),
  kolonite: async (f) => { const k = {}; for (const [x, i] of Object.entries(f)) if (i !== '') k[x] = x === 'osnovanie' ? [Number(i)] : Number(i); if (!stigat(k)) throw new Greshka('Изберете поне датата и сумата.'); return podredi(v.izv.redove, { i: Number(v.izv.glavaRed ?? 0), k }, v.izv.ime, v.izv.myasto); },
  smetni: async (f) => { v.sm = { byudzhet: pari(f.byudzhet) }; return ''; },
  tselSmetka: async (f) => { const n = Number(f.mesetsi); v.smTsel = { suma: pari(f.suma), mesetsi: n }; return ''; },
  plashtane: async (f, el) => { const z = await zapishi({ tip: 'plashtane', obekt: v.obekt, suma: pari(f.suma), myasto: f.myasto, data: f.data, platets: f.platets, izbrani: izbrani(el) }); setTimeout(() => { pokazhiKvitantsiya(z.nomer); if (f.pismo) pratiKvitantsiya(z.nomer); }); return `Издадена е квитанция № ${z.nomer}.`; },
  razhod: async (f, el) => {
    const k = { ...f, tip: 'razhod', suma: pari(f.suma) }, dogovori = (m?.dogovori ?? []).filter((d) => !d.prekraten && (!d.do || d.do >= dnes())).map((d) => ({ ...d, ime: m.kontragenti.find((x) => x.id === d.kontragent)?.ime })), p = proveriRazhod(s, k, dogovori), podpis = JSON.stringify(f);
    if (p.length && el.dataset.vidyano !== podpis) {
      el.dataset.vidyano = podpis;
      $('#r-vnimanie').hidden = false;
      $('#r-vnimanie').innerHTML = parche(h`<div><b>Проверете преди да изпратите</b>${p.map((x) => h`<br>${x}`)}</div>`);
      $('button:not([type])', el).textContent = 'Изпратете въпреки това';
      return undefined;
    }
    await zapishi(k);
    v.nov = null;
    return 'Разходът чака одобрение от домоуправителя.';
  },
  prihod: async (f) => { const z = await zapishi({ ...f, tip: 'prihod', suma: pari(f.suma), myasto: f.kak === 'kasa' ? 'kasa' : SMETKA_NA[f.fond] }); return `Записан е приход № ${z.nomer}.`; },
  priklyuchvane: async (f) => { const z = await zapishi({ tip: 'priklyuchvane', broeno: pari(f.broeno, true), obyasnenie: f.obyasnenie, data: f.data }); return `Касата е приключена до ${pokazhiData(z.data)}`; },
  otchet: async (f) => { await zapishi({ tip: 'otchet', period: v.mesets, izvlecheniya: { smetka_poddrazhka: pari(f.p, true), smetka_remont: pari(f.r, true) } }); return `Отчетът за ${pokazhiPeriod(v.mesets)} е публикуван.`; },
  tsel: async (f) => { const prazna = !f.ime.trim() && !f.suma.trim(); await zapishi({ tip: 'tsel', ime: f.ime, suma: prazna ? 0 : pari(f.suma) }); return prazna ? 'Целта е махната.' : 'Целта е записана. Вижда се на таблото и от живущите.'; },
  nastroyki: async (f) => {
    const n = s.nastroyki;
    const zaplati = n.zaplati.map((z, i) => ({ ...z, suma: pari(f[`z${i}`]) }));
    if (f.zn) zaplati.push({ ot: `${Number(n.zaplati.at(-1).ot.slice(0, 4)) + 1}-01`, suma: pari(f.zn) });
   await zapishi({ tip: 'nastroyki', reshenie: f.reshenie, nastroyki: { nachin: f.nachin, mnozhitel: Number(f.mnozhitel), padezhDen: Number(f.padezhDen), remont: pari(f.remont), byudzhet: n.byudzhet.map((r, i) => ({ ...r, suma: pari(f[`b${i}`], true) })), zaplati } });
    v.period = periodi().length ? sledvasht(periodi().at(-1)) : null;
    return 'Запазено. Вече начислените месеци не се променят.';
  },
};

// ---- рисуване и събития
let t;
function kazhi(x) { clearTimeout(t); $('#saobshtenie').textContent = x; t = setTimeout(() => { $('#saobshtenie').textContent = ''; }, 6000); }
function risuvay() {
  $('#vhod').textContent = `${s.es.ime}, ${s.es.adres}`;
  const chaka = [...s.razhodi.values()].filter((r) => r.st === (v.rolya === 'kasier' ? 'odobren' : 'chaka')).length;
  relsa([[null, [[kamP('tablo'), 'Табло', 'layout-dashboard'], [kamP('kalendar'), 'Календар', 'calendar-days']]], ['Каса', Object.entries(EKRANI).map(([k, x]) => [`#${k}`, x, IKONI[k], k === 'razhodi' && v.rolya !== 'kontrolyor' ? chaka : 0])], ['Още', [[kamP('naemi'), 'Наеми', 'store'], [kamP('kontragenti'), 'Контрагенти', 'handshake'], [kamP('delo'), 'Деловодство', 'folder-open'], [kamP('pomosht'), 'Помощ от БУЛАДМИН', 'life-buoy'], abonament && [abonament, 'Абонамент', 'credit-card']]]], `#${v.ekran}`);
  $('#main').innerHTML = sLenta(v.ekran, ({ plashtaniya, taksi, razhodi, fondove, prevodi, priklyuchvane, izchisleniya, otcheti })[v.ekran]());
  document.title = `${EKRANI[v.ekran]} | БулВход`;
  zhivo();
}
/** Живите сметки, докато касиерът пише. */
function zhivo() {
  const p = $('[data-f=plashtane]');
  if (p) {
    const suma = procheti(p.elements.suma.value), izb = izbrani(p);
    $('#pregled').innerHTML = parche(!suma || izb?.length === 0 ? 'Въведете сума и поне едно задължение.' : predlozhi(s, v.obekt, suma, izb).map((r) => h`<div><span>${r.nachislenie ? imeZad(s.nachisleniya.find((x) => x.id === r.nachislenie)) : `Предплатено, ${r.fond === 'remont' ? 'ремонт' : 'поддържане'}`}</span><span class="n">${format(r.suma)}</span></div>`));
    $('button:not([type])', p).textContent = suma ? `Приемете ${format(suma)}` : 'Приемете плащането';
  }
  const z = $('[data-f=priklyuchvane]');
  if (z) {
    const b = procheti(z.elements.broeno.value), ima = saldo(s, { myasto: 'kasa', kam: z.elements.data.value || dnes() });
    $('#razlika').innerHTML = parche(b === null ? 'Въведете преброената сума.' : b === ima ? znak('ok', 'Излиза точно.') : znak('zle', b > ima ? `${format(b - ima)} повече от записаното` : `${format(ima - b)} по-малко от записаното`));
  }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  b.disabled = true;
  try { await DEYSTVIYA[b.dataset.a](b.dataset.id); } catch (g) { if (g.status === 401) return kamVlizane(); kazhi(g.message); if (g instanceof TypeError) console.error(g); } finally { b.disabled = false; }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const el = e.target, gr = $('.greshka', el), b = $('button:not([type])', el);
  gr.textContent = '';
  b.disabled = true; // едно натискане, един запис
  try { const x = await FORMI[el.dataset.f](Object.fromEntries(new FormData(el)), el); if (x !== undefined) { risuvay(); kazhi(x); } }
  catch (g) { if (g.status === 401) return kamVlizane(); gr.textContent = g.message; gr.scrollIntoView({ block: 'nearest' }); if (g instanceof TypeError) console.error(g); }
  finally { b.disabled = false; }
});
document.addEventListener('input', (e) => {
  const z = e.target.closest('[data-f=priklyuchvane]');
  if (e.target.dataset.kupyura) z.elements.broeno.value = evro(sbor([...z.querySelectorAll('[data-kupyura]')], (k) => Number(k.dataset.kupyura) * Math.max(0, Math.trunc(Number(k.value) || 0))));
  if (e.target.name === 'zad') {
    const p = e.target.form, izb = izbrani(p);
    p.elements.suma.value = evro(sbor(dalzhi(s, v.obekt).filter((x) => !izb || izb.includes(x.id)), (x) => x.ostatak));
  }
  zhivo();
});
document.addEventListener('change', (e) => {
  const c = e.target.dataset.c, izv = e.target.dataset.izv;
  if (izv) { v.izv.prevodi.find((x) => x.id === izv).da = e.target.checked; risuvay(); $(`[data-izv="${izv}"]`)?.focus(); }
  if (e.target.id === 'izv-pisma') v.izv.pisma = e.target.checked;
  if (c === 'fond') $('#r-remont').hidden = e.target.value !== 'remont';
  else if (c) { v[c] = e.target.value; const id = e.target.id; risuvay(); $(`#${id}`)?.focus(); }
});
function ekran() { const x = location.hash.slice(1); v.ekran = EKRANI[x] ? x : 'plashtaniya'; risuvay(); scrollTo(0, 0); }
try {
  const l = await lenta('kasa');
  ({ pat, primer, abonament } = l);
  kamP = (e) => `/portal/?${l.dopalva}#${e}`;
  await Promise.all([zaredi(), zarediOkolo()]);
  addEventListener('hashchange', ekran);
  ekran();
} catch (g) { neTragna(g); }
