// Декларациите за домовата книга: своите, въведените от хартия или имейл, и списъкът за управлението.
import { K, h, $, opts, Html, format, dnes, den, pole, izbor, fayl, greshka, prikacheni, zapishiM, list, pokazhi, broy, faylove } from './k.js';
import { zn, dva, plochki, chipove } from '../../obshto/relsa.js';
import { svaliList } from '../../kasa/src/svali.js';
import { pokazhiProcent } from '../../kasa/src/taksi.js';
import { moiteObekti, knigata, horaV, Greshka } from '../src/portal.js';
import { POVODI, NACHINI, razdeliIme } from '../src/deklaratsii.js';
import { moga } from '../src/prava.js';
import { plyusDni } from '../src/srokove.js';

const moga_ = (d) => moga(K.s, K.koy, d, { dnes: dnes() });
const kvm = (x) => `${String(x).replace('.', ',')} м²`;
const chisla = (x) => String(x).replace('.', ',');
const obekt = (id) => K.s.obekti.find((o) => o.id === id);
const moi = () => moiteObekti(K.s, K.koy, dnes());

// ---- за собственика
export function moite() {
  if (K.v.obekt) return forma();
  const m = moi();
  return h`<h1>${m.length === 1 ? 'Вашият обект' : `Вашите ${m.length} обекта`}</h1><p class="s">Виждате само обектите, за които домоуправителят Ви е дал достъп.</p><div class="apartamenti">${m.map((o) => {
    const p = o.deklaratsii.at(-1);
    return h`<section class="karta"><div><h2>${o.ime}</h2><p class="s">${o.etazh ? `Етаж ${o.etazh}` : 'Партер'}. ${o.rolya === 'polzvatel' ? 'Ползвател' : 'Собственик'} от ${den(o.ot)}</p></div>
    <dl class="kade"><div><dt>Идеални части</dt><dd>${pokazhiProcent(o.idealni)}</dd></div><div><dt>Площ</dt><dd>${kvm(o.plosht)}</dd></div><div><dt>Задължения към входа</dt><dd>${format(K.dalgove[o.id])}</dd></div></dl>
    <div><h3 style="margin-top:0">Декларация за книгата</h3>${zn(o.deklaratsiya.st, o.deklaratsiya.tekst)}</div>
    <div class="butoni">${p?.st !== 'podadena' && h`<button type="button" data-a="dkPopalni" data-id="${o.id}">${!p ? 'Попълнете декларация' : p.st === 'varnata' ? 'Поправете декларацията' : 'Подайте промяна'}</button>`}${p && h`<button type="button" class="vtori" data-a="dkVizh" data-id="${p.id}">Вижте подадената</button>`}</div></section>`;
  })}</div>`;
}

// ---- формата
const IMENA = [['sobstveno', 'Собствено име'], ['bashtino', 'Бащино име'], ['familno', 'Фамилно име']];
const REDOVE = {
  sasobstvenitsi: { ime: 'съсобственик', imena: true, poleta: [['firma', 'Или фирма']] },
  domakinstvo: { ime: 'човек', imena: true, poleta: [] },
  otsastvie: { ime: 'отсъствие', poleta: [['koy', 'Кой'], ['ot', 'От', 'date'], ['do', 'До', 'date']] },
  obitateli: { ime: 'обитател', imena: true, poleta: [['firma', 'Или фирма'], ['domakinstvo', 'Живеят с него (имена, със запетая)'], ['ot', 'Живее от', 'date'], ['do', 'До (ако се е изнесъл)', 'date']] },
  zhivotni: { ime: 'животно', poleta: [['vid', 'Вид'], ['broy', 'Брой', 'number'], ['pasport', 'Паспорт № (за куче)']] },
};
const SPISATSI = ['sasobstvenitsi', 'domakinstvo', 'obitateli'];
/** Нова декларация започва от последната подадена; без такава от данните за обекта. */
export function novaChernova({ obekt: o, chovek, rolya, ot, posledna }) {
  const p = posledna?.danni;
  if (!p) return { povod: 'pridobivane', vid: 'chovek', ...razdeliIme(chovek), imeyl: chovek?.imeyl ?? '', ot: ot ?? dnes(), zhivee: true, plosht: chisla(o.plosht), prednaznachenie: o.prednaznachenie, idealni: chisla(o.idealni / 1000), sasobstvenitsi: [], domakinstvo: [], otsastvie: [], obitateli: [], zhivotni: [], deca: 0, rolya };
  const c = structuredClone(p);
  for (const k of SPISATSI) c[k] = c[k].map((r) => (r.firma ? { ...r, firma: r.ime } : { ...r, ...razdeliIme(r) }));
  return { ...c, povod: posledna.st === 'varnata' ? p.povod : 'promyana', vid: p.podatel.vid, ...(p.podatel.vid === 'firma' ? { ime: p.podatel.ime } : razdeliIme(p.podatel)), eik: p.podatel.eik, plosht: chisla(p.plosht), idealni: chisla(p.idealni / 1000) };
}
const imenata = (id, r, zadalzhitelno) => h`${IMENA.map(([p, t]) => h`<label for="${id}${p}">${t}<input id="${id}${p}" name="${id}${p}" value="${r[p] ?? ''}" autocomplete="off" ${zadalzhitelno && p !== 'bashtino' ? 'required' : ''}></label>`)}<label class="izbor bez-b"><input type="checkbox" name="${id}bezBashtino" ${r.bezBashtino ? 'checked' : ''}>Няма бащино име по документ</label>`;
function redove(k) {
  const { ime, imena, poleta } = REDOVE[k];
  return h`${K.v.chernova[k].map((r, i) => h`<div class="red-pole">${imena && imenata(`${k}|${i}|`, r)}${poleta.map(([p, t, tip]) => h`<label for="${k}-${i}-${p}">${t}<input id="${k}-${i}-${p}" name="${k}|${i}|${p}" type="${tip ?? 'text'}" ${tip === 'number' ? new Html('min="1" max="99"') : ''} value="${r[p] ?? ''}" autocomplete="off"></label>`)}<button type="button" class="vtori" data-a="dkMahni" data-id="${k}|${i}" aria-label="Махнете ${ime} ${i + 1}">Махнете</button></div>`)}
  <div><button type="button" class="link" data-a="dkDobavi" data-id="${k}">Добавете ${ime}</button></div>`;
}
function forma() {
  const za = K.v.za, o = za ? obekt(za.obekt) : moi().find((x) => x.id === K.v.obekt), c = K.v.chernova, polzvatel = (za ? c.rolya : o.rolya) === 'polzvatel';
  return h`<button type="button" class="link" data-a="dkNazad">${za ? 'Декларации' : 'Към обектите'}</button><h1>${za ? `Получена декларация за ${o.ime}` : `Декларация за ${o.ime}`}</h1>
  <p class="s">${za ? 'Въведете каквото пише в нея. Остава записано кой я е въвел и как е получена.' : 'За книгата на етажната собственост, по чл. 7, ал. 3 ЗУЕС. Подава се до 15 дни от придобиването, отдаването под наем или промяната.'}</p>
  <form class="dalga" data-f="${za ? 'dkZa' : 'dkSvoya'}">
    ${za && h`<section class="karta fo"><h2>Как е получена</h2>${plochki('nachin', Object.entries(NACHINI), c.nachin ?? 'hartiya')}<div class="poleta"><label>Получена на<input type="date" name="poluchena" value="${c.poluchena ?? dnes()}" max="${dnes()}" required></label><label>Имейл, от който е дошла <small>(ако е по имейл)</small><input type="email" name="otImeyl" value="${c.otImeyl ?? za.imeyl ?? ''}"></label>${!za.vrazka && h`<label>Качество<select name="rolya" id="k-rolya" data-pri="dekVid">${opts([['sobstvenik', 'Собственик'], ['polzvatel', 'Ползвател']], c.rolya)}</select></label>`}</div>
      <p class="s">Подпис не е нужен само когато имейлът е от адрес, който вече е в книгата (чл. 7, ал. 3 ЗУЕС). От друг адрес декларацията е с електронен подпис.</p>${fayl('Снимка или PDF на декларацията')}</section>`}
    <section class="karta fo"><h2>Обектът</h2><label for="k-povod">${za ? 'Повод' : 'Защо я подавате'}<select id="k-povod" name="povod">${opts(Object.entries(POVODI), c.povod)}</select></label><div class="poleta">
      <label for="k-pl">Застроена площ, м²<input id="k-pl" name="plosht" inputmode="decimal" value="${c.plosht}" required></label>
      <label for="k-pr">Предназначение<input id="k-pr" name="prednaznachenie" value="${c.prednaznachenie}" required></label>
      <label for="k-id">Идеални части, %<input id="k-id" name="idealni" inputmode="decimal" value="${c.idealni}" required></label></div>
      <p class="s">Както са в документа за собственост.</p></section>
    <section class="karta fo"><h2>${polzvatel ? 'Ползвател' : 'Собственик'}</h2><label for="k-vid">${za ? 'Подадена от' : 'Подавате като'}<select id="k-vid" name="vid" data-pri="dekVid">${opts([['chovek', 'Човек'], ['firma', 'Фирма']], c.vid)}</select></label>
      <div class="poleta tri">${c.vid === 'firma' ? h`<label for="k-ime">Наименование<input id="k-ime" name="ime" value="${c.ime ?? ''}" required></label><label for="k-eik">ЕИК или БУЛСТАТ<input id="k-eik" name="eik" inputmode="numeric" value="${c.eik ?? ''}" required></label>` : imenata('', c, true)}</div><div class="poleta">
      <label for="k-ot">Ползва обекта от<input type="date" id="k-ot" name="ot" value="${c.ot}" required></label>
      <label for="k-im">Имейл за уведомяване <small>(ако има)</small><input type="email" id="k-im" name="imeyl" value="${c.imeyl ?? ''}"></label></div>
      ${c.vid !== 'firma' && h`<label class="izbor"><input type="checkbox" name="zhivee" ${c.zhivee ? 'checked' : ''}>Живее в този обект</label>`}
      ${polzvatel && h`<label for="k-prava">Какво е уговорено със собственика за общите части<textarea id="k-prava" name="prava" rows="2">${c.prava ?? ''}</textarea><small>Например кой плаща таксите. Без ЕГН, номер на документ или здравни данни.</small></label>`}</section>
    ${!polzvatel && h`<section class="karta fo"><h2>Съсобственици</h2>${redove('sasobstvenitsi')}</section>`}
    <section class="karta fo"><h2>Домакинство</h2><p class="s">Живеят заедно с ${za ? 'подателя' : 'Вас'}, без ${za ? 'него' : 'самите Вас'}.</p>${redove('domakinstvo')}</section>
    <section class="karta fo"><h2>Обитатели</h2><p class="s">Наематели и други хора, които живеят тук самостоятелно повече от 30 дни.</p>${redove('obitateli')}</section>
    <section class="karta fo"><h2>Кога обектът не се ползва</h2><p class="s">Периодите се виждат само от управителния съвет и контрольора.</p>${redove('otsastvie')}</section>
    <section class="karta fo"><h2>Животни, които се извеждат</h2>${redove('zhivotni')}</section>
    <section class="karta fo"><h2>За таксата</h2><label for="k-deca">Колко от вписаните са деца под 6 години<input id="k-deca" name="deca" type="number" min="0" max="20" value="${c.deca}"></label><p class="s">Не се вписва в книгата. За деца под 6 години не се плаща поддържане (чл. 51, ал. 2).</p></section>
    ${!za && h`<label class="izbor"><input type="checkbox" name="verno" required>Данните са верни</label>
    <p class="s">Подаването е задължение по закон, затова не искаме съгласие. Декларацията виждат Вие, управителният съвет, контрольорът и органите по чл. 7, ал. 4 ЗУЕС.</p>`}
    ${greshka}<div class="butoni"><button>${za ? 'Запишете и продължете' : 'Подайте декларацията'}</button><button type="button" class="vtori" data-a="dkNazad">Откажете се</button></div></form>`;
}
/** Попълненото във формата, заедно с редовете „списък|номер|поле“. */
function cheti(form) {
  const d = { sasobstvenitsi: [], domakinstvo: [], otsastvie: [], obitateli: [], zhivotni: [], zhivee: false, verno: false, bezBashtino: false };
  for (const [k, x] of new FormData(form)) {
    if (k === 'faylove') continue;
    const [spisak, i, p] = k.split('|');
    if (p) (d[spisak][i] ??= {})[p] = x; else d[k] = x;
  }
  for (const k of Object.keys(REDOVE)) d[k] = Array.from(d[k], (x) => x ?? {});
  return d;
}
const zapomni = () => { const f = $('[data-f=dkZa], [data-f=dkSvoya]'); if (f) K.v.chernova = { ...K.v.chernova, ...cheti(f) }; };

// ---- списъкът за управлението
const FILTRI = [['vsichki', 'Всички'], ['lipsvat', 'Липсват'], ['chakat', 'Чакат'], ['vpisani', 'Вписани']];
/** Хората и обектите без никой, с последната декларация и какво следва. */
export function redoveKniga() {
  const r = knigata(K.s, K.koy, dnes()).map((x) => { const p = x.deklaratsii.at(-1); return { ...x, p, vid: p?.st === 'podadena' ? 'chakat' : p?.st === 'vpisana' ? 'vpisani' : 'lipsvat' }; });
  const bez = K.s.obekti.filter((o) => !r.some((x) => x.obekt.id === o.id && x.vrazka.rolya === 'sobstvenik')).map((o) => ({ obekt: o, chovek: null, vrazka: null, p: null, vid: 'lipsvat' }));
  return [...r, ...bez].sort((a, b) => ({ chakat: 0, lipsvat: 1, vpisani: 2 })[a.vid] - ({ chakat: 0, lipsvat: 1, vpisani: 2 })[b.vid]);
}
export const napomnyemi = (r) => r.filter((x) => x.srok && x.chovek?.imeyl && K.m?.napomneni[x.vrazka.id] !== dnes());
export function kniga() {
  if (K.v.za) return forma();
  const vs = redoveKniga(), n = (k) => vs.filter((x) => k === 'vsichki' || x.vid === k).length, f = K.v.fKniga ?? 'vsichki', r = vs.filter((x) => f === 'vsichki' || x.vid === f), vpisva = moga_('deklaratsiya.vpishi'), nap = napomnyemi(vs), chakat = n('chakat'), lipsvat = n('lipsvat');
  const st = (x) => (!x.chovek ? ['zle', 'Няма декларация и няма човек'] : x.vid === 'chakat' ? ['chaka', 'Чака вписване'] : x.vid === 'vpisani' ? ['ok', `Вписана на ${den(x.p.vpisanaNa)}`] : x.p?.st === 'varnata' ? ['zle', 'Върната за поправка'] : x.srok < dnes() ? ['zle', `Срокът изтече на ${den(x.srok)}`] : ['chaka', `Срок до ${den(x.srok)}`]);
  return h`<h1>${lipsvat ? `${lipsvat === 1 ? 'Липсва 1 декларация' : `Липсват ${lipsvat} декларации`}${chakat ? `, ${chakat} ${chakat === 1 ? 'чака' : 'чакат'} вписване` : ''}` : chakat ? `${broy(chakat, 'декларация чака', 'декларации чакат')} вписване` : 'Всички декларации са вписани'}</h1><p class="s">Книгата съдържа лични данни. Достъп имат управителният съвет и контролът (чл. 7, ал. 4 ЗУЕС).${!vpisva && ' Вписва само председателят или управителят.'}</p>${vpisva && h`<div class="butoni lb"><button type="button" data-a="dkVavedi">Въведете получена декларация</button>${nap.length > 0 && h`<button type="button" class="vtori" data-a="dkNapomniVsichki">Напомнете на ${broy(nap.length, 'човек', 'души')}</button>`}</div>`}
  ${chipove('dkFiltar', FILTRI.map(([k, t]) => [k, t, n(k)]), f)}
  <section class="karta">${r.length ? h`<table class="karti"><thead><tr><th>Обект</th><th>Кой</th><th>Състояние</th><th>Как е подадена</th><th></th></tr></thead><tbody>${r.map((x) => h`<tr><td data-l="Обект"><b>${x.obekt.ime}</b></td><td data-l="Кой"><span>${x.chovek ? dva(x.chovek.ime, x.vrazka.rolya === 'polzvatel' ? 'ползвател' : 'собственик') : h`<span class="s">Няма вписан собственик</span>`}</span></td><td data-l="Състояние">${zn(...st(x))}</td><td data-l="Как е подадена">${x.p ? { hartiya: 'На хартия', imeyl: 'По имейл', drug: 'По имейл, с е-подпис' }[x.p.nachin] ?? 'В платформата' : '–'}</td><td><span class="deystvia">${x.p && h`<button type="button" class="${x.vid === 'chakat' && vpisva ? '' : 'link'}" data-a="dkVizh" data-id="${x.p.id}">${x.vid === 'chakat' && vpisva ? 'Прегледайте' : 'Вижте'}</button>`}${vpisva && x.vid !== 'chakat' && h`<button type="button" class="link" data-a="dkVavedi" data-id="${x.vrazka?.id ?? `o|${x.obekt.id}`}">Въведете</button>`}${vpisva && nap.includes(x) && h`<button type="button" class="link" data-a="dkNapomni" data-id="${x.vrazka.id}">Напомнете</button>`}${vpisva && x.vid === 'lipsvat' && !x.chovek?.imeyl && h`<button type="button" class="link" data-a="dkObyava" data-id="${x.obekt.id}">Обява за печат</button>`}</span></td></tr>`)}</tbody></table>` : h`<p>Няма такива.</p>`}</section>
  <div class="kol"><section class="karta fo">${K.m.granitsi.avtomatichno > 0 ? h`<h2>Напомнянията тръгват и сами</h2><p>Първото е 5 дни преди края на 15-дневния срок, второто в деня след него, а после по едно на месец, още два пъти.</p>` : h`<h2>Напомняте с един бутон</h2><p>В план „Разширен“ напомнянията тръгват и сами, преди и след срока.</p>`}<p>За човек без имейл пускате обявата в пощенската кутия.</p></section><section class="karta fo"><h2>Ако никой не подаде</h2><p>За неподадена декларация законът предвижда глоба, която налага кметът (чл. 55, ал. 3 и чл. 57 ЗУЕС). Напомнянията остават като доказателство.</p></section></div>`;
}
/** Листът следва реда и полетата на утвърдения образец. */
export function listDeklaratsiya(d) {
  const o = obekt(d.obekt), x = d.danni;
  const litse = x.podatel.ime + (x.podatel.eik && `, ЕИК ${x.podatel.eik}`);
  const domakinstvo = x.domakinstvo.map((r) => r.ime).join(', ') || '–';
  const ots = x.otsastvie.map((r) => `${r.koy}: ${den(r.ot)} до ${den(r.do)}`).join('; ');
  const tabl = (glava, redove) => h`<table><thead><tr>${glava.map((t) => h`<th>${t}</th>`)}</tr></thead><tbody>${redove.length ? redove.map((r) => h`<tr>${r.map((t) => h`<td>${t}</td>`)}</tr>`) : h`<tr><td colspan="${glava.length}">Няма</td></tr>`}</tbody></table>`;
  return h`<article class="list" id="dz"><header><img src="/brand/logos/bulvhod-logo-color.svg" alt="БулВход"><p>${K.s.es.adres}</p></header>
  <h2>Декларация за вписване в книгата на етажната собственост</h2><p class="s">По чл. 7, ал. 3 ЗУЕС и образеца, утвърден със Заповед № РД-02-14-1294 от 1 декември 2023 г. на министъра на регионалното развитие и благоустройството. ${d.nachin ? `Получена ${{ hartiya: 'на хартия', imeyl: `по имейл от ${d.otImeyl}`, drug: `по имейл от ${d.otImeyl}, с електронен подпис` }[d.nachin]} на` : 'Подадена на'} ${den(d.data)} ${POVODI[x.povod]}.</p>
  <table><tbody><tr><td>1. Местонахождение</td><td>${o.etazh ? `етаж ${o.etazh}` : 'партер'}, ${o.ime}</td></tr><tr><td>2. Застроена площ</td><td>${kvm(x.plosht)}</td></tr><tr><td>3. Предназначение</td><td>${x.prednaznachenie}</td></tr><tr><td>4. Идеални части</td><td>${pokazhiProcent(x.idealni)}</td></tr></tbody></table>
  <h3>I. Собственик</h3>${tabl(['Име', 'Домакинство', 'Ползва от', 'Имейл и време без ползване'], x.rolya === 'sobstvenik' ? [[litse, domakinstvo, den(x.ot), [x.imeyl, ots, x.zhivee ? '' : 'не живее в обекта'].filter(Boolean).join('; ') || '–'], ...x.sasobstvenitsi.map((r) => [r.ime, '', '', ''])] : [])}
  <h3>II. Ползвател</h3>${tabl(['Име', 'Домакинство', 'Ползва от', 'Имейл и време без ползване', 'Права и задължения'], x.rolya === 'polzvatel' ? [[litse, domakinstvo, den(x.ot), [x.imeyl, ots].filter(Boolean).join('; ') || '–', x.prava || '–']] : [])}
  <h3>III. Обитатели</h3>${tabl(['Име', 'Домакинство', 'Вписан от', 'Отписан на'], x.obitateli.map((r) => [r.ime, r.domakinstvo || '–', den(r.ot), r.do ? den(r.do) : '–']))}
  <h3>IV. Животни, които се извеждат</h3>${tabl(['Вид', 'Брой', 'Паспорт № (за куче)'], x.zhivotni.map((r) => [r.vid, String(r.broy), r.pasport || '–']))}
  ${d.st === 'vpisana' && h`<p style="margin-top:14px">Вписана в книгата на ${den(d.vpisanaNa)}</p>`}
  <h3>Дата на съставяне: ${den(d.data)}</h3>${podpisi([[x.rolya === 'polzvatel' ? 'Ползвател' : 'Собственик', [x.podatel, ...x.sasobstvenitsi].map((r) => r.ime).join(', ')], ['Обитател', x.obitateli.map((r) => r.ime).join(', ')], ['Председател на управителния съвет (управител)', '']])}
  <h3>Промени</h3><table><thead><tr><th>Дата на вписване</th><th>Вписана промяна</th><th>Деклариращ, име и подпис</th><th>Председател (управител), име и подпис</th></tr></thead><tbody><tr class="prazen"><td></td><td></td><td></td><td></td></tr></tbody></table>
  <p class="s">При промяна се попълват само редовете, в които има такава.</p></article>`;
}
const podpisi = (redove) => h`<table><thead><tr><th>Качество</th><th>Три имена</th><th>Подпис</th></tr></thead><tbody>${redove.map(([k, ime]) => h`<tr class="prazen"><td>${k}</td><td>${ime}</td><td></td></tr>`)}</tbody></table>`;

/** Своята декларация вижда подателят, чуждата само който има достъп до книгата. */
function nameri(id) {
  const d = [...moi().flatMap((o) => o.deklaratsii), ...(moga_('kniga.vizh') ? knigata(K.s, K.koy, dnes()).flatMap((x) => x.deklaratsii) : [])].find((x) => x.id === Number(id));
  if (!d) throw new Greshka('Нямате достъп до тази декларация.');
  return d;
}
const obyava = (o) => list('Покана за подаване на декларация', `До собственика на ${o.ime}. ${den(dnes())}`, h`<p>В книгата на етажната собственост няма декларация за <b>${o.ime}</b>. Законът задължава всеки собственик и ползвател да я подаде до 15 дни от придобиването или от промяна в данните (чл. 7, ал. 3 ЗУЕС).</p><p>Моля, подайте я до <b>${den(plyusDni(dnes(), 15))}</b> по един от трите начина:</p><p>1. На хартия, подписана, лично при домоуправителя или в пощенската му кутия.</p><p>2. По имейл от адрес, който вече е вписан в книгата.</p><p>3. В www.bulvhod.eu, след като поискате достъп от домоуправителя.</p><p>За неподадена декларация законът предвижда глоба (чл. 55, ал. 3 ЗУЕС).</p><p>Празен образец получавате от домоуправителя.</p><div class="podpisi"><span>Председател на управителния съвет (управител)</span></div>`, 'Покана за подаване на декларация');

const zatvoriForma = () => { K.v.obekt = K.v.chernova = K.v.za = null; };
const otvori = (za, c) => { K.v.za = za; K.v.chernova = c; K.risuvay(); scrollTo(0, 0); };
export const deystviya = {
  dkFiltar: (k) => { K.v.fKniga = k; K.risuvay(); $(`[data-a=dkFiltar][data-id=${k}]`)?.focus(); },
  dkPopalni: (id) => { const o = moi().find((x) => x.id === id); K.v.obekt = id; otvori(null, novaChernova({ obekt: o, chovek: K.s.hora.find((x) => x.id === K.koy), ot: o.ot, rolya: o.rolya, posledna: o.deklaratsii.at(-1) })); },
  dkNazad: () => { zatvoriForma(); K.risuvay(); scrollTo(0, 0); },
  dkDobavi: (k) => { zapomni(); K.v.chernova[k].push({}); K.risuvay(); const i = K.v.chernova[k].length - 1; $(`[name="${k}|${i}|${REDOVE[k].imena ? 'sobstveno' : REDOVE[k].poleta[0][0]}"]`).focus(); },
  dkMahni: (id) => { const [k, i] = id.split('|'); zapomni(); K.v.chernova[k].splice(Number(i), 1); K.risuvay(); $(`[data-a=dkDobavi][data-id=${k}]`).focus(); },
  dkVavedi: (id) => {
    if (!id) {
      const r = redoveKniga().filter((x) => x.vid !== 'chakat');
      return K.pitay('Чия е декларацията', h`${izbor('koy', 'Обект и човек', [...r.filter((x) => x.vrazka).map((x) => [x.vrazka.id, `${x.obekt.ime}, ${x.chovek.ime}`]), ...K.s.obekti.map((o) => [`o|${o.id}`, `${o.ime}, друг човек`])], '', { prazno: 'Изберете', attr: 'required' })}<p class="s">Ако подателят го няма в списъка, изберете „друг човек“ към обекта.</p>`, 'Продължете', async (f) => { deystviya.dkVavedi(f.koy); return ''; });
    }
    if (id.startsWith('o|')) { const o = obekt(id.slice(2)); return otvori({ obekt: o.id }, novaChernova({ obekt: o, chovek: null, rolya: 'sobstvenik' })); }
    const x = knigata(K.s, K.koy, dnes()).find((y) => y.vrazka.id === id);
    return otvori({ obekt: x.obekt.id, vrazka: id, imeyl: x.chovek.imeyl }, novaChernova({ obekt: x.obekt, chovek: x.chovek, ot: x.vrazka.ot, rolya: x.vrazka.rolya, posledna: x.deklaratsii.at(-1) }));
  },
  dkNapomni: async (id) => { await zapishiM('dekl_napomni', { vrazki: [id] }); K.risuvay(); K.kazhi('Напомнянето тръгна.'); },
  dkNapomniVsichki: () => { const r = napomnyemi(redoveKniga()); return K.pitay('Напомнете за декларациите', h`<p>Писмо получават: ${r.map((x) => `${x.chovek.ime} (${x.obekt.ime})`).join(', ')}.</p>`, 'Изпратете', async () => { await zapishiM('dekl_napomni', { vrazki: r.map((x) => x.vrazka.id) }); return 'Напомнянията тръгнаха.'; }); },
  dkObyava: (id) => pokazhi(obyava(obekt(id)), `deklaratsiya-pokana-${id}`),
  dkVizh: (id) => {
    const d = nameri(id), vpisva = d.st === 'podadena' && moga_('deklaratsiya.vpishi'), o = obekt(d.obekt), x = d.danni, skan = K.m?.dokumenti.find((y) => y.vrazka?.vid === 'deklaratsiya' && y.vrazka.id === d.id);
    const razliki = [x.idealni !== o.idealni && `идеални части ${pokazhiProcent(x.idealni)}, а при Вас са ${pokazhiProcent(o.idealni)}`, x.plosht !== o.plosht && `площ ${kvm(x.plosht)}, а при Вас е ${kvm(o.plosht)}`].filter(Boolean);
    K.otvori(h`${listDeklaratsiya(d)}${vpisva && razliki.length > 0 && h`<div class="vnimanie">Декларирано е друго: ${razliki.join('; ')}. Вписването не променя данните на обекта.</div>`}${skan?.faylove.length > 0 && h`<div class="vnimanie"><span>Получената декларация, № ${skan.nomer}</span>${faylove(skan.faylove)}</div>`}
    <div class="butoni">${vpisva && h`<button type="button" data-a="dkVpishi" data-id="${d.id}">Впишете в книгата</button><button type="button" class="vtori" data-a="dkVarni" data-id="${d.id}">Върнете за поправка</button>`}<button type="button" class="vtori" data-a="dkSvali" data-id="${d.id}">Свалете PDF</button><button type="button" class="vtori" data-a="zatvori">Затворете</button></div>`, null, true);
  },
  dkSvali: (id) => svaliList($('#prozorets .list'), `deklaratsiya-${id}`),
  dkVpishi: (id) => {
    const d = nameri(id), n = horaV(K.s, d.obekt, d.id, dnes()), sega = K.broyki[d.obekt];
    const p = (k, t) => h`<label for="n-${k}">${t}<input id="n-${k}" name="${k}" type="number" min="0" max="99" value="${n[k]}" required><small>Сега в касата: ${sega[k]}</small></label>`;
    K.pitay(`Впишете декларацията за ${obekt(d.obekt).ime}`, h`<p>По тези числа се смятат следващите такси. Вече начислените месеци не се променят.</p><div class="poleta">${p('lica', 'Живеещи')}${p('deca', 'От тях под 6 години')}${p('zhivotni', 'Животни')}</div>`, 'Впишете', async (f) => {
      await K.zapishiPortal({ tip: 'vpishi', id: d.id, lica: Number(f.lica), deca: Number(f.deca), zhivotni: Number(f.zhivotni) });
      return 'Декларацията е вписана в книгата.';
    });
  },
  dkVarni: (id) => K.pitay('Върнете за поправка', pole('prichina', 'Какво да се поправи', { tip: 'dalag', pod: 'Ще го види този, който е подал декларацията.' }), 'Върнете декларацията', async (f) => { await K.zapishiPortal({ tip: 'varni', id: Number(id), prichina: f.prichina }); return 'Декларацията е върната за поправка.'; }),
};
export const formi = {
  dkSvoya: async (f, el) => { await K.zapishiPortal({ tip: 'deklaratsiya', obekt: K.v.obekt, danni: cheti(el) }); zatvoriForma(); scrollTo(0, 0); return 'Декларацията е подадена. Домоуправителят ще я впише в книгата.'; },
  dkZa: async (f, el) => {
    const { nachin, poluchena, otImeyl, rolya, ...danni } = cheti(el), za = K.v.za;
    await K.zapishiPortal({ tip: 'deklaratsiya_za', obekt: za.obekt, vrazka: za.vrazka ?? null, rolya, nachin, poluchena, otImeyl, danni, faylove: await prikacheni(el) });
    zatvoriForma();
    K.poslePrerisuvane = () => deystviya.dkVpishi(K.s.deklaratsii.at(-1).id);
    return 'Декларацията е записана. Остава да я впишете.';
  },
};
export const pri = { dekVid: (el) => { zapomni(); K.risuvay(); $(`#${el.id}`)?.focus(); } };
