// Деловодство: дневникът на документите, документът за задълженията и исканията на собствениците.
import { K, h, $, format, dnes, den, kasa_, pole, izbor, fayl, greshka, prikacheni, faylove, zapishiM, list, pokazhi, broy, obektIme, sobstvenitsi, predsedatel, ima } from './k.js';
import { zn, dva, ko, chipove } from '../../obshto/relsa.js';
import { POSOKI, redLipsa, sastoyanieDok, chakaOtgovor } from '../src/moduli/delo.js';
import { sbor } from '../../kasa/src/pari.js';
import { dalzhi } from '../../kasa/src/dnevnik.js';
import { FONDOVE } from '../../kasa/src/zues.js';
import { qr } from '../../obshto/qr.js';

const vodi = () => K.m.mozhe.vodi;
const nameri = (n) => K.m.dokumenti.find((x) => x.nomer === n);
export const chakashti = () => K.m.dokumenti.filter(chakaOtgovor);
const KAM = (x) => { const id = (spisak, pole) => K.m[spisak].find((y) => pole.some((p) => y[p] === x.nomer))?.id; const s = id('signali', ['dok']), b = id('sabraniya', ['pokana', 'protokol']), n = id('naemi', ['dok']); return s ? `signali/${s}` : b ? `sabraniya/${b}` : n ? `naemi/${n}` : x.vrazka?.vid === 'otchet' ? 'otcheti' : null; };

export function delo() {
  const [a, b] = K.put;
  if (a === 'zadalzheniya' && vodi()) return lipsa(b);
  const x = a && nameri(decodeURIComponent(a));
  if (x) return edin(x);
  const f = K.v.fDelo ?? 'vsichki', q = (K.v.qDelo ?? '').toLowerCase(), vs = [...K.m.dokumenti].reverse(), ch = chakashti();
  const r = vs.filter((y) => (f === 'vsichki' || (f === 'chakat' ? ch.includes(y) : y.posoka === f || (f === 'vt' && y.posoka === 'pr'))) && (!q || `${y.nomer} ${y.otnosno} ${y.ot} ${y.chuzhd ?? ''} ${y.tekst ?? ''}`.toLowerCase().includes(q)));
  const n = (p) => vs.filter((y) => y.posoka === p || (p === 'vt' && y.posoka === 'pr')).length;
  return h`<h1>${ch.length ? `${broy(ch.length, 'документ чака', 'документа чакат')} отговор` : 'Деловодство'}</h1>${vodi() && h`<div class="butoni lb"><button type="button" data-a="deNov" data-id="vh">Входящ документ</button><button type="button" class="vtori" data-a="deNov" data-id="iz">Изходящ документ</button><a class="kopche vtori" href="#delo/zadalzheniya">Документ за задължения</a></div>`}
  ${K.m.iskaniya.length > 0 && vodi() && h`<section class="karta nebe"><h2>Поискани документи за задължения</h2><ul class="spisak">${K.m.iskaniya.map((y) => h`<li><span class="g">${dva(`${y.ot}, ${obektIme(y.obekt)}`, `Поискан на ${den(y.den)}`)}</span><a class="kopche" href="#delo/zadalzheniya/${y.obekt}">Издайте</a></li>`)}</ul></section>`}
  <div class="gl" style="margin:20px 0"><div style="margin:0">${chipove('deFiltar', [['vsichki', 'Всички', vs.length], ['chakat', 'Чакат', ch.length], ['vh', 'Входящи', n('vh')], ['iz', 'Изходящи', n('iz')], ['vt', 'Вътрешни', n('vt')]], f)}</div><form data-f="deTarsi" class="tarsene"><label><span class="skrito">Търсене по номер или дума</span><input name="q" type="search" value="${K.v.qDelo ?? ''}" placeholder="Номер или дума"></label><button class="vtori">Търсете</button></form></div>
  <section class="karta">${r.length ? h`<table class="karti"><thead><tr><th>Номер</th><th>Дата</th><th>Относно</th><th>От или до</th><th>Състояние</th><th></th></tr></thead><tbody>${r.slice(0, K.v.kolkoDelo ?? 50).map((y) => h`<tr><td data-l="Номер"><b style="white-space:nowrap">${y.nomer}</b></td><td data-l="Дата">${kasa_(y.den)}</td><td data-l="Относно"><span>${dva(y.otnosno, [y.chuzhd && `Техен № ${y.chuzhd}`, y.faylove.length && broy(y.faylove.length, 'файл', 'файла')].filter(Boolean).join(', '))}</span></td><td data-l="От или до">${y.ot || '–'}</td><td data-l="Състояние">${zn(...sastoyanieDok(y, dnes()))}</td><td><a href="#delo/${encodeURIComponent(y.nomer)}">Вижте</a></td></tr>`)}</tbody></table>${r.length > (K.v.kolkoDelo ?? 50) && h`<p style="margin:14px 0 0"><button type="button" class="link" data-a="deOshte">Покажете още</button></p>`}` : h`<p>Няма такива документи.</p>`}</section>
  <div class="kol"><section class="karta"><h2>Номерът се дава сам</h2><p style="margin:0">Поканите, протоколите, сигналите, отчетите и декларациите влизат сами. Издаден номер не се трие и не се повтаря. При грешка се анулира с причина.</p></section>${vodi() && h`<section class="karta fo"><h2>За проверка или предаване</h2><p>Описът излиза с всички номера за годината. При смяна на управлението се прилага към приемо-предавателния протокол.</p><div><button type="button" class="vtori" data-a="deOpis">Опис в PDF</button></div></section>`}</div>`;
}
function edin(x) {
  const mozhe = vodi() && !x.anuliran, kam = KAM(x), sp = K.m.spravki.find((y) => y.nomer === x.nomer);
  return h`<p class="nad"><a href="#delo">Деловодство</a></p><h1>${x.nomer}</h1><p class="s">${x.otnosno}</p>${(sp || (mozhe && chakaOtgovor(x))) && h`<div class="butoni lb">${sp && h`<button type="button" data-a="deSpravka" data-id="${x.nomer}">Свалете документа</button>`}${mozhe && chakaOtgovor(x) && h`<button type="button" class="${sp ? 'vtori' : ''}" data-a="dePriklyuchi" data-id="${x.nomer}">Приключете</button>`}</div>`}
  <section class="karta fo"><dl class="danni-red"><dt>Вид</dt><dd>${POSOKI[x.posoka][1]}</dd><dt>Дата</dt><dd>${den(x.den)}</dd><dt>${x.posoka === 'iz' ? 'До' : 'От'}</dt><dd>${x.ot || '–'}</dd>${x.chuzhd && h`<dt>Техен номер</dt><dd>${x.chuzhd}</dd>`}<dt>Вписал</dt><dd>${x.vpisal}</dd><dt>Състояние</dt><dd>${zn(...sastoyanieDok(x, dnes()))}</dd>${x.belezhka && h`<dt>Бележка</dt><dd>${x.belezhka}</dd>`}</dl>${x.tekst && h`<p class="tekst razdel">${x.tekst}</p>`}${faylove(x.faylove)}${kam && h`<p style="margin:0"><a href="#${kam}">Отворете записа</a></p>`}${mozhe && ['dok_nov', 'lipsa_nov'].includes(x.tip) && h`<p style="margin:0"><button type="button" class="link" data-a="deAnuliray" data-id="${x.nomer}">Анулирайте номера</button></p>`}</section>`;
}

// ---- документ за задълженията
const zadNa = (obekt) => (K.kasata ? dalzhi(K.kasata, obekt).map((x) => ({ fond: x.fond, period: x.period, suma: x.ostatak })) : null);
function lipsa(izb) {
  const o = K.s.obekti.find((x) => x.id === (izb ?? K.v.lipsa)) ?? K.s.obekti[0], r = zadNa(o.id), s = sobstvenitsi(o.id), suma = r && sbor(r, (x) => x.suma);
  return h`<p class="nad"><a href="#delo">Деловодство</a></p><h1>${r === null ? `Документ за ${o.ime}` : suma ? `${o.ime} дължи ${format(suma)}` : `${o.ime} няма задължения`}</h1>
  <div class="kol tes"><form data-f="deLipsa" class="karta fo" style="margin:0">${izbor('obekt', 'Обект', K.s.obekti.map((x) => [x.id, x.ime]), o.id, { attr: 'data-pri="lipsa" id="de-ob"' })}${s.length ? izbor('chovek', 'Собственик', s.map((x) => [x.id, x.ime])) : pole('ime', 'Три имена на собственика')}
    ${r && Object.keys(FONDOVE).map((f) => { const y = sbor(r.filter((x) => x.fond === f), (x) => x.suma); return h`<div>${zn(y ? 'zle' : 'ok', `${FONDOVE[f]}: ${format(y)}`)}</div>`; })}<p class="s">Сумите идват направо от касата към днешния ден. Ако има дълг, документът излиза със сумите по месеци.</p>${greshka}<button>Издайте документа</button></form>
  <section class="karta nebe fo"><h2>За какво служи</h2><p>Собственикът го носи при продажба или кредит. Управителният съвет (управителят) го издава по чл. 23, ал. 1, т. 12 ЗУЕС.</p><p>Документът получава изходящ номер и QR код. С кода нотариусът или банката проверяват, че е истински, и към коя дата е. Имена не се показват.</p><p>Собственикът получава писмо и го сваля от „Документи“ в профила си.</p></section></div>`;
}
export function listLipsa(x) {
  const suma = sbor(x.redove, (r) => r.suma), adres = `https://www.bulvhod.eu/proverka/?d=${K.id}.${x.kod}`, u = predsedatel();
  return list(suma ? 'Документ за задълженията' : 'Документ за липса на задължения', `Изх. № ${x.nomer} от ${den(x.den)} По чл. 23, ал. 1, т. 12 ЗУЕС.`, h`<p>Управителният съвет (управителят) на ${K.s.es.ime}, ${K.s.es.adres}, потвърждава, че към <b>${den(x.den)}</b> собственикът на <b>${x.obektIme}, ${x.ime}</b>, ${suma ? h`има задължения към етажната собственост в размер на <b>${format(suma)}</b>.` : 'няма задължения към етажната собственост.'}</p>
  <table><tbody>${x.redove.map((r) => h`<tr><td>${redLipsa(r)}</td><td class="n">${format(r.suma)}</td></tr>`)}${Object.keys(FONDOVE).map((f) => h`<tr class="${x.redove.length ? 'grupa' : ''}"><td>${FONDOVE[f]}</td><td class="n">${format(sbor(x.redove.filter((r) => r.fond === f), (r) => r.suma))}</td></tr>`)}</tbody></table>
  <div class="kutiya"><div><p><b>Проверка на документа</b></p><p>Сканирайте кода или отворете ${adres.replace('https://', '')}</p><p class="s">Издал: ${x.izdal}</p></div>${qr(adres, 'QR код за проверка на документа')}</div><div class="podpisi"><span>${u?.ime ?? 'Председател на управителния съвет (управител)'}</span><span>Подпис и печат, ако има</span></div>`, 'Документ за задълженията към етажната собственост');
}

// ---- за собственика
export function dokumenti() {
  const moi = K.s.obekti.filter((o) => K.s.vrazki.some((v) => v.potrebitel === K.koy && v.obekt === o.id)), sp = [...K.m.spravki].reverse(), prot = K.m.sabraniya.filter((x) => x.protokol).reverse();
  return h`<h1>Документи</h1><div class="butoni lb">${moi.length > 0 && h`<button type="button" data-a="dePoiskay">Поискайте документ за задължения</button>`}</div>
  <div class="kol"><section class="karta"><h2>За задължения</h2>${K.m.iskaniya.map((x) => h`<p>${zn('chaka', `Поискан на ${den(x.den)}`)} ${obektIme(x.obekt)}</p>`)}${sp.length ? h`<ul class="spisak">${sp.map((x) => h`<li>${ko('file-text', 'm')}<span class="g">${dva(`${x.obektIme}, ${x.redove.length ? 'със задължения' : 'без задължения'}`, `${x.nomer} от ${den(x.den)}`)}</span>${x.anuliran ? zn('zle', 'Анулиран') : h`<button type="button" class="link" data-a="deSpravka" data-id="${x.nomer}">Свалете PDF</button>`}</li>`)}</ul>` : !K.m.iskaniya.length && h`<p class="s">Нужен е при продажба или кредит. Домоуправителят го издава, а Вие го сваляте оттук.</p>`}</section>
  <section class="karta"><h2>Протоколи от събрания</h2>${prot.length ? h`<ul class="spisak">${prot.map((x) => h`<li>${ko('gavel', 'm')}<span class="g">${dva(den(x.data), x.protokol)}</span><a href="#sabraniya/${x.id}">Отворете</a></li>`)}</ul>` : h`<p class="s">Още няма.</p>`}<p class="s">Месечните отчети са в <a href="#otcheti">„Отчети“</a>.</p></section></div>`;
}
const opis = () => { const g = dnes().slice(0, 4), r = K.m.dokumenti.filter((x) => x.den.startsWith(g)); return list(`Опис на документите за ${g} г.`, `Към ${den(dnes())} Общо ${broy(r.length, 'документ', 'документа')}.`, h`<table><thead><tr><th>Номер</th><th>Дата</th><th>Относно</th><th>От или до</th><th>Състояние</th></tr></thead><tbody>${r.map((x) => h`<tr><td class="d">${x.nomer}</td><td class="d">${kasa_(x.den)}</td><td>${x.otnosno}</td><td>${x.ot}</td><td>${sastoyanieDok(x, dnes())[1]}</td></tr>`)}</tbody></table><div class="podpisi"><span>Предал</span><span>Приел</span></div>`, 'Опис на документи'); };

export const deystviya = {
  deFiltar: (f) => { K.v.fDelo = f; K.v.kolkoDelo = 50; K.risuvay(); },
  deOshte: () => { K.v.kolkoDelo = (K.v.kolkoDelo ?? 50) + 100; K.risuvay(); },
  deOpis: () => pokazhi(opis(), `opis-${dnes().slice(0, 4)}`),
  deSpravka: (n) => { const x = K.m.spravki.find((y) => y.nomer === n); return pokazhi(listLipsa(x), `zadalzheniya-${x.nomer}`); },
  deNov: (posoka) => K.pitay(posoka === 'vh' ? 'Входящ документ' : 'Изходящ документ', h`${izbor('posoka', 'Вид', [['vh', 'Входящ'], ['iz', 'Изходящ'], ['vt', 'Вътрешен']], posoka)}${pole('otnosno', 'Относно', { attr: 'maxlength="200"' })}<div class="poleta">${pole('ot', posoka === 'vh' ? 'От кого' : 'До кого', { attr: 'maxlength="160"' })}${pole('chuzhd', 'Техен номер', { nezad: true })}${ima('srokove') && pole('srok', 'Срок за отговор', { tip: 'date', nezad: true })}</div>${pole('tekst', 'Съдържание или бележка', { tip: 'dalag', nezad: true })}${fayl('Сканираният документ')}`, 'Заведете', async (f, el) => { await zapishiM('dok_nov', { ...f, srok: f.srok || null, faylove: await prikacheni(el) }); return `Заведен е под № ${K.m.dokumenti.at(-1).nomer}.`; }),
  dePriklyuchi: (n) => K.pitay(`Приключете ${n}`, pole('belezhka', 'Какво е направено', { nezad: true }), 'Приключете', async (f) => { await zapishiM('dok_priklyuchi', { nomer: n, belezhka: f.belezhka }); return 'Документът е приключен.'; }),
  deAnuliray: (n) => K.pitay(`Анулирайте ${n}`, pole('prichina', 'Причина', { pod: 'Номерът остава в дневника.' }), 'Анулирайте', async (f) => { await zapishiM('dok_anuliray', { nomer: n, prichina: f.prichina }); return 'Номерът е анулиран.'; }),
  dePoiskay: () => { const moi = K.s.obekti.filter((o) => K.s.vrazki.some((v) => v.potrebitel === K.koy && v.obekt === o.id)); return K.pitay('Документ за задължения', h`${izbor('obekt', 'За кой обект', moi.map((o) => [o.id, o.ime]))}<p class="s">Домоуправителят го издава, а Вие получавате писмо, когато е готов.</p>`, 'Поискайте', async (f) => { await zapishiM('dok_iskane', { obekt: f.obekt }); return 'Искането е изпратено.'; }); },
};
export const formi = {
  deTarsi: async (f) => { K.v.qDelo = f.q.trim(); return K.v.qDelo ? `Търсене: ${K.v.qDelo}` : ''; },
  deLipsa: async (f) => { await zapishiM('lipsa_nov', { obekt: f.obekt, chovek: f.chovek || null, ime: f.ime }); const x = K.m.spravki.at(-1); location.hash = `delo/${encodeURIComponent(x.nomer)}`; pokazhi(listLipsa(x), `zadalzheniya-${x.nomer}`); return `Издаден е № ${x.nomer}. Собственикът получава писмо.`; },
};
export const pri = { lipsa: (el) => { K.v.lipsa = el.value; if (K.put[1]) location.hash = `delo/zadalzheniya/${el.value}`; else K.risuvay(); } };
