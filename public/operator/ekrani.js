// Екраните на операторския панел. Само рисуват; промените са в app.js.
import { Html, h, znak, opts } from '../kasa/src/html.js';
import { format, sbor } from '../kasa/src/pari.js';
import { pokazhiData as data, pokazhiChas } from '../kasa/src/dati.js';
import { koloni, lenti } from '../obshto/grafiki.js';
import { PLANOVE, EDINITSI, sastoyanieNa, nivoNa, planNa, sledvasht, otvoreno, prechki, sledvashtNomer } from '../abonament/src/abonament.js';
import { pokazhiIban } from '../abonament/src/firma.js';
import { dniMezhdu, dobaviDni } from '../abonament/src/srokove.js';
import { NIVA } from '../abonament/src/niva.js';
import { broyObekti, znakSt, stIskane, kakESmetnato, tablitsaFunktsii } from '../abonament/izgled.js';
import { ROLI, MOZHE, mozhe } from './src/prava.js';
import { zn } from '../obshto/relsa.js';
import { VIDOVE, ST, nomer } from '../obshto/zapitvaniya.js';
import { rabotni, rabotim, CHASOVE_ZA_OTGOVOR } from '../obshto/rabotno.js';
import { GRUPI, grupa, poGrupi, poMesetsi, prevarnati, zaFakturi, chaka } from './src/danni.js';

const kratko = (c) => (c === null || c === undefined ? '' : format(c).replace(/\s*€/, ''));
const bezGod = (d) => data(d).replace(/\.\d{4} г\./, '.');
export const pole = (id, etiket, val, oshte = '', sled = '') => h`<label for="f-${id}">${etiket}<input id="f-${id}" name="${id}" value="${val ?? ''}" ${new Html(oshte)}>${sled && h`<small>${sled}</small>`}</label>`;
const buton = (x, [d, id, t, pravo], kl = 'link') => (!pravo || mozhe(x.p.rolya, pravo)) && h`<button type="button" class="${kl}" data-a="${d}" data-id="${id}">${t}</button>`;
/** Без избран ДДС сума не се смята, дори цената да е въведена. */
const bezSuma = (s) => (s.nastroyki.dds === null ? 'изберете ДДС' : 'няма цена');
const broyat = (n, edno, mnogo) => (n === 1 ? edno : `${n} ${mnogo}`);

/** За бутона в менюто: колко фактури чакат издаване. */
export const broyFakturi = ({ p, s, dnes }) => zaFakturi(s, p.es, dnes).length;

export function pregled(x) {
  const { p, s, dnes } = x, b = poGrupi(s, p.es, dnes), zadachi = chaka(p, s, dnes), mesets = dnes.slice(0, 7), pr = prevarnati(s, p.es, dnes);
  const izt = p.es.filter((e) => e.st === 'aktivna' && s.vhodove.has(e.id) && sastoyanieNa(s, e.id, dnes).st === 'proben' && sastoyanieNa(s, e.id, dnes).kray <= dobaviDni(dnes, 7) && !otvoreno(s, e.id)).length;
  const pros = [...s.iskaniya.values()].filter((i) => i.st === 'chaka' && i.padezh < dnes), za = zaFakturi(s, p.es, dnes).filter((f) => !f.lipsva.length).length;
  const zagl = pros.length ? `Просрочени са ${format(sbor(pros, (i) => i.smetka.obshto))}` : izt ? broyat(izt, 'Един пробен период изтича тази седмица', 'пробни периода изтичат тази седмица') : zadachi.length ? broyat(zadachi.length, 'Едно нещо чака екипа', 'неща чакат екипа') : p.es.length ? 'Днес нищо не чака' : 'Още няма регистриран вход';
  return h`<h1>${zagl}</h1>${za > 0 && mozhe(p.rolya, 'fakturi') && h`<div class="butoni lb"><a class="kopche" href="#fakturi">Издайте ${broyat(za, 'фактурата', 'фактури')}</a></div>`}
  <div class="dve-kol"><section class="karta"><h2>Входове по състояние: ${p.es.length}</h2>${lenti(Object.entries(GRUPI).filter(([k]) => b[k] || ['proben', 'aktiven'].includes(k)).map(([k, t]) => [t, b[k]]), String)}
    <div class="dolu-dve"><div><p class="s">Нови този месец</p><p class="chislo">${p.es.filter((e) => e.data.startsWith(mesets)).length}</p></div><div><p class="s">Платили след пробния период</p><p class="chislo">${pr.ot ? `${pr.platili} от ${pr.ot}` : 'още няма'}</p></div></div></section>
  <section class="karta">${koloni(poMesetsi(s, dnes), ['Получени плащания, €'])}</section></div>
  <section class="karta"><h2>Чака Вас</h2>${zadachi.length ? h`<ul class="red-chaka">${zadachi.slice(0, 20).map((z) => h`<li>${znak(z.znak, '')}<span>${z.tekst}</span><span class="butoni">${z.deystviya.map((d) => buton(x, d))}</span></li>`)}</ul>${zadachi.length > 20 && h`<p class="s">и още ${zadachi.length - 20}</p>`}` : h`<p>Няма изтичащи периоди, просрочени фактури и непратени документи.</p>`}</section>`;
}

export function vhodove(x) {
  const { p, s, dnes, filtar, izbrani } = x, g = filtar.grupa, b = poGrupi(s, p.es, dnes), t = filtar.q.toLowerCase();
  const vidimi = p.es.filter((e) => (!g || grupa(s, e, dnes) === g) && `${e.ime} ${e.adres} ${e.upravitel} ${e.podal} ${s.vhodove.get(e.id)?.kupuvach.eik ?? ''}`.toLowerCase().includes(t));
  const n = p.es.filter((e) => izbrani.has(e.id)).length;
  return h`<h1>${p.es.length ? broyat(p.es.length, '1 вход', 'входа') : 'Още няма вход'}</h1>
  <label for="tarsi" class="s" style="display:grid;max-width:420px;margin-bottom:16px">Търсете по адрес, име или ЕИК<input id="tarsi" type="search" value="${filtar.q}" autocomplete="off"></label>
  <div class="chipove" role="group" aria-label="Състояние">${[['', 'Всички', p.es.length], ...Object.entries(GRUPI).filter(([k]) => b[k]).map(([k, i]) => [k, i, b[k]])].map(([k, i, broy]) => h`<button type="button" class="chip" data-a="grupa" data-id="${k}" aria-pressed="${g === k}">${i}<span>${broy}</span></button>`)}</div>
  ${n > 0 && h`<div class="izbrani"><b>Избрани: ${broyat(n, '1 вход', 'входа')}</b>${buton(x, ['udalzhiMnogo', '', 'Удължете пробния период', 'poddrazhka'], 'vtori')}${buton(x, ['izdayMnogo', 'izbrani', 'Издайте фактури', 'fakturi'], 'vtori')}${buton(x, ['pishi', '', 'Изпратете съобщение', 'poddrazhka'], 'vtori')}<button type="button" class="link" data-a="nishto">Махнете избора</button></div>`}
  <section class="karta">${vidimi.length ? h`<table class="karti"><thead><tr><th><input type="checkbox" data-c="vsichki" aria-label="Изберете всички показани" ${vidimi.every((e) => izbrani.has(e.id)) ? 'checked' : ''}></th><th>Вход</th><th>Домоуправител</th><th class="n">Обекти</th><th>Абонамент</th><th class="n">На период</th><th></th></tr></thead><tbody>${vidimi.map((e) => {
    const v = s.vhodove.get(e.id), c = v && sledvasht(s, e.id, dnes).smetka;
    return h`<tr><td><input type="checkbox" data-c="vhod" value="${e.id}" aria-label="Изберете ${e.ime}" ${izbrani.has(e.id) ? 'checked' : ''}></td><td><b>${e.ime}</b><br><span class="s">${e.adres}</span></td><td data-l="Домоуправител"><span>${e.upravitel}<br><span class="s">${e.podal}</span></span></td><td class="n" data-l="Обекти">${v?.obekti ?? ''}</td><td data-l="Абонамент"><span>${e.st !== 'aktivna' ? znak('zle', 'Спрян от нас') : v ? znakSt(sastoyanieNa(s, e.id, dnes)) : 'Няма'}</span></td><td class="n" data-l="На период">${c ? format(c.obshto) : bezSuma(s)}</td><td><a href="#vhod/${e.id}">Отворете</a></td></tr>`;
  })}</tbody></table>` : h`<p>${p.es.length ? 'Няма такъв вход.' : 'Още никой не е регистрирал вход.'}</p>`}</section>`;
}

const fn = (zagl, opis, deystvie = '') => h`<div class="fn"><span><b>${zagl}</b><br><span class="s">${opis}</span></span>${deystvie}</div>`;
export const opisUslovie = (u) => (u.vid === 'otstapka' ? `Отстъпка ${u.protsent}%` : `Своя цена: ${Object.entries(u.tseni).filter(([, c]) => c !== null).map(([k, c]) => `${format(c)} ${PLANOVE[k].na}`).join(', ')}`) + (u.do ? ` за периоди до ${data(u.do)}` : '');
const SASTOYANIE = (y, sega) => (y.profil ? `последно ползване ${pokazhiChas(y.posledno ?? sega)}` : y.pokana ? (y.pokana > sega ? `връзката важи до ${pokazhiChas(y.pokana)}` : 'връзката е изтекла') : 'няма профил');

export function vhod(x) {
  const { p, s, dnes, id, vhodat } = x, e = p.es.find((y) => y.id === id), v = s.vhodove.get(id);
  if (!e) return h`<h1>Няма такъв вход</h1><p><a href="#vhodove">Към всички входове</a></p>`;
  if (!v) return h`<h1>${e.ime}</h1><p>Този вход е без абонамент.</p>`;
  const st = sastoyanieNa(s, id, dnes), o = otvoreno(s, id), sl = sledvasht(s, id, dnes), k = v.kupuvach, l = prechki(s, id), dni = dniMezhdu(dnes, st.kray), sega = Date.now();
  const fakturi = [...s.iskaniya.values()].filter((i) => i.vhod === id).reverse(), platil = fakturi.some((i) => i.st === 'plateno'), cena = s.nastroyki.tseni[v.nivo][planNa(s, v)], sNivo = nivoNa(s, id, dnes);
  return h`<p class="nad"><a href="#vhodove">Входове</a></p><h1>${e.ime}</h1><p class="s">${e.adres}</p><div class="butoni lb">${mozhe(p.rolya, 'vliza') && h`<a class="kopche vtori" href="/portal/?op=${id}">Влезте като поддръжка</a>`}${o ? h`<button type="button" data-a="faktura" data-id="${o.faktura?.nomer}">Фактура ${o.faktura?.nomer} чака</button>` : !v.prekraten && buton(x, ['izday', id, 'Издайте фактура', 'fakturi'], '')}</div>
  <section class="karta glava-vhod"><div><p class="s">Абонамент</p>${e.st !== 'aktivna' ? znak('zle', 'Спрян от нас') : znakSt(st)}</div><div><p class="s">План</p><p class="sr">${NIVA[v.nivo].ime}</p></div><div><p class="s">Обекти</p><p class="sr">${v.obekti}</p></div><div><p class="s">${o ? 'Неплатена фактура' : 'Следваща фактура'}</p><p class="sr">${o ? format(o.smetka.obshto) : v.prekraten ? 'няма' : sl.smetka ? format(sl.smetka.obshto) : bezSuma(s)}</p></div></section>
  <div class="dve-kol"><section class="karta"><h2>Абонамент</h2>
    ${!platil && !v.podarenDo && fn('Пробен период', st.st === 'proben' ? (dni === 0 ? 'Изтича днес' : `Изтича след ${broyat(dni, '1 ден', 'дни')}, на ${data(st.kray)}`) : `Изтекъл на ${data(v.probenDo)}`, buton(x, ['udalzhi', id, 'Удължете', 'poddrazhka']))}
    ${fn('Безплатни месеци', v.podarenDo ? `Подарени до ${data(v.podarenDo)}` : 'Няма', buton(x, ['podari', id, 'Подарете', 'otstapki']))}
    ${fn('Цена', v.uslovie ? opisUslovie(v.uslovie) : cena === null ? 'Още не е обявена' : `${format(cena)} ${EDINITSI[s.nastroyki.edinitsa]}, по ценоразписа`, buton(x, ['uslovie', id, v.uslovie ? 'Променете' : 'Отстъпка', 'otstapki']))}
    ${fn('План', `${NIVA[v.nivo].ime}${sNivo !== v.nivo ? `. Днес работи ${st.st === 'proben' ? 'с всички функции, пробно' : `„${NIVA[sNivo].ime}“`}` : ''}`, buton(x, ['nivo', id, 'Сменете', 'otstapki']))}
    ${fn('Плащане', `${PLANOVE[planNa(s, v)].ime}${planNa(s, v) !== v.plan ? '. Избрано е годишно, но то е изключено' : ''}`, (s.nastroyki.godishni || v.plan === 'godishen') && buton(x, ['plan', id, 'Сменете', 'otstapki']))}
    ${fn('Брой обекти', `${v.obekti}, по тях се смята фактурата`, buton(x, ['obekti', id, 'Променете', 'fakturi']))}
    ${fn('Подновяване', v.prekraten ? `Прекратено на ${data(v.prekraten)}` : `Следващият период е от ${data(sl.ot)}`, buton(x, [v.prekraten ? 'vazobnovi' : 'prekrati', id, v.prekraten ? 'Подновете' : 'Прекратете', 'otstapki']))}</section>
  <div><section class="karta"><h2>Домоуправител и достъп</h2>
    ${!vhodat ? h`<p class="s">Зарежда се.</p>` : vhodat.upraviteli.length ? vhodat.upraviteli.map((u) => fn(u.imeyl, SASTOYANIE(u, sega))) : fn(e.upravitel, 'Няма записан имейл')}
    ${fn('Нов домоуправител', 'Сменя се с нов избор, след протокол от общото събрание', mozhe(p.rolya, 'vliza') && h`<a href="/portal/?op=${id}#organi">Запишете избор</a>`)}
    ${fn('Връзка за вход', 'Праща се на имейла на домоуправителя', buton(x, ['vrazka', id, 'Изпратете нова', 'poddrazhka']))}
    ${fn('Достъп на целия вход', e.st === 'aktivna' ? 'Включен' : 'Спрян, никой не може да влезе', buton(x, [e.st === 'aktivna' ? 'spri' : 'pusni', id, e.st === 'aktivna' ? 'Спрете' : 'Пуснете', 'spira']))}
    ${fn('Хранилище в SharePoint', e.sayt ? h`<a href="${e.url || '#'}" target="_blank" rel="noopener">Отворете сайта</a>` : e.greshka || 'Създава се', !e.sayt && buton(x, ['sayt', id, 'Опитайте пак', 'poddrazhka']))}</section>
  <section class="karta"><h2>Данни за фактурата</h2>${fn(k.ime, [k.eik ? `ЕИК ${k.eik}` : k.bezEik ? 'Без ЕИК' : 'Няма ЕИК', k.adres || 'няма адрес', k.mol ? `МОЛ ${k.mol}` : 'няма МОЛ'].join(', '), buton(x, ['kupuvach', id, 'Поправете', 'fakturi']))}${l.length > 0 && znak('zle', `Липсва: ${l.join(', ')}`)}</section></div></div>
  <section class="karta"><h2>Фактури</h2>${fakturi.length ? tablitsaFakturi(x, fakturi) : h`<p class="s">Още няма.</p>`}</section>
  <div class="dve-kol"><section class="karta"><h2>Бележки на екипа</h2><p class="s">Домоуправителят не ги вижда.</p>${vhodat?.belezhki.map((b) => h`<p>${b.tekst}<br><span class="s">${b.koy}, ${pokazhiChas(Date.parse(b.koga))}</span></p>`)}<form data-f="belezhka" data-id="${id}"><label for="bel">Нова бележка<textarea id="bel" name="tekst" rows="2" required></textarea></label><p class="greshka" role="alert"></p><div><button class="vtori">Добавете бележка</button></div></form></section>
  <section class="karta"><h2>История</h2>${istoriya(x, id, e, vhodat)}</section></div>`;
}
const V_ISTORIYATA = {
  vhod: (z) => `Регистрация, пробен период до ${data(z.probenDo)}`, obekti: (z) => `Брой обекти: ${z.obekti}`, plan: (z) => `Плащане: ${PLANOVE[z.plan].ime.toLowerCase()}`, nivo: (z) => `План „${NIVA[z.nivo].ime}“${z.vednaga ? ', пуснат веднага' : ' от следващия период'}`, prekrati: () => 'Подновяването е спряно', vazobnovi: () => 'Абонаментът се подновява',
  proben: (z) => `Пробният период е удължен до ${data(z.do)}: ${z.prichina}`, podarak: (z) => `Подарени месеци: ${z.meseci}, до ${data(z.do)}: ${z.prichina}`, uslovie: (z) => `${z.uslovie ? opisUslovie(z.uslovie) : 'Цена по ценоразписа'}: ${z.prichina}`, kupuvach: () => 'Поправени данни за фактурата',
  iskane: (z) => `Фактура ${z.faktura?.nomer ?? z.nomer} за ${format(z.smetka.obshto)}`, plateno: (z) => `Платено на ${data(z.dataPlashtane)}, ${z.referentsiya}`, storno: (z) => `Плащането е върнато: ${z.prichina}`, kreditno: (z) => `Кредитно известие ${z.nomer}: ${z.prichina}`,
};
function istoriya({ p, s }, id, e, vhodat) {
  const ot = p.dnevnik.filter((z) => z.vhod === id || (z.iskane && s.iskaniya.get(z.iskane)?.vhod === id)).filter((z) => V_ISTORIYATA[z.tip]).map((z) => [z.data, V_ISTORIYATA[z.tip](z), z.koy]);
  const drugi = (vhodat?.istoriya ?? []).filter((z) => !z.kakvo.startsWith('Абонамент:') && z.kakvo !== 'Регистрация').map((z) => [z.koga.slice(0, 10), z.kakvo, z.koy]);
  const r = [...ot, ...drugi].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 30);
  return h`<table><tbody>${r.map(([d, t, koy]) => h`<tr><td class="s" style="white-space:nowrap">${data(d)}</td><td>${t}<br><span class="s">${koy}</span></td></tr>`)}</tbody></table>`;
}

function tablitsaFakturi(x, spisak, saVhod = false) {
  const { s, p, dnes } = x;
  return h`<table class="karti"><thead><tr><th>Номер</th>${saVhod && h`<th>Вход</th>`}<th>Дата</th><th>Период</th><th class="n">Сума</th><th>Състояние</th><th></th></tr></thead><tbody>${spisak.map((i) => {
    const n = i.faktura?.nomer;
    return h`<tr><td>${n ?? `Искане ${i.nomer}`}</td>${saVhod && h`<td data-l="Вход"><a href="#vhod/${i.vhod}">${s.vhodove.get(i.vhod).ime}</a></td>`}<td data-l="Дата">${data(i.faktura?.data ?? i.data)}</td><td data-l="Период">${bezGod(i.ot)} до ${data(i.do)}</td><td class="n" data-l="Сума">${format(i.smetka.obshto)}</td>
    <td data-l="Състояние"><span>${i.kreditno ? znak('chaka', `Сторнирана с ${i.kreditno}`) : stIskane(i, dnes)}${n && !p.prateni.includes(n) && i.st !== 'otkazano' && h`<br>${znak('zle', 'Писмото не е тръгнало')}`}</span></td>
    <td><div class="butoni">${n && buton(x, ['faktura', n, 'Отворете'])}${i.st === 'chaka' && buton(x, ['plateno', i.nomer, 'Платена', 'fakturi'])}${i.st === 'chaka' && i.padezh < dnes && buton(x, ['napomni', n, 'Напомнете', 'fakturi'])}</div></td></tr>`;
  })}</tbody></table>`;
}
export function fakturi(x) {
  const { p, s, dnes, filtar } = x, za = zaFakturi(s, p.es, dnes), gotovi = za.filter((f) => !f.lipsva.length), vsichki = [...s.iskaniya.values()].reverse();
  const G = { '': ['Издадени', () => true], chaka: ['Чакат', (i) => i.st === 'chaka' && i.padezh >= dnes], pros: ['Просрочени', (i) => i.st === 'chaka' && i.padezh < dnes], platena: ['Платени', (i) => i.st === 'plateno'], kred: ['Сторнирани', (i) => i.st === 'otkazano'] };
  const g = Object.hasOwn(G, filtar.fakturi) ? filtar.fakturi : '', vidimi = vsichki.filter(G[g][1]);
  return h`<h1>${za.length ? broyat(za.length, '1 фактура чака издаване', 'фактури чакат издаване') : 'Фактури'}</h1><div class="butoni lb">${buton(x, ['novaFaktura', '', 'Нова фактура', 'fakturi'], '')}${buton(x, ['iznos', '', 'Свалете за счетоводството'], 'vtori')}</div>
  <section class="karta"><div class="gl"><div><h2>${za.length ? `За издаване днес: ${za.length}${gotovi.length ? `, общо ${format(sbor(gotovi, (f) => f.smetka.obshto))}` : ''}` : 'Днес няма фактури за издаване'}</h2><p class="s">Фактурата се издава ${s.nastroyki.dniPredi} дни преди новия период${s.firma ? `. Следващият номер е ${sledvashtNomer(s)}` : ''}. Тръгва по имейл като PDF.</p></div>${gotovi.length > 0 && buton(x, ['izdayMnogo', 'dnes', 'Прегледайте и издайте', 'fakturi'], '')}</div>
  ${za.length > 0 && h`<table class="karti"><thead><tr><th>Вход</th><th>Период</th><th>Данни за фактурата</th><th class="n">Сума</th></tr></thead><tbody>${za.map((f) => h`<tr><td><a href="#vhod/${f.id}">${s.vhodove.get(f.id).ime}</a></td><td data-l="Период">${bezGod(f.ot)} до ${data(f.do)}</td><td data-l="Данни"><span>${f.lipsva.length ? znak('zle', `Липсва: ${f.lipsva.join(', ')}`) : znak('ok', 'Пълни')}</span></td><td class="n" data-l="Сума">${f.smetka ? format(f.smetka.obshto) : 'няма цена'}</td></tr>`)}</tbody></table>`}</section>
  <div class="chipove" role="group" aria-label="Състояние">${Object.entries(G).map(([k, [t, f]]) => h`<button type="button" class="chip" data-a="grupaF" data-id="${k}" aria-pressed="${g === k}">${t}<span>${vsichki.filter(f).length}</span></button>`)}</div>
  <section class="karta">${vidimi.length ? tablitsaFakturi(x, vidimi, true) : h`<p>${vsichki.length ? 'Няма такива.' : 'Още няма издадени фактури.'}</p>`}</section>
  ${s.kreditni.size > 0 && h`<section class="karta"><h2>Кредитни известия</h2><table class="karti"><thead><tr><th>Номер</th><th>Към фактура</th><th>Дата</th><th>Основание</th><th class="n">Сума</th><th></th></tr></thead><tbody>${[...s.kreditni.values()].reverse().map((k) => h`<tr><td>${k.nomer}</td><td data-l="Към фактура">${k.iskane.faktura.nomer}</td><td data-l="Дата">${data(k.data)}</td><td data-l="Основание">${k.prichina}</td><td class="n" data-l="Сума">${format(-k.iskane.smetka.obshto)}</td><td>${buton(x, ['faktura', k.nomer, 'Отворете'])}</td></tr>`)}</tbody></table></section>`}`;
}

/** Данните на дружеството са от Търговския регистър и са предложение, докато не бъдат записани. */
const OT_REGISTARA = { ime: 'БУЛАДМИН ЕООД', eik: '209083825', mol: 'Филип Александров Цветков', adres: 'гр. Долни Дъбник, п.к. 5870, ул. „Генерал Скобелев“ № 29', imeyl: 'call@buladmin.eu', telefon: '+359 877 699 609', dds: null, ddsNomer: '', osnovanie: '', smetki: [{ banka: '', iban: '', bic: '', titulyar: 'БУЛАДМИН ЕООД' }], glavna: 0, parviNomer: '', sastavitel: '' };
export const nachalnaFirma = (s) => structuredClone(s.firma ?? OT_REGISTARA);
export function firma(x) {
  const { s, p } = x, f = x.firma, zaklyucheno = !mozhe(p.rolya, 'firma');
  return h`<h1>Фирма и банка</h1><p class="s">Тези данни излизат на фактурите. Промяната важи за следващите, издадените остават, както са.${!s.firma && ' Името, ЕИК, адресът и управителят са попълнени от Търговския регистър. Проверете ги.'}</p>${!zaklyucheno && h`<div class="butoni lb"><button form="f-glavna">Запазете</button></div>`}<form data-f="firma" id="f-glavna" class="goliyama"><p class="greshka" role="alert"></p>
  <fieldset ${zaklyucheno ? 'disabled' : ''}><div class="dve-kol" style="margin-top:20px"><div><section class="karta forma-karta"><h2>Фирма</h2>${pole('ime', 'Име', f.ime, 'required')}<div class="poleta">${pole('eik', 'ЕИК', f.eik, 'inputmode="numeric" required')}${pole('mol', 'МОЛ', f.mol, 'required')}</div>${pole('adres', 'Адрес на управление', f.adres, 'required')}<div class="poleta">${pole('imeyl', 'Имейл за фактури', f.imeyl, 'type="email" required')}${pole('telefon', 'Телефон', f.telefon, 'type="tel"')}</div></section>
  <section class="karta forma-karta"><h2>ДДС</h2><div class="izbor-golyam"><label><input type="radio" name="dds" value="20" data-c="dds" ${f.dds === 20 ? 'checked' : ''} required>Регистрирана</label><label><input type="radio" name="dds" value="0" data-c="dds" ${f.dds === 0 ? 'checked' : ''}>Не е регистрирана</label></div>
  ${f.dds === 20 && h`<div class="poleta">${pole('ddsNomer', 'ДДС номер', f.ddsNomer, 'placeholder="BG и ЕИК" required')}<label>Ставка<input value="20%" disabled></label></div>`}${f.dds === 0 && pole('osnovanie', 'Основание да не се начислява ДДС', f.osnovanie, 'required', 'Излиза на всяка фактура. Точния текст дава счетоводителят.')}${f.dds === null && h`<p class="s">Изберете, за да се издават фактури.</p>`}</section></div>
  <div><section class="karta forma-karta"><div class="gl" style="margin:0"><h2>Банкови сметки</h2>${!zaklyucheno && h`<button type="button" class="link" data-a="dobaviSmetka">Добавете сметка</button>`}</div>${f.smetki.map((b, i) => h`<div class="smetka-banka"><label class="izbor"><input type="radio" name="glavna" value="${i}" ${f.glavna === i ? 'checked' : ''}>Излиза на фактурите</label>${pole(`banka|${i}`, 'Банка', b.banka, 'required')}${pole(`iban|${i}`, 'IBAN', pokazhiIban(b.iban ?? ''), 'autocomplete="off" required')}<div class="poleta">${pole(`bic|${i}`, 'BIC', b.bic, 'autocomplete="off" required')}<label>Валута<input value="EUR" disabled></label></div>${pole(`titulyar|${i}`, 'Титуляр', b.titulyar, 'required')}${f.smetki.length > 1 && !zaklyucheno && h`<div><button type="button" class="link" data-a="mahniSmetka" data-id="${i}">Махнете сметката</button></div>`}</div>`)}</section>
  <section class="karta forma-karta"><h2>Номера на фактурите</h2><div class="poleta">${pole('parviNomer', 'Започват от', f.parviNomer, `inputmode="numeric" placeholder="0000000001" required ${s.posledenNomer ? 'readonly' : ''}`)}${pole('sastavitel', 'Съставител', f.sastavitel, 'required')}</div><p class="s">${s.posledenNomer ? `Последният издаден номер е ${String(s.posledenNomer).padStart(10, '0')}, затова началото вече не се сменя.` : 'Номерата вървят подред, без пропуски. Уговорете първия със счетоводителя, за да не съвпадне с номер от друга програма.'}</p></section></div></div></fieldset></form>`;
}
export function tseni(x) {
  const n = x.s.nastroyki, zaklyucheno = !mozhe(x.p.rolya, 'firma');
  return h`<h1>Цени и срокове</h1><p class="s">Нова цена важи за следващите фактури. Пробният период важи за нови регистрации. Докато цената е празна, на сайта се вижда само пробният срок.</p>${!zaklyucheno && h`<div class="butoni lb"><button form="f-glavna">Запазете</button></div>`}<form data-f="tseni" id="f-glavna" class="goliyama"><p class="greshka" role="alert"></p>
  <fieldset ${zaklyucheno ? 'disabled' : ''}><section class="karta forma-karta" style="margin-top:20px"><h2>Годишни абонаменти</h2><label class="izbor"><input type="checkbox" name="godishni" ${n.godishni ? 'checked' : ''}>Предлагат се годишни абонаменти</label><p class="s">Когато са изключени, на сайта, при регистрация и в „Абонамент“ се вижда само месечното плащане. Вече платените години остават до края си, а следващата фактура е за месец.</p></section>
  <section class="karta forma-karta"><h2>Цени без ДДС</h2><div class="scroll"><table class="tseni-red"><thead><tr><th>План</th><th>Цена на месец</th><th>Цена за цяла година</th><th>Минимум за входа, на месец</th><th>Минимум за входа, на година</th></tr></thead><tbody>${Object.entries(NIVA).map(([k, y]) => h`<tr><th scope="row">${y.ime}</th>${[['tseni', 'mesechen', 'цена на месец'], ['tseni', 'godishen', 'цена за цяла година'], ['minimum', 'mesechen', 'минимум за входа, на месец'], ['minimum', 'godishen', 'минимум за входа, на година']].map(([v, p, t]) => h`<td data-l="${t}"><input name="${v}|${k}|${p}" value="${kratko(n[v][k][p] || null)}" inputmode="decimal" aria-label="${y.ime}, ${t}" ${p === 'godishen' ? 'data-godishno' : ''}></td>`)}</tr>`)}</tbody></table></div>
  <label for="f-edinitsa">Цената е<select id="f-edinitsa" name="edinitsa">${opts(Object.entries(EDINITSI), n.edinitsa)}</select></label><p id="sravnenie" class="pregled" aria-live="polite"></p><p id="proverka-tseni" class="greshka" aria-live="polite"></p><p class="s">Минимумът е най-малката сума, която плаща целият вход, колкото и малко обекти да има. При цена 0,45 € и минимум 5,00 € вход с 6 обекта плаща 5,00 €, а не 2,70 €. Вход с 20 обекта плаща 9,00 €. Празно поле значи, че няма минимум.</p><p class="s">Празна цена значи, че този план още не се таксува.</p></section>
  <div class="dve-kol">  <section class="karta forma-karta"><h2>Срокове</h2><div class="poleta">${pole('probniDni', 'Пробен период, дни', n.probniDni, 'type="number" min="0" max="365" required')}${pole('dniPredi', 'Фактура преди края, дни', n.dniPredi, 'type="number" min="0" max="28" required')}${pole('gratisniDni', 'Пълен достъп след края, дни', n.gratisniDni, 'type="number" min="0" max="90" required')}</div><p>След тези дни без плащане касата остава само за четене. Декларациите, справките и документите работят. Щом преводът бъде отбелязан, всичко се отключва.</p></section></div></fieldset></form><details class="karta"><summary>Какво влиза във всеки план</summary>${tablitsaFunktsii()}</details>`;
}

export function operatori(x) {
  const { p } = x, admin = mozhe(p.rolya, 'firma'), sega = Date.now(), r = Object.keys(ROLI);
  return h`<h1>${broyat(p.operatori.length, '1 оператор', 'оператора')}</h1>${admin && h`<div class="butoni lb"><button type="button" data-a="novOperator">Добавете оператор</button></div>`}
  <section class="karta"><table class="karti"><thead><tr><th>Човек</th><th>Роля</th><th>Достъп</th><th>Последно ползване</th><th></th></tr></thead><tbody>${p.operatori.map((o) => h`<tr><td><b>${o.ime || o.imeyl}</b>${o.ime && h`<br><span class="s">${o.imeyl}</span>`}</td><td data-l="Роля"><span class="rolya">${ROLI[o.rolya]}</span></td><td data-l="Достъп">${o.profil ? znak('ok', 'Активен') : o.pokana && o.pokana < sega ? znak('zle', 'Връзката изтече') : znak('chaka', 'Чака активиране')}</td><td data-l="Последно ползване">${o.posledno ? pokazhiChas(o.posledno) : 'още няма'}</td>
  <td>${o.imeyl === p.az ? h`<span class="s">това сте Вие</span>` : o.postoyanen ? h`<span class="s">постоянен</span>` : admin && h`<div class="butoni">${!o.profil && h`<button type="button" class="link" data-a="vrazkaOperator" data-id="${o.imeyl}">Нова връзка</button>`}${o.profil && h`<button type="button" class="link" data-a="bezKod" data-id="${o.imeyl}">Изключете кода</button>`}<button type="button" class="link" data-a="rolyaOperator" data-id="${o.imeyl}">Променете</button></div>`}</td></tr>`)}</tbody></table></section>
  <section class="karta"><h2>Какво може всяка роля</h2><div class="scroll"><table><thead><tr><th></th>${r.map((k) => h`<th class="sreda">${ROLI[k]}</th>`)}</tr></thead><tbody>${Object.entries(MOZHE).map(([k, [t]]) => h`<tr><td>${t}</td>${r.map((y) => h`<td class="sreda">${mozhe(y, k) ? h`<b>да</b>` : h`<span class="s">не</span>`}</td>`)}</tr>`)}</tbody></table></div><p class="s" style="margin-top:12px">Панелът се отваря с връзка по имейл, Google или Microsoft и с код от телефона. Само с парола не може.</p></section>`;
}
export function zhurnal({ p }) {
  const ime = (id) => p.es.find((e) => e.id === id)?.ime ?? id;
  return h`<h1>Журнал</h1><p class="s">Последните ${p.zhurnal.length} действия в панела. Записите не се трият.</p><section class="karta" style="margin-top:20px">${p.zhurnal.length ? h`<table class="karti"><thead><tr><th>Кога</th><th>Кой</th><th>Какво</th><th>Вход</th></tr></thead><tbody>${p.zhurnal.map((z) => h`<tr><td>${pokazhiChas(Date.parse(z.koga))}</td><td data-l="Кой">${z.koy}</td><td data-l="Какво">${z.kakvo}</td><td data-l="Вход">${z.es ? h`<a href="#vhod/${z.es}">${ime(z.es)}</a>` : ''}</td></tr>`)}</tbody></table>` : h`<p>Още няма записи.</p>`}</section>`;
}
// ---- запитвания
const RAB = (ms) => { const m = Math.max(0, Math.round(ms / 60_000)), c = Math.floor(m / 60); return c ? `${c} ч.${m % 60 ? ` ${m % 60} мин.` : ''}` : `${m} мин.`; };
/** Колко работно време остава до първия отговор. */
const srokat = (z, sega) => (z.parvi ? zn('ok', 'Отговорено') : z.st === 'resheno' ? zn('ok', 'Затворено') : z.srok < sega ? zn('zle', `Закъснява с ${RAB(rabotni(z.srok, sega))}`) : zn(rabotni(sega, z.srok) < 2 * 3_600_000 ? 'zle' : 'chaka', `Остават ${RAB(rabotni(sega, z.srok))}`));
const ZA_EKIPA = { ...ST, chaka: ['ok', 'Чака клиента'], novo: ['chaka', 'Ново'] };
export const chakatEkipa = (z) => (z?.zapitvaniya ?? []).filter((x) => ['novo', 'raboti'].includes(x.st)).length;
export function zapitvaniya(x) {
  const { z, id, p, filtar } = x, sega = Date.now(), otg = mozhe(p.rolya, 'poddrazhka') || mozhe(p.rolya, 'fakturi'), koy = (m) => p.operatori.find((o) => o.imeyl === m)?.ime || m;
  if (!z) return h`<h1>Запитвания</h1><p>Зарежда се.</p>`;
  const e = id && z.zapitvaniya.find((y) => y.n === Number(id));
  if (e) return h`<p class="nad"><a href="#zapitvaniya">Запитвания</a></p><h1>${e.zaglavie}</h1><p class="s">${nomer(e.n)}, ${VIDOVE[e.vid]}. ${e.ime}, ${e.imeyl}</p>${otg && e.st !== 'resheno' && h`<div class="butoni lb">${e.poel !== z.az && h`<button type="button" data-a="poemi" data-id="${e.n}">${e.poel ? 'Поемете го Вие' : 'Поемете го'}</button>`}<button type="button" class="vtori" data-a="resheno" data-id="${e.n}">Решено е</button></div>`}
    <div class="kol shir"><div class="kup">${e.otgovori.map((o) => h`<section class="karta ${o.ekip ? 'nebe' : ''}"><p class="s"><b>${o.ekip ? koy(o.koy) : o.koy}</b>, ${pokazhiChas(o.koga)}</p><p class="tekst" style="margin:0">${o.tekst}</p></section>`)}${otg && h`<form class="karta fo" data-f="otgovor" data-id="${e.n}"><label for="z-t">Отговор<textarea id="z-t" name="tekst" rows="5" maxlength="4000" required></textarea><small>Тръгва по имейл и се вижда в профила на човека.</small></label><label class="izbor"><input type="checkbox" name="resheno">С това запитването е решено</label><p class="greshka" role="alert"></p><div><button>Изпратете</button></div></form>`}</div>
    <div class="kup"><section class="karta"><h2>Състояние</h2><dl class="danni-red"><dt>Сега</dt><dd>${zn(...ZA_EKIPA[e.st])}</dd><dt>Първи отговор</dt><dd>${e.parvi ? (rabotni(e.koga, e.parvi) ? `след ${RAB(rabotni(e.koga, e.parvi))} работно време` : 'още извън работното време') : h`${srokat(e, sega)}<br><span class="s">до ${pokazhiChas(e.srok)}</span>`}</dd><dt>Поел</dt><dd>${e.poel ? koy(e.poel) : 'Никой'}</dd><dt>Подадено</dt><dd>${pokazhiChas(e.koga)}</dd>${e.kade && h`<dt>От екран</dt><dd>${e.kade}</dd>`}</dl></section>
    ${e.es ? h`<section class="karta"><h2>${e.vhod}</h2><p>План „${NIVA[e.nivo]?.ime ?? 'няма'}“. <a href="#vhod/${e.es}">Отворете входа</a></p>${e.dostapDo ? h`<p>${zn('ok', `Разрешен достъп до ${data(e.dostapDo)}`)}</p>${mozhe(p.rolya, 'vliza') && h`<p style="margin:0"><a class="kopche vtori" href="/portal/?op=${e.es}">Влезте като поддръжка</a></p>`}` : h`<p class="s">Домоуправителят не е разрешил достъп до данните.</p>`}</section>` : ''}
    ${mozhe(p.rolya, 'firma') && h`<section class="karta"><h2>Загубен телефон</h2><p>Ако човекът няма нито телефона, нито резервните кодове, първо проверете кой пита.</p><p style="margin:0"><button type="button" class="link" data-a="bezKod" data-id="${e.imeyl}">Изключете кода от телефона</button></p></section>`}</div></div>`;
  const G = { moi: ['Мои', (y) => y.st !== 'resheno' && y.poel === z.az], nikoy: ['Неразпределени', (y) => y.st !== 'resheno' && !y.poel], '': ['Отворени', (y) => y.st !== 'resheno'], resheni: ['Решени', (y) => y.st === 'resheno'] };
  const g = Object.hasOwn(G, filtar.zapitvaniya) ? filtar.zapitvaniya : '', r = z.zapitvaniya.filter(G[g][1]), otv = z.zapitvaniya.filter(G[''][1]), kray = otv.filter((y) => !y.parvi && rabotni(sega, y.srok) < 2 * 3_600_000).length, mesets = z.zapitvaniya.filter((y) => y.resheno && y.resheno > sega - 30 * 86_400_000).length;
  return h`<h1>${otv.length ? `${broyat(otv.length, '1 запитване', 'запитвания')}${kray ? `, ${kray} към края на срока` : ''}` : 'Няма отворени запитвания'}</h1><p class="s">${rabotim(sega) ? 'Сега е работно време.' : 'Сега е извън работното време и часовникът е спрян.'}</p>
  <section class="karta chisla4"><div><p class="s">Нови</p><p class="sr">${otv.filter((y) => y.st === 'novo').length}</p></div><div><p class="s">В работа</p><p class="sr">${otv.filter((y) => y.st === 'raboti').length}</p></div><div><p class="s">Чакат клиента</p><p class="sr">${otv.filter((y) => y.st === 'chaka').length}</p></div><div><p class="s">Средно до първи отговор</p><p class="sr">${z.sredno === null ? 'още няма' : RAB(z.sredno)}</p></div><div><p class="s">Решени за 30 дни</p><p class="sr">${mesets}</p></div></section>
  <div class="chipove" role="group" aria-label="Кои">${Object.entries(G).map(([k, [t, f]]) => h`<button type="button" class="chip" data-a="grupaZ" data-id="${k}" aria-pressed="${g === k}">${t}<span>${z.zapitvaniya.filter(f).length}</span></button>`)}</div>
  <section class="karta">${r.length ? h`<table class="karti"><thead><tr><th>№</th><th>Запитване</th><th>Вход и план</th><th>Поел</th><th>Състояние</th><th>Първи отговор</th></tr></thead><tbody>${r.map((y) => h`<tr><td>${nomer(y.n)}</td><td data-l="Запитване"><span><a href="#zapitvaniya/${y.n}"><b>${y.zaglavie}</b></a><br><span class="s">${VIDOVE[y.vid]}</span></span></td><td data-l="Вход"><span>${y.vhod || 'Без вход'}${y.nivo && h`<br><span class="s">${NIVA[y.nivo]?.ime}</span>`}</span></td><td data-l="Поел">${y.poel ? koy(y.poel) : h`<span class="s">Никой</span>`}</td><td data-l="Състояние">${zn(...ZA_EKIPA[y.st])}</td><td data-l="Първи отговор">${srokat(y, sega)}</td></tr>`)}</tbody></table>` : h`<p>Няма такива.</p>`}</section>
  <div class="kol"><section class="karta"><h2>Работно време</h2><p style="margin:0">Понеделник до петък, 8:00 до 18:00 ч. Официалните празници са почивни. Първият отговор е до ${CHASOVE_ZA_OTGOVOR} работни часа.</p></section><section class="karta nebe"><h2>Часовникът спира извън работно време</h2><p style="margin:0">Запитване от петък в 17:00 ч. има срок до понеделник в 15:00 ч. Поддръжката влиза във входа само с разрешение от домоуправителя и всяко влизане остава в журнала.</p></section></div>`;
}
export { kakESmetnato, broyObekti, kratko };
