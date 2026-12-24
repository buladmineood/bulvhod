// Таблата: „Табло“ за управлението и „Моят вход“, „Разходи“, „Отчети“ за всеки с достъп.
import { h, znak, opts } from '../kasa/src/html.js';
import { format, sbor } from '../kasa/src/pari.js';
import { periodNa, sledvasht, pokazhiData, pokazhiPeriod } from '../kasa/src/dati.js';
import { FONDOVE, VID_RAZHOD } from '../kasa/src/zues.js';
import { saldo, posledenPriklyuchen, posledenOtchet } from '../kasa/src/dnevnik.js';
import { otchetList } from '../kasa/src/listove.js';
import { koloni, lenti, napredak, poVid } from '../obshto/grafiki.js';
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
export function tablo(s, k, { dnes, rolya, zayavki, kam }) {
  const tozi = periodNa(dnes), periodi = [...new Set(k.nachisleniya.map((x) => x.period).filter(Boolean))].sort();
  const minali = periodi.filter((p) => p <= tozi), m = minali.at(-1) ?? periodi.at(-1);
  const za = (p) => { const r = k.nachisleniya.filter((x) => x.period === p); return { period: p, a: sbor(r, (x) => x.suma), b: sbor(r, (x) => x.suma - x.ostatak) }; };
  const tekusht = m && za(m), dom = rolya === 'domoupravitel';
  const platen = [...k.razhodi.values()].filter((r) => r.st === 'platen').map((r) => ({ ...r, data: r.platenData }));

  const dekl = new Set(s.deklaratsii.filter((d) => d.st === 'podadena').map((d) => d.obekt));
  const sast = (id) => {
    const zad = k.nachisleniya.filter((x) => x.obekt === id && x.ostatak > 0), pros = zad.filter((x) => x.padezh < dnes);
    if (pros.length) return ['zle', `! ${format(sbor(pros, (x) => x.ostatak))}`, 'Просрочено'];
    if (zad.length) return ['', `… ${format(sbor(zad, (x) => x.ostatak))}`, 'Дължи'];
    return dekl.has(id) ? ['', '… Декларация', 'Чака вписване'] : ['ok', '✓ Платено', ''];
  };
  const vsichki = k.obekti.map((o) => [o, sast(o.id)]), prosrocheni = vsichki.filter(([, x]) => x[0] === 'zle').length;
  const etazhi = [...new Set(k.obekti.map((o) => o.etazh))].sort((a, b) => b - a);

  const chaka = [], dobavi = (vid, tekst, vrazka, buton) => chaka.push([vid, tekst, vrazka, buton]);
  const pari = { poddrazhka: saldo(k, { fond: 'poddrazhka' }), remont: saldo(k, { fond: 'remont' }) };
  const chakashti = [...k.razhodi.values()].filter((r) => r.st === 'chaka'), odobreni = [...k.razhodi.values()].filter((r) => r.st === 'odobren');
  if (dom) {
    if (zayavki.length) dobavi('chaka', zayavki.length === 1 ? `Заявка за достъп: ${zayavki[0].obekt}` : `${zayavki.length} заявки за достъп`, '#obekti', 'Вижте');
    for (const r of chakashti.slice(0, 3)) dobavi('chaka', `${r.dostavchik}, ${format(r.suma)}`, kam('kasa', 'razhodi'), 'Одобрете');
    if (chakashti.length > 3) dobavi('chaka', `Още ${chakashti.length - 3} разхода чакат одобрение`, kam('kasa', 'razhodi'), 'Вижте');
    if (dekl.size) dobavi('chaka', dekl.size === 1 ? `Декларация от ${s.obekti.find((o) => o.id === [...dekl][0])?.ime}` : `${dekl.size} декларации за вписване`, '#kniga', 'Впишете');
    if (!periodi.includes(tozi)) dobavi('chaka', `Таксите за ${bezGodina(tozi)} не са начислени`, kam('kasa', 'taksi'), 'Начислете');
    const pub = posledenOtchet(k), purvi = pub ? sledvasht(pub) : periodNa(k.dvizheniya[0]?.data ?? dnes);
    if (purvi < tozi) dobavi('chaka', `Отчетът за ${bezGodina(purvi)} не е публикуван`, kam('kasa', 'otcheti'), 'Публикувайте');
    const i = posledenIzbor(s, 'upravlenie'), md = i && mandat(i, dnes);
    if (md && md.st !== 'deystva') dobavi(md.st === 'iztekal' ? 'zle' : 'chaka', md.tekst, '#organi', 'Вижте');
    if (vpisvane(s, k.nastroyki.remont).st === 'nyama') dobavi('chaka', 'Входът не е вписан в регистъра на общината', '#obshtina', 'Вижте');
  }
  if (rolya === 'kasier') {
    for (const r of odobreni.slice(0, 4)) dobavi('chaka', `За плащане: ${r.dostavchik}, ${format(r.suma)}`, kam('kasa', 'razhodi'), 'Платете');
    if (k.dvizheniya.some((d) => d.myasto === 'kasa' && d.data > posledenPriklyuchen(k) && d.data < dnes)) dobavi('chaka', 'Касата не е приключена за минали дни', kam('kasa', 'priklyuchvane'), 'Приключете');
  }
  if (prosrocheni) dobavi('zle', prosrocheni === 1 ? '1 обект с просрочени такси' : `${prosrocheni} обекта с просрочени такси`, kam('kasa', 'plashtaniya'), 'Вижте');

  const byudzhet = sbor(k.nastroyki.byudzhet, (r) => r.suma), za_ = Math.floor(Math.max(0, pari.poddrazhka) / byudzhet);
  return h`<h1>${tekusht ? `Събрани са ${format(tekusht.b)} от ${format(tekusht.a)} за ${bezGodina(m)}` : 'Още няма начислени такси'}</h1>
  <div class="tablo">
    <section class="karta k5"><h2>Входът днес</h2><div class="vhod"><i></i><div>${etazhi.map((e) => h`<div class="etazh" role="group" aria-label="${e ? `Етаж ${e}` : 'Партер'}">${vsichki.filter(([o]) => o.etazh === e).map(([o, [kl, tekst, oshte]]) => h`<div class="obekt ${kl}"><b>${o.ime}</b><span>${tekst}</span>${oshte && h`<span>${oshte}</span>`}</div>`)}</div>`)}</div></div></section>
    <div class="k7 tablo" style="margin:0;gap:20px;height:auto">
      <section class="karta k12">${periodi.length ? koloni((minali.length ? minali : periodi).slice(-6).map(za), ['Начислено', 'Събрано']) : h`<h2>Начислено и събрано</h2><p>Графиката ще тръгне с първите такси.</p>${dom && h`<p><a href="${kam('kasa', 'taksi')}">Начислете таксите</a></p>`}`}</section>
      <section class="karta k12"><div class="fondove-dva">
        <div><p class="s">Фонд „${FONDOVE.poddrazhka}“</p><p class="chislo">${format(pari.poddrazhka)}</p><p class="s" style="margin-top:8px">${za_ >= 1 ? `Стига за ${za_ === 1 ? 'един месец' : `${za_} месеца`}` : 'Не стига за един месец'} при бюджет ${format(byudzhet)}</p></div>
        <div><p class="s">Фонд „${FONDOVE.remont}“</p><p class="chislo">${format(pari.remont)}</p>${k.tsel ? REMONT_CEL(pari.remont, k.tsel) : dom && h`<p class="s" style="margin-top:8px"><a href="${kam('kasa', 'fondove')}">Запишете за какво се събира</a></p>`}</div></div></section>
    </div>
    ${razhodiKarta(platen, tozi, (mes, x) => `Платени разходи за ${mes}: ${x}`, 'k6')}
    <section class="karta k6"><h2>Чака Вас</h2>${chaka.length ? h`<ul class="redove prosti">${chaka.map(([vid, tekst, vrazka, buton]) => h`<li>${znak(vid, tekst)}<a href="${vrazka}">${buton}</a></li>`)}</ul>` : h`<p>${znak('ok', 'Нищо не чака.')}</p>`}</section>
  </div>`;
}

// ---- за всеки с достъп; всичко идва от сървъра вече отсято (src/izgled.js)
const ST = { platen: ['ok', 'Платен'], odobren: ['chaka', 'Чака плащане'] };
const spisakRazhodi = (r) => h`<ul class="redove">${r.map((x) => h`<li><span class="s">${kasaData(x.data)}</span><span>${x.dostavchik}<br><span class="s">${VID_RAZHOD[x.vid].replace(/^Разходи за /, '').replace(/^./, (z) => z.toUpperCase())}</span></span><span class="n">${format(x.suma)}</span>${znak(...ST[x.st])}</li>`)}</ul>`;
const spisakOtcheti = (o) => h`<ul class="redove prosti">${o.map((x) => h`<li><span><b>${bezGodina(x.period).replace(/^./, (z) => z.toUpperCase())} ${x.period.slice(0, 4)} г.</b><br><span class="s">публикуван на ${pokazhiData(x.data)}</span></span><button type="button" class="link" data-a="otchet" data-id="${x.period}">Отворете</button></li>`)}</ul>`;

export function moyatVhod(p, moi, dnes) {
  const zad = moi.flatMap((o) => p.zadalzheniya[o.id] ?? []), suma = (f) => sbor(zad.filter((x) => !f || x.fond === f), (x) => x.ostatak), vsichko = suma();
  const padezh = zad.map((x) => x.padezh).sort()[0], kakvo = moi.length === 1 ? moi[0].ime : `Вашите ${moi.length} обекта`;
  const dalg = h`<section class="marka-karta k4"><div>${vsichko
    ? h`<p>${kakvo} ${moi.length === 1 ? 'дължи' : 'дължат'}</p><p class="chislo">${format(vsichko)}</p><p>${suma('poddrazhka') > 0 && h`${format(suma('poddrazhka'))} поддържане<br>`}${suma('remont') > 0 && h`${format(suma('remont'))} ремонт<br>`}${padezh < dnes ? `Падежът беше на ${pokazhiData(padezh)}` : `до ${pokazhiData(padezh)}`}</p>`
    : h`<p>${kakvo}</p><p class="chislo">Платено</p><p>Няма задължения към входа.</p>`}</div>${vsichko > 0 && h`<button type="button" data-a="kakSePlashta">Как се плаща</button>`}</section>`;
  return h`<h1>${moi.length ? 'Моят вход' : 'Входът'}</h1><div class="tablo">${moi.length > 0 && dalg}
    ${razhodiKarta(p.razhodi, periodNa(dnes), (mes, x) => `Къде отидоха парите през ${mes}: ${x}`, moi.length ? 'k8' : 'k12')}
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
