// Таблата: „Табло“ за управлението и „Моят вход“, „Разходи“, „Отчети“ за всеки с достъп.
import { h, znak, opts } from '../kasa/src/html.js';
import { format, sbor } from '../kasa/src/pari.js';
import { periodNa, sledvasht, pokazhiData, pokazhiPeriod } from '../kasa/src/dati.js';
import { FONDOVE, VID_RAZHOD } from '../kasa/src/zues.js';
import { saldo, posledenPriklyuchen, posledenOtchet } from '../kasa/src/dnevnik.js';
import { otchetList } from '../kasa/src/listove.js';
import { koloni, lenti, napredak, poVid } from '../obshto/grafiki.js';
import { ko, zn, dva } from '../obshto/relsa.js';
import { imeDen } from '../obshto/rabotno.js';
import { denOtSedmitsata } from './src/moduli/obshto.js';
import { plyusDni } from './src/srokove.js';
import { posledenIzbor, mandat, vpisvane } from './src/organi.js';

const bezGodina = (p) => pokazhiPeriod(p).split(' ')[0];
const kasaData = (d) => pokazhiData(d).slice(0, 6);
const REMONT_CEL = (ima, tsel) => h`${napredak(ima / tsel.suma)}<p class="s">${ima >= tsel.suma ? 'Събрани са за' : `${Math.floor(Math.max(0, ima) / tsel.suma * 100)}% от целта`}: ${tsel.ime}, ${format(tsel.suma)}</p>`;

/** Последният месец с платени разходи, не по-късен от този. */
function mesetsSRazhodi(razhodi, tozi) {
  const m = razhodi.filter((r) => r.st === 'platen').map((r) => periodNa(r.data)).filter((p) => p <= tozi).sort().at(-1) ?? tozi;
  return { m, redove: razhodi.filter((r) => r.st === 'platen' && periodNa(r.data) === m) };
}
function razhodiKarta(razhodi, tozi, zaglavie, kl) {
  const { m, redove } = mesetsSRazhodi(razhodi, tozi);
  return h`<section class="karta ${kl}"><h2>${zaglavie(bezGodina(m), format(sbor(redove, (r) => r.suma)))}</h2>${redove.length ? lenti(poVid(redove, VID_RAZHOD)) : h`<p class="s">Още няма платени разходи.</p>`}</section>`;
}

// ---- за управлението
const POZDRAV = (chas) => (chas < 11 ? 'Добро утро' : chas < 18 ? 'Добър ден' : 'Добър вечер');
const lineyka = (x) => h`<span class="lineyka"><i style="width:${Math.max(0, Math.min(100, x * 100))}%"></i></span>`;
/** Предстоящите седем дни; `sabitiya` са от календара. */
export function sedmitsa(sabitiya, dnes) {
  const dni = [...Array(7).keys()].map((i) => plyusDni(dnes, i));
  return h`<section class="karta"><div class="gl" style="margin-bottom:12px"><h2>Следващите седем дни</h2><a href="#kalendar">Целият календар</a></div><div class="sedmitsa">${dni.map((d, i) => h`<div class="${i ? '' : 'dn'}"><span>${['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'][denOtSedmitsata(d)]}</span><b>${Number(d.slice(8))}</b>${sabitiya.filter((x) => x.data === d).slice(0, 3).map((x) => h`<em class="sb ${x.grupa}" title="${x.tekst}">${x.ot && `${x.ot} `}${x.tekst}</em>`)}</div>`)}</div></section>`;
}
/** Какво чака човека: икона, какво, пояснение, връзка и бутон. */
export const chakaVas = (r, vid = 'karta') => h`<section class="${vid}"><h2>Чака Вас</h2>${r.length ? h`<ul class="spisak">${r.map(([ik, t, pod, kam, b]) => h`<li>${ko(ik)}<span class="g">${dva(t, pod)}</span><a class="kopche vtori" href="${kam}">${b}</a></li>`)}</ul>` : h`<p>${zn('ok', 'Нищо не чака')}</p>`}</section>`;

export function tablo(s, k, { dnes, chas, rolya, zayavki, kam, ime, sabitiya, oshte, anketa }) {
  const tozi = periodNa(dnes), periodi = [...new Set(k.nachisleniya.map((x) => x.period).filter(Boolean))].sort();
  const minali = periodi.filter((p) => p <= tozi), m = minali.at(-1) ?? periodi.at(-1);
  const za = (p) => { const r = k.nachisleniya.filter((x) => x.period === p); return { period: p, a: sbor(r, (x) => x.suma), b: sbor(r, (x) => x.suma - x.ostatak) }; };
  const tekusht = m && za(m), dom = rolya === 'domoupravitel';
  const platen = [...k.razhodi.values()].filter((r) => r.st === 'platen').map((r) => ({ ...r, data: r.platenData }));

  const dekl = new Set(s.deklaratsii.filter((d) => d.st === 'podadena').map((d) => d.obekt));
  const sast = (id) => {
    const zad = k.nachisleniya.filter((x) => x.obekt === id && x.ostatak > 0), pros = zad.filter((x) => x.padezh < dnes);
    if (pros.length) return ['zle', h`${format(sbor(pros, (x) => x.ostatak))}<br>! Дължи`];
    if (zad.length) return ['chaka', h`${format(sbor(zad, (x) => x.ostatak))}<br>… Предстои`];
    return dekl.has(id) ? ['chaka', h`Декларация<br>… Чака`] : ['ok', '✓ Платено'];
  };
  const vsichki = k.obekti.map((o) => [o, sast(o.id)]), prosrocheni = vsichki.filter(([, x]) => x[0] === 'zle').length;
  const etazhi = [...new Set(k.obekti.map((o) => o.etazh))].sort((a, b) => b - a), naEtazh = Math.max(...etazhi.map((e) => k.obekti.filter((o) => o.etazh === e).length));

  const chaka = [], dobavi = (...x) => chaka.push(x);
  const pari = { poddrazhka: saldo(k, { fond: 'poddrazhka' }), remont: saldo(k, { fond: 'remont' }) };
  const chakashti = [...k.razhodi.values()].filter((r) => r.st === 'chaka'), odobreni = [...k.razhodi.values()].filter((r) => r.st === 'odobren');
  if (zayavki.length) dobavi('users', zayavki.length === 1 ? `Заявка за достъп: ${zayavki[0].obekt}` : `${zayavki.length} заявки за достъп`, zayavki[0].ime, '#hora', 'Вижте');
  if (dom) {
    for (const r of chakashti.slice(0, 3)) dobavi('receipt', `${r.dostavchik}, ${format(r.suma)}`, 'Разход за одобрение', kam('kasa', 'razhodi'), 'Одобрете');
    if (chakashti.length > 3) dobavi('receipt', `Още ${chakashti.length - 3} разхода`, 'Чакат одобрение', kam('kasa', 'razhodi'), 'Вижте');
    if (dekl.size) dobavi('file-text', dekl.size === 1 ? `Декларация от ${s.obekti.find((o) => o.id === [...dekl][0])?.ime}` : `${dekl.size} декларации`, 'За вписване в книгата', '#kniga', 'Впишете');
    if (!periodi.includes(tozi)) dobavi('calculator', `Такси за ${bezGodina(tozi)}`, 'Още не са начислени', kam('kasa', 'taksi'), 'Начислете');
    const pub = posledenOtchet(k), purvi = pub ? sledvasht(pub) : periodNa(k.dvizheniya[0]?.data ?? dnes);
    if (purvi < tozi) dobavi('chart-column', `Отчет за ${bezGodina(purvi)}`, 'Още не е публикуван', kam('kasa', 'otcheti'), 'Публикувайте');
    const i = posledenIzbor(s, 'upravlenie'), md = i && mandat(i, dnes);
    if (md && md.st !== 'deystva') dobavi('badge-check', 'Мандат на управлението', md.tekst, '#organi', 'Вижте');
    if (vpisvane(s, k.nastroyki.remont).st === 'nyama') dobavi('landmark', 'Входът не е вписан', 'В регистъра на общината', '#obshtina', 'Вижте');
  }
  if (rolya === 'kasier') {
    for (const r of odobreni.slice(0, 4)) dobavi('receipt', `${r.dostavchik}, ${format(r.suma)}`, 'Одобрен, за плащане', kam('kasa', 'razhodi'), 'Платете');
    if (k.dvizheniya.some((d) => d.myasto === 'kasa' && d.data > posledenPriklyuchen(k) && d.data < dnes)) dobavi('lock', 'Касата не е приключена', 'Има движения от минали дни', kam('kasa', 'priklyuchvane'), 'Приключете');
  }
  if (prosrocheni) dobavi('wallet', prosrocheni === 1 ? '1 обект с просрочени такси' : `${prosrocheni} обекта с просрочени такси`, format(sbor(k.nachisleniya.filter((x) => x.ostatak > 0 && x.padezh < dnes), (x) => x.ostatak)), kam('kasa', 'plashtaniya'), 'Вижте');
  chaka.push(...oshte);

  const byudzhet = sbor(k.nastroyki.byudzhet, (r) => r.suma), za_ = Math.floor(Math.max(0, pari.poddrazhka) / byudzhet), ost = tekusht && tekusht.a - tekusht.b;
  const strana = (r) => h`<div class="strana">${r.map(([o, [kl, tekst]]) => h`<div class="${kl}"><b>${o.ime}</b>${tekst}</div>`)}</div>`;
  return h`<p class="nad">${imeDen(dnes).replace(/^./, (z) => z.toUpperCase())}, ${pokazhiData(dnes)}</p><h1>${POZDRAV(chas)}${ime && `, ${ime.split(' ')[0]}`}</h1><p class="s">${chaka.length ? `${chaka.length === 1 ? '1 нещо чака' : `${chaka.length} неща чакат`} действие.` : 'Нищо не чака действие.'}</p>
  <div class="kol shir"><div class="kup">
    <div class="dyal2"><section class="karta sin"><p class="s">${tekusht ? `Събрани за ${bezGodina(m)}` : 'Такси'}</p>${tekusht ? h`<p class="goliyamo">${format(tekusht.b)}</p>${lineyka(tekusht.b / tekusht.a)}<p style="margin:0">от ${format(tekusht.a)}${ost > 0 ? `, остават ${format(ost)}` : ''}</p>` : h`<p>Още няма начислени.</p>`}</section>
      <section class="karta pyasak"><p class="s">Фонд „${FONDOVE.remont}“</p><p class="goliyamo">${format(pari.remont)}</p>${k.tsel ? h`${lineyka(pari.remont / k.tsel.suma)}<p style="margin:0">от ${format(k.tsel.suma)}, ${k.tsel.ime}</p>` : dom && h`<p style="margin:0"><a href="${kam('kasa', 'fondove')}">Запишете за какво се събира</a></p>`}</section></div>
    ${chakaVas(chaka)}
    ${sedmitsa(sabitiya, dnes)}
    <section class="karta">${periodi.length ? koloni((minali.length ? minali : periodi).slice(-6).map(za), ['Начислено', 'Събрано']) : h`<h2>Начислено и събрано</h2><p>Графиката ще тръгне с първите такси.</p>`}</section></div>
  <div class="kup"><section class="karta"><h2>Входът днес</h2><div class="etazhi" style="--l:${Math.ceil(naEtazh / 2)}fr;--d:${Math.max(1, Math.floor(naEtazh / 2))}fr">${etazhi.map((e) => { const r = vsichki.filter(([o]) => o.etazh === e), n = Math.ceil(r.length / 2); return h`<div class="${r.length === 1 ? 'sam' : ''}" role="group" aria-label="${e ? `Етаж ${e}` : 'Партер'}">${strana(r.slice(0, n))}${r.length > 1 && h`<i></i>${strana(r.slice(n))}`}</div>`; })}</div></section>
    <section class="karta"><p class="s">Фонд „${FONDOVE.poddrazhka}“</p><p class="goliyamo">${format(pari.poddrazhka)}</p><p class="s" style="margin:8px 0 0">${za_ >= 1 ? `Стига за ${za_ === 1 ? 'един месец' : `${za_} месеца`}` : 'Не стига за един месец'} при бюджет ${format(byudzhet)}</p></section>
    ${anketa && h`<section class="karta nebe fo"><div class="ime-red">${ko('vote', 'n')}<h2 style="margin:0">${anketa.vapros}</h2></div><p>${anketa.glasuvali} от ${anketa.mozhe} гласуваха.</p><p><a href="#ankety/${anketa.id}">Вижте анкетата</a></p></section>`}
    ${razhodiKarta(platen, tozi, (mes, x) => `Платени разходи за ${mes}: ${x}`, '')}</div></div>`;
}

// ---- за всеки с достъп; всичко идва от сървъра вече отсято (src/izgled.js)
const ST = { platen: ['ok', 'Платен'], odobren: ['chaka', 'Чака плащане'] };
const spisakRazhodi = (r) => h`<ul class="redove">${r.map((x) => h`<li><span class="s">${kasaData(x.data)}</span><span>${x.dostavchik}<br><span class="s">${VID_RAZHOD[x.vid].replace(/^Разходи за /, '').replace(/^./, (z) => z.toUpperCase())}</span></span><span class="n">${format(x.suma)}</span>${znak(...ST[x.st])}</li>`)}</ul>`;
const spisakOtcheti = (o) => h`<ul class="redove prosti">${o.map((x) => h`<li><span><b>${bezGodina(x.period).replace(/^./, (z) => z.toUpperCase())} ${x.period.slice(0, 4)} г.</b><br><span class="s">публикуван на ${pokazhiData(x.data)}</span></span><button type="button" class="link" data-a="otchet" data-id="${x.period}">Отворете</button></li>`)}</ul>`;

export function moyatVhod(p, moi, dnes, { ime, sabitiya, oshte }) {
  const zad = moi.flatMap((o) => p.zadalzheniya[o.id] ?? []), suma = (f) => sbor(zad.filter((x) => !f || x.fond === f), (x) => x.ostatak), vsichko = suma();
  const padezh = zad.map((x) => x.padezh).sort()[0], kakvo = moi.length === 1 ? moi[0].ime : `Вашите ${moi.length} обекта`;
  const dalg = h`<section class="marka-karta k4"><div>${vsichko
    ? h`<p>${kakvo} ${moi.length === 1 ? 'дължи' : 'дължат'}</p><p class="chislo">${format(vsichko)}</p><p>${suma('poddrazhka') > 0 && h`${format(suma('poddrazhka'))} поддържане<br>`}${suma('remont') > 0 && h`${format(suma('remont'))} ремонт<br>`}${padezh < dnes ? `Падежът беше на ${pokazhiData(padezh)}` : `до ${pokazhiData(padezh)}`}</p>`
    : h`<p>${kakvo}</p><p class="chislo">Платено</p><p>Няма задължения към входа.</p>`}</div>${vsichko > 0 && h`<button type="button" data-a="kakSePlashta">Как се плаща</button>`}</section>`;
  return h`<p class="nad">${moi.length ? 'Моят вход' : 'Входът'}</p><h1>Здравейте${ime && `, ${ime.split(' ')[0]}`}</h1><div class="tablo">${moi.length > 0 && dalg}${chakaVas(oshte, `karta ${moi.length ? 'k8' : 'k12'}`)}<div class="k12">${sedmitsa(sabitiya, dnes)}</div>
    ${razhodiKarta(p.razhodi, periodNa(dnes), (mes, x) => `Къде отидоха парите през ${mes}: ${x}`, 'k12')}
    <section class="karta k7"><h2>Текущи разходи</h2>${p.razhodi.length ? h`${spisakRazhodi(p.razhodi.slice(0, 6))}<p style="margin:10px 0 0"><a href="#razhodi">Всички разходи</a></p>` : h`<p class="s">Още няма одобрени разходи.</p>`}</section>
    <div class="k5" style="display:grid;gap:20px;align-content:start"><section class="karta"><h2>Публикувани отчети</h2>${p.otcheti.length ? h`${spisakOtcheti(p.otcheti.slice(0, 3))}${p.otcheti.length > 3 && h`<p style="margin:10px 0 0"><a href="#otcheti">Всички отчети</a></p>`}` : h`<p class="s">Още няма публикуван отчет.</p>`}</section>
    <section class="karta" style="margin:0"><div class="fondove-dva">${Object.keys(FONDOVE).map((f) => h`<div><p class="s">Фонд „${FONDOVE[f]}“</p><p class="chislo" style="font-size:25px">${format(p.fondove[f])}</p>${f === 'remont' && p.tsel && REMONT_CEL(p.fondove[f], p.tsel)}</div>`)}</div></section></div></div>
  <p class="s" style="margin-top:20px">Виждат се общите суми на входа. Кой съсед колко дължи не се показва.</p>`;
}

export function razhodi(p, izbran) {
  const mesetsi = [...new Set(p.razhodi.map((r) => periodNa(r.data)))], m = mesetsi.includes(izbran) ? izbran : mesetsi[0];
  if (!m) return h`<h1>Разходи</h1><p>Още няма одобрени разходи. Тук излизат, щом домоуправителят ги одобри.</p>`;
  const r = p.razhodi.filter((x) => periodNa(x.data) === m), platen = r.filter((x) => x.st === 'platen'), chaka = sbor(r, (x) => x.suma) - sbor(platen, (x) => x.suma);
  return h`<h1>Разходи за ${pokazhiPeriod(m)}, общо ${format(sbor(platen, (x) => x.suma))}</h1><p class="s">${chaka ? `Още ${format(chaka)} са одобрени и чакат плащане.` : 'Всички одобрени разходи са платени.'}</p>
  <div class="poleta" style="max-width:260px"><label for="r-mesets">Месец<select id="r-mesets" data-c="mesetsRazhodi">${opts(mesetsi.map((x) => [x, pokazhiPeriod(x)]), m)}</select></label></div>
  <div class="tablo">${platen.length > 0 && h`<section class="karta k5"><h2>По вид</h2>${lenti(poVid(platen, VID_RAZHOD))}</section>`}<section class="karta ${platen.length ? 'k7' : 'k12'}"><h2>По документи</h2>${spisakRazhodi(r)}</section></div>`;
}

export function otcheti(p, otvoren, primer) {
  if (!p.otcheti.length) return h`<h1>Отчети</h1><p>Домоуправителят още не е публикувал отчет. Ежемесечният отчет излиза след края на месеца.</p>`;
  return h`<h1>Отчети</h1><p class="s">Публикуваният отчет е заключен: месецът вече не може да се променя.</p>
  <div class="tablo"><section class="karta k4" style="height:auto"><h2>Публикувани</h2>${spisakOtcheti(p.otcheti)}</section>
  <div class="k8">${otvoren ? h`<div class="butoni" style="margin-bottom:12px"><button type="button" data-a="svaliOtchet" data-id="${otvoren.otchet.ot}">Свалете PDF</button></div><article class="list" id="list">${otchetList(otvoren.es, otvoren.otchet, primer)}</article>` : h`<p class="s">Изберете месец, за да видите отчета.</p>`}</div></div>`;
}
