// Общо събрание: насрочване, покана, залата с кворума на живо, протокол и неприсъствено гласуване.
import { K, h, $, format, dnes, segaTochno, den, denIme, koga, pole, izbor, greshka, zapishiM, list, pokazhi, obektIme, sobstvenitsi, predsedatel, broy, zapaziFayl } from './k.js';
import { zn, dva, ko, otmetka, plochki } from '../../obshto/relsa.js';
import { VIDOVE_TOCHKI, GLASOVE, KVORUM, procent, nuzhno, nayRano, kvorumNa, golyamSobstvenik, rezultat, krayNeprisastveno, srokProtokol } from '../src/moduli/sabraniya.js';
import { praznik } from '../src/moduli/obshto.js';
import { ics } from '../src/moduli/kalendar.js';

const ST = { chernova: ['chaka', 'Подготвя се'], pokaneno: ['chaka', 'Поканата е поставена'], provedeno: ['ok', 'Проведено'] };
const nameri = (id) => K.m.sabraniya.find((x) => x.id === Number(id));
const upr = () => K.m.mozhe.upravlyava;
const sast = (x) => (x.otmeneno ? zn('zle', 'Отменено') : zn(...ST[x.st]));

export function sabraniya() {
  const [a, b] = K.put;
  if (a === 'novo' && upr()) return forma(null);
  const x = a && nameri(a);
  if (x && b === 'promeni' && upr() && x.st === 'chernova') return forma(x);
  if (x && b === 'zala' && upr() && x.st === 'pokaneno') return zala(x);
  if (x) return edno(x);
  const vsichki = [...K.m.sabraniya].sort((p, q) => q.data.localeCompare(p.data)), sledvashto = vsichki.filter((y) => !y.otmeneno && y.st !== 'provedeno' && y.data >= dnes()).at(-1);
  return h`<h1>${sledvashto ? `Следващото събрание е на ${den(sledvashto.data)}` : 'Общи събрания'}</h1>${upr() && h`<div class="butoni lb"><a class="kopche" href="#sabraniya/novo">Насрочете събрание</a></div>`}
  <section class="karta">${vsichki.length ? h`<ul class="spisak">${vsichki.map((y) => h`<li>${ko('gavel', y.st === 'provedeno' ? 'm' : '')}<span class="g">${dva(denIme(y.data), `${y.chas} ч., ${y.myasto}. ${broy(y.tochki.length, 'точка', 'точки')} в дневния ред`)}</span>${sast(y)}<a href="#sabraniya/${y.id}">Отворете</a></li>`)}</ul>` : h`<p>Още няма събрание. ${upr() ? 'Събрание се свиква поне веднъж годишно (чл. 12, ал. 1 ЗУЕС).' : 'Когато домоуправителят насрочи събрание, ще получите писмо.'}</p>`}</section>`;
}

// ---- насрочване
const nova = () => ({ data: '', chas: '19:00', myasto: '', speshno: false, imeyl: predsedatel()?.imeyl ?? '', tochki: [{ vid: 'obiknoveno', zaglavie: '', reshenie: '' }] });
export function chetiSabranie(f) {
  const d = Object.fromEntries(new FormData(f)), t = [];
  for (const [k, x] of new FormData(f)) { const m = /^t(\d+)-(\w+)$/.exec(k); if (m) (t[m[1]] ??= {})[m[2]] = x; }
  return { data: d.data, chas: d.chas, myasto: d.myasto, imeyl: d.imeyl, speshno: d.speshno === 'on', tochki: t.filter(Boolean) };
}
function forma(x) {
  const c = K.v.sabranie ??= x ? structuredClone({ data: x.data, chas: x.chas, myasto: x.myasto, imeyl: x.imeyl, speshno: x.speshno, tochki: x.tochki }) : nova();
  const rano = nayRano(dnes()), pr = c.data && praznik(c.data);
  const kazva = !c.data ? ['Първата възможна дата', `Ако поставите поканата днес, събранието може да е най-рано на ${den(rano)} (чл. 13, ал. 1).`] : pr && !c.speshno ? ['Датата е официален празник', `${den(c.data)} е ${pr}. Изберете друг ден (чл. 13, ал. 8).`] : c.data < rano && !c.speshno ? ['Датата е твърде близо', `При покана днес най-ранният ден е ${den(rano)}. По-рано може само при неотложен случай.`] : ['Датата е възможна', c.speshno ? 'При неотложен случай поканата е поне 24 часа по-рано.' : `Поставете поканата най-късно 7 дни по-рано. Денят е ${denIme(c.data).split(',')[0]}.`];
  return h`<p class="nad"><a href="#sabraniya">Общи събрания</a></p><h1>${x ? 'Промяна на събранието' : 'Ново общо събрание'}</h1>
  <form data-f="sabranie" data-id="${x?.id ?? ''}"><div class="kol"><section class="karta fo"><h2>Кога и къде</h2><div class="poleta"><label>Дата<input type="date" id="sb-data" name="data" value="${c.data}" min="${dnes()}" data-pri="sabranie" required></label><label>Час<input type="time" name="chas" value="${c.chas}" required></label></div>
    ${pole('myasto', 'Място', { st: c.myasto, attr: 'placeholder="Партерът на входа"', pod: 'В сградата или близо до нея (чл. 16, ал. 1).' })}
    <label class="izbor"><input type="checkbox" id="sb-sp" name="speshno" data-pri="sabranie" ${c.speshno ? 'checked' : ''}>Неотложен случай</label><div class="kapaka"><b>${kazva[0]}</b><p>${kazva[1]}</p></div></section>
    <section class="karta fo"><h2>Как стига поканата</h2><p><b>На входа.</b> Сваляте я в PDF заедно с протокола за поставяне. Това иска законът.</p><p><b>По имейл и в профила.</b> Тръгва сама до всички с достъп, когато запишете, че е поставена.</p><p><b>Напомняне.</b> Ден преди събранието.</p>${pole('imeyl', 'Имейл на управлението в поканата', { tip: 'email', st: c.imeyl, pod: 'Задължителен е (чл. 13, ал. 7).' })}</section></div>
  <section class="karta fo"><h2>Дневен ред</h2>${c.tochki.map((t, i) => h`<fieldset class="razdel fo"><legend class="skrito">Точка ${i + 1}</legend><div class="poleta"><label>${i + 1}. За какво<input name="t${i}-zaglavie" value="${t.zaglavie}" maxlength="200" required></label><label>Вид решение<select id="sb-v${i}" name="t${i}-vid" data-pri="sabranie">${Object.entries(VIDOVE_TOCHKI).map(([k, y]) => h`<option value="${k}" ${k === t.vid ? 'selected' : ''}>${y.ime}</option>`)}</select><small>${nuzhno(t.vid)}, ${VIDOVE_TOCHKI[t.vid].chl}</small></label></div><label>Проект за решение<textarea name="t${i}-reshenie" rows="2" maxlength="2000" required>${t.reshenie}</textarea></label>${c.tochki.length > 1 && h`<div><button type="button" class="link" data-a="sbMahni" data-id="${i}">Махнете точка ${i + 1}</button></div>`}</fieldset>`)}
    <div><button type="button" class="link" data-a="sbDobavi">Добавете точка</button></div><p class="s">По точка извън дневния ред събранието решава само в неотложен случай (чл. 16, ал. 3).</p></section>
  ${greshka}<div class="butoni" style="margin-top:20px"><button>Запазете събранието</button><a class="kopche vtori" href="#sabraniya${x ? `/${x.id}` : ''}">Откажете се</a></div></form>`;
}

// ---- едно събрание
function edno(x) {
  const minalo = `${x.data}T${x.chas}` <= segaTochno(), butoni = [];
  if (upr() && !x.otmeneno) {
    if (x.st === 'chernova') butoni.push(h`<button type="button" data-a="sbPostavena" data-id="${x.id}">Поставих поканата</button>`, h`<button type="button" class="vtori" data-a="sbPokana" data-id="${x.id}">Покана за печат</button>`, h`<a class="kopche vtori" href="#sabraniya/${x.id}/promeni">Променете</a>`);
    if (x.st === 'pokaneno') butoni.push(...(dnes() >= x.data ? [h`<a class="kopche" href="#sabraniya/${x.id}/zala">Водете събранието</a>`] : []), h`<button type="button" class="vtori" data-a="sbPokana" data-id="${x.id}">Покана за печат</button>`);
    if (x.st === 'provedeno') butoni.push(h`<button type="button" data-a="sbProtokol" data-id="${x.id}">Протокол</button>`, !x.saobshtenie && h`<button type="button" class="vtori" data-a="sbSaobshtenie" data-id="${x.id}">Поставих съобщението</button>`, krayNeprisastveno(x) >= dnes() && h`<button type="button" class="vtori" data-a="sbNeprisastveno" data-id="${x.id}">Въведете неприсъствен глас</button>`);
  } else if (!x.otmeneno) butoni.push(x.st === 'provedeno' ? h`<button type="button" data-a="sbProtokol" data-id="${x.id}">Протокол</button>` : h`<button type="button" data-a="sbIcs" data-id="${x.id}">Добавете в календара си</button>`, x.st === 'pokaneno' && h`<button type="button" class="vtori" data-a="sbPokana" data-id="${x.id}">Поканата</button>`);
  const nk = krayNeprisastveno(x), pr = x.st === 'provedeno';
  return h`<p class="nad"><a href="#sabraniya">Общи събрания</a></p><h1>${pr ? `Събрание на ${den(x.data)}` : `Общо събрание, ${denIme(x.data)}`}</h1><p class="s">${x.chas} ч., ${x.myasto}</p>${butoni.length > 0 && h`<div class="butoni lb">${butoni}</div>`}
  ${x.otmeneno && h`<div class="vnimanie" style="margin:0 0 20px"><span>${zn('zle', 'Отменено')} ${x.otmeneno}</span></div>`}
  <div class="kol shir"><section class="karta"><h2>Дневен ред</h2><ul class="spisak">${x.tochki.map((t, i) => { const r = pr && rezultat(x, i, K.s.obekti.map((o) => (o.idealni ? o : { ...o, idealni: 0 }))), moga = pr && K.s.obekti.every((o) => o.idealni); return h`<li style="align-items:flex-start"><b>${i + 1}.</b><span class="g"><b>${t.zaglavie}</b><br><span class="s tekst">${t.reshenie}</span><br><span class="s">${nuzhno(t.vid)}, ${VIDOVE_TOCHKI[t.vid].chl}</span>${moga && h`<br><span class="s">За ${procent(r.za)}, против ${procent(r.protiv)}, въздържали се ${procent(r.vazdarzhal)}</span>`}</span>${moga && (x.neprisastveno?.includes(i) && nk >= dnes() ? zn('chaka', `Гласува се до ${den(nk)}`) : zn(r.prieto ? 'ok' : 'zle', r.prieto ? 'Прието' : 'Не е прието'))}</li>`; })}</ul></section>
  <div class="kup">${pr ? h`<section class="karta fo"><h2>Протокол ${x.protokol}</h2><p>Председател: ${x.predsedatel}<br>Протоколчик: ${x.protokolchik}</p>${upr() && (x.saobshtenie ? zn('ok', `Съобщението е поставено на ${koga(x.saobshtenie)}`) : h`<p>${zn(srokProtokol(x) < dnes() ? 'zle' : 'chaka', `Съобщение на входа до ${den(srokProtokol(x))}`)}</p><p class="s">Протоколът се изготвя до 7 дни, а на входа се поставя съобщение, че е готов (чл. 16, ал. 6 и 7).</p>`)}</section>${upr() && x.deklaratsii.length > 0 && h`<section class="karta"><h2>Гласували неприсъствено</h2><ul class="spisak">${x.deklaratsii.map((d) => h`<li><span class="g">${dva(obektIme(d.obekt), `${d.ime}, ${den(d.poluchena)}`)}</span><span class="s">${d.dok}</span></li>`)}</ul></section>`}`
    : h`<section class="karta fo"><h2>${x.st === 'chernova' ? 'Какво следва' : 'Поканата'}</h2>${x.st === 'chernova' ? h`<p>1. Свалете поканата и я поставете на входа най-късно 7 дни преди събранието.</p><p>2. Някой собственик, ползвател или обитател подписва протокола за поставянето.</p><p>3. Натиснете „Поставих поканата“. Тогава тръгват и писмата.</p>` : h`<p>Поставена на ${koga(x.postavena)}.${x.svidetel ? ` Присъствал: ${x.svidetel}.` : ''}</p><p class="s">Кворумът е 51% от идеалните части. Ако ги няма, след един час са нужни 26%, а на следващия ден събранието се провежда с който дойде (чл. 15).</p>`}</section>${!upr() && !minalo && h`<section class="karta nebe fo"><h2>Ако не може да дойдете</h2><p>Упълномощете друг собственик или пълнолетен член на домакинството си, вписан в книгата. За друг човек трябва нотариална заверка. Един човек представлява най-много трима (чл. 14).</p><div><button type="button" class="vtori" data-a="sbPalnomoshtno" data-id="${x.id}">Пълномощно за печат</button></div></section>`}`}
    ${upr() && !x.otmeneno && !pr && h`<p><button type="button" class="link" data-a="sbOtmeni" data-id="${x.id}">Отменете събранието</button></p>`}</div></div>`;
}

// ---- залата
function hodat(x) {
  return K.v.hod?.id === x.id ? K.v.hod : (K.v.hod = { id: x.id, kvorum: x.kvorum ?? 'chas', prisastvie: structuredClone(x.prisastvie ?? {}), glasove: x.tochki.map((_, i) => ({ ...(x.glasove?.[i] ?? {}) })) });
}
export function chetiZala(f) {
  const c = K.v.hod, d = new FormData(f);
  c.kvorum = d.get('kvorum');
  c.prisastvie = {};
  for (const o of K.s.obekti) if (d.get(`p-${o.id}`)) c.prisastvie[o.id] = { ime: d.get(`i-${o.id}`) ?? '', chrez: d.get(`c-${o.id}`) ?? '' };
  c.glasove = c.glasove.map((_, i) => Object.fromEntries(Object.keys(c.prisastvie).map((o) => [o, d.get(`g${i}-${o}`)]).filter(([, g]) => g)));
  return c;
}
function zala(x) {
  const c = hodat(x), q = kvorumNa(x, K.s.obekti, c.prisastvie, c.kvorum, golyamSobstvenik(K.s, dnes())), t = { ...x, ...c };
  return h`<p class="nad"><a href="#sabraniya/${x.id}">Събрание на ${den(x.data)}</a></p><h1>${q.st ? `Има кворум: ${procent(q.ima)}` : `Представени са ${procent(q.ima)}`}</h1><p class="s">Нужни са ${q.tryabva ? procent(q.tryabva) : 'идеалните части на който дойде'}. ${KVORUM[c.kvorum]}.</p>
  <form data-f="zala" data-id="${x.id}"><section class="karta fo"><div class="lenta-dyal" role="img" aria-label="Представени ${procent(q.ima)}"><i style="flex:${q.ima}"></i><span style="flex:${Math.max(0, 100_000 - q.ima)}"></span><u style="left:${q.tryabva / 1000}%"></u></div>
    <fieldset><legend>Кога започна</legend>${plochki('kvorum', Object.entries(KVORUM), c.kvorum)}</fieldset></section>
  <section class="karta"><h2>Кой е дошъл</h2><table class="karti"><thead><tr><th>Обект</th><th>Собственик</th><th>Чрез кого</th><th class="n">Идеални части</th>${x.tochki.map((_, i) => h`<th>Точка ${i + 1}</th>`)}</tr></thead><tbody>${K.s.obekti.map((o) => { const p = c.prisastvie[o.id]; return h`<tr><td data-l="Обект"><label class="izbor"><input type="checkbox" id="z-${o.id}" name="p-${o.id}" data-pri="zala" ${p ? 'checked' : ''}><b>${o.ime}</b></label></td><td data-l="Собственик"><input name="i-${o.id}" aria-label="Собственик на ${o.ime}" value="${p?.ime || sobstvenitsi(o.id).map((y) => y.ime).join(', ')}"></td><td data-l="Чрез кого"><input name="c-${o.id}" aria-label="Представител за ${o.ime}" value="${p?.chrez ?? ''}" placeholder="Лично"></td><td class="n" data-l="Идеални части">${procent(o.idealni)}</td>${x.tochki.map((_, i) => h`<td data-l="Точка ${i + 1}"><select id="z${i}-${o.id}" name="g${i}-${o.id}" aria-label="${o.ime}, точка ${i + 1}" data-pri="zala" ${p ? '' : 'disabled'}><option value="">Не е гласувал</option>${Object.entries(GLASOVE).map(([k, y]) => h`<option value="${k}" ${c.glasove[i][o.id] === k ? 'selected' : ''}>${y}</option>`)}</select></td>`)}</tr>`; })}</tbody></table></section>
  <section class="karta"><h2>Гласуване</h2><ul class="spisak">${x.tochki.map((y, i) => { const r = rezultat(t, i, K.s.obekti); return h`<li><span class="g"><b>${i + 1}. ${y.zaglavie}</b><br><span class="s">${nuzhno(y.vid)}. За ${procent(r.za)}, против ${procent(r.protiv)}, въздържали се ${procent(r.vazdarzhal)}</span></span>${zn(r.prieto ? 'ok' : 'chaka', r.prieto ? 'Прието' : `Нужни са ${procent(r.granitsa)}`)}<button type="button" class="link" data-a="sbVsichkiZa" data-id="${i}">Останалите са „За“</button></li>`; })}</ul></section>
  <section class="karta fo"><h2>За протокола</h2><div class="poleta">${pole('predsedatel', 'Председател на събранието', { st: predsedatel()?.ime ?? '', nezad: true })}${pole('protokolchik', 'Протоколчик', { nezad: true })}</div>${pole('belezhki', 'Изказвания и предложения', { tip: 'dalag', nezad: true })}
    ${x.tochki.some((y) => VIDOVE_TOCHKI[y.vid].neprisastveno) && h`<fieldset><legend>Точки, по които събранието реши да има и неприсъствено гласуване</legend>${x.tochki.map((y, i) => VIDOVE_TOCHKI[y.vid].neprisastveno && otmetka(`n-${i}`, `${i + 1}. ${y.zaglavie}`))}<p class="s">Който не е бил на събранието, гласува с декларация до 7 дни (чл. 17а).</p></fieldset>`}</section>
  ${greshka}<div class="butoni" style="margin-top:20px"><button name="kak" value="protokol">Съставете протокола</button><button type="button" class="vtori" data-a="sbZapazi" data-id="${x.id}">Запазете засега</button></div></form>`;
}

// ---- листове
function pokana(x) {
  const u = predsedatel();
  return list('Покана за общо събрание', `По чл. 13 ЗУЕС. ${K.s.es.adres}`, h`<p>Управителният съвет (управителят) кани собствениците на общо събрание на <b>${denIme(x.data)}, от ${x.chas} ч.</b>, на място: <b>${x.myasto}</b>.</p>
  <h3>Дневен ред</h3><table><thead><tr><th>№</th><th>Точка и проект за решение</th><th>Нужно мнозинство</th></tr></thead><tbody>${x.tochki.map((t, i) => h`<tr><td>${i + 1}</td><td><b>${t.zaglavie}</b><br>${t.reshenie}</td><td>${nuzhno(t.vid)}<br><span class="s">${VIDOVE_TOCHKI[t.vid].chl}</span></td></tr>`)}</tbody></table>
  <p>Ако в обявения час са представени по-малко от 51 на сто от идеалните части, събранието се провежда един час по-късно, на същото място и при същия дневен ред, ако са представени поне 26 на сто. Ако и тогава няма кворум, събранието се провежда на следващия ден от ${x.chas} ч. на същото място (чл. 15).</p>
  <p>Собственик може да участва и чрез представител по реда на чл. 14. Материалите по дневния ред са при управлението и в профила на всеки собственик в БулВход.</p>
  <p>Имейл на управлението: ${x.imeyl}</p><p>Поставена на входа на ........................ г. в ............ ч.</p><div class="podpisi"><span>${u?.ime ?? 'Председател на управителния съвет (управител)'}</span></div>
  <h2>Протокол за поставяне на поканата</h2><p>Днес, ........................ г., в ............ ч., на видно и общодостъпно място на входа на ${K.s.es.adres} е поставена поканата за общото събрание на ${den(x.data)}</p><table><thead><tr><th>Качество</th><th>Три имена</th><th>Подпис</th></tr></thead><tbody><tr class="prazen"><td>Поставил поканата</td><td>${u?.ime ?? ''}</td><td></td></tr><tr class="prazen"><td>Собственик, ползвател или обитател</td><td>${x.svidetel ?? ''}</td><td></td></tr></tbody></table>`, 'Покана за общо събрание');
}
function protokol(x) {
  const q = kvorumNa(x, K.s.obekti, x.prisastvie, x.kvorum), nk = krayNeprisastveno(x), vsichki = K.s.obekti.every((o) => o.idealni);
  return list(`Протокол ${x.protokol}`, `От общо събрание на етажната собственост, ${denIme(x.data)}, ${x.chas} ч., ${x.myasto}. По чл. 16, ал. 5 ЗУЕС.`, h`<p>Събранието е свикано с покана, поставена на ${koga(x.postavena)}. Започна ${KVORUM[x.kvorum].toLowerCase()}. Председател: ${x.predsedatel}. Протоколчик: ${x.protokolchik}.</p>
  <h3>Присъстващи и представлявани</h3>${upr() ? h`<table><thead><tr><th>Обект</th><th>Собственик</th><th>Чрез кого</th><th class="n">Идеални части</th><th>Подпис</th></tr></thead><tbody>${K.s.obekti.filter((o) => x.prisastvie[o.id]).map((o) => h`<tr><td>${o.ime}</td><td>${x.prisastvie[o.id].ime}</td><td>${x.prisastvie[o.id].chrez || 'Лично'}</td><td class="n">${procent(o.idealni)}</td><td></td></tr>`)}<tr class="obshto"><td colspan="3">Представени идеални части</td><td class="n">${procent(q.ima)}</td><td></td></tr></tbody></table>` : h`<p>${broy(Object.keys(x.prisastvie).length, 'обект', 'обекта')}${vsichki ? `, ${procent(q.ima)} идеални части` : ''}. Имената са в подписания протокол при управлението.</p>`}
  <h3>Дневен ред и решения</h3>${x.tochki.map((t, i) => { const r = rezultat(x, i, K.s.obekti); return h`<h3>${i + 1}. ${t.zaglavie}</h3><p>${t.reshenie}</p>${vsichki && h`<table><tbody><tr><td>За</td><td class="n">${procent(r.za)}</td></tr><tr><td>Против</td><td class="n">${procent(r.protiv)}</td></tr><tr><td>Въздържали се</td><td class="n">${procent(r.vazdarzhal)}</td></tr><tr class="obshto"><td>${r.prieto ? 'Решението е прието' : 'Решението не е прието'}</td><td class="n">${nuzhno(t.vid)}</td></tr></tbody></table>`}${x.neprisastveno?.includes(i) && h`<p class="s">По точката има неприсъствено гласуване до ${den(nk)} (чл. 17а). Подадени декларации: ${x.deklaratsii.filter((d) => d.glasove[i]).length}.</p>`}`; })}
  ${x.belezhki && h`<h3>Изказвания и предложения</h3><p>${x.belezhki}</p>`}<div class="podpisi"><span>Председател на събранието</span><span>Протоколчик</span></div>`, 'Протокол от общо събрание');
}
const palnomoshtno = (x) => list('Пълномощно', 'За участие в общо събрание по чл. 14 ЗУЕС', h`<p>Долуподписаният(ата) ........................................................................................, собственик на ........................ в ${K.s.es.adres}, упълномощавам ........................................................................................ да ме представлява на общото събрание на ${denIme(x.data)}, от ${x.chas} ч., и ако то се проведе по-късно по чл. 15 ЗУЕС, като гласува по точките:</p><table><thead><tr><th>Точка</th><th>За</th><th>Против</th><th>По преценка</th></tr></thead><tbody>${x.tochki.map((t, i) => h`<tr class="prazen"><td>${i + 1}. ${t.zaglavie}</td><td></td><td></td><td></td></tr>`)}</tbody></table><p class="s">Без нотариус се упълномощава друг собственик или пълнолетен член на домакинството, вписан в книгата. За друг човек подписът се заверява от нотариус, а за адвокат стига писмено пълномощно (чл. 14, ал. 1 и 3).</p><div class="podpisi"><span>Дата</span><span>Упълномощител</span></div>`, 'Пълномощно');

export const deystviya = {
  sbDobavi: () => { K.v.sabranie = chetiSabranie($('[data-f=sabranie]')); K.v.sabranie.tochki.push({ vid: 'obiknoveno', zaglavie: '', reshenie: '' }); K.risuvay(); $(`[name=t${K.v.sabranie.tochki.length - 1}-zaglavie]`).focus(); },
  sbMahni: (i) => { K.v.sabranie = chetiSabranie($('[data-f=sabranie]')); K.v.sabranie.tochki.splice(Number(i), 1); K.risuvay(); $('[data-a=sbDobavi]').focus(); },
  sbPokana: (id) => pokazhi(pokana(nameri(id)), `pokana-${nameri(id).data}`),
  sbProtokol: (id) => pokazhi(protokol(nameri(id)), `protokol-${nameri(id).protokol}`),
  sbPalnomoshtno: (id) => pokazhi(palnomoshtno(nameri(id)), 'palnomoshtno'),
  sbIcs: (id) => { const x = nameri(id); return zapaziFayl('sabranie.ics', ics([{ data: x.data, ot: x.chas, do: '', grupa: 'sabranie', tekst: 'Общо събрание' }], x.myasto), 'text/calendar'); },
  sbPostavena: (id) => K.pitay('Кога е поставена поканата', h`<div class="poleta">${pole('data', 'Дата', { tip: 'date', st: dnes(), attr: `max="${dnes()}"` })}${pole('chas', 'Час', { tip: 'time', st: segaTochno().slice(11) })}</div>${pole('svidetel', 'Кой присъства при поставянето', { pod: 'Собственик, ползвател или обитател. Подписва протокола за поставяне.' })}<p class="s">Поканата получава изходящ номер, а всички с достъп получават писмо. След това датата и дневният ред не се променят.</p>`, 'Запишете и известете', async (f) => { await zapishiM('sabranie_pokana', { id: Number(id), ...f }); return 'Поканата е записана и писмата тръгват.'; }),
  sbOtmeni: (id) => K.pitay('Отменете събранието', pole('prichina', 'Причина', { tip: 'dalag', pod: 'Ще я видят всички собственици.' }), 'Отменете събранието', async (f) => { await zapishiM('sabranie_otmeni', { id: Number(id), prichina: f.prichina }); return 'Събранието е отменено.'; }),
  sbSaobshtenie: (id) => K.pitay('Съобщение за изготвения протокол', h`<p>На входа се поставя съобщение, че протоколът е готов. От него тече срокът за оспорване.</p><div class="poleta">${pole('data', 'Поставено на', { tip: 'date', st: dnes(), attr: `max="${dnes()}"` })}${pole('chas', 'Час', { tip: 'time', st: segaTochno().slice(11) })}</div>${pole('svidetel', 'Кой присъства при поставянето')}`, 'Запишете', async (f) => { await zapishiM('sabranie_saobshtenie', { id: Number(id), ...f }); return 'Съобщението е записано.'; }),
  sbNeprisastveno: (id) => {
    const x = nameri(id), ostavat = K.s.obekti.filter((o) => !x.prisastvie[o.id] && !x.deklaratsii.some((d) => d.obekt === o.id));
    if (!ostavat.length) return K.kazhi('Всички, които не бяха на събранието, вече са гласували.');
    return K.pitay('Неприсъствен глас', h`<div class="poleta">${izbor('obekt', 'Обект', ostavat.map((o) => [o.id, o.ime]))}${pole('ime', 'Три имена от декларацията')}${pole('poluchena', 'Получена на', { tip: 'date', st: dnes(), attr: `min="${x.data}" max="${dnes()}"` })}${izbor('nachin', 'Как е подадена', [['hartiya', 'На хартия, с подпис'], ['podpis', 'Електронно, с електронен подпис']])}</div>${x.neprisastveno.map((n) => izbor(`g${n}`, `${n + 1}. ${x.tochki[n].zaglavie}`, Object.entries(GLASOVE), '', { prazno: 'Не е отбелязано' }))}`, 'Запишете гласа', async (f) => { await zapishiM('sabranie_neprisastveno', { id: x.id, obekt: f.obekt, ime: f.ime, poluchena: f.poluchena, nachin: f.nachin, glasove: Object.fromEntries(x.neprisastveno.map((n) => [n, f[`g${n}`]])) }); return 'Гласът е записан.'; });
  },
  sbVsichkiZa: (i) => { const c = chetiZala($('[data-f=zala]')); for (const o of Object.keys(c.prisastvie)) c.glasove[i][o] ??= 'za'; zapaziPoletata(); K.risuvay(); vurniPoletata(); },
  sbZapazi: async (id) => { const c = chetiZala($('[data-f=zala]')); zapaziPoletata(); await zapishiM('sabranie_hod', { id: Number(id), prisastvie: c.prisastvie, glasove: c.glasove, kvorum: c.kvorum }); K.risuvay(); vurniPoletata(); K.kazhi('Присъствието и гласовете са записани.'); },
};
// Бележките за протокола не са част от хода и се пренасят при прерисуване.
const POLETA = ['predsedatel', 'protokolchik', 'belezhki'];
let vremenni = {};
const zapaziPoletata = () => { const e = $('[data-f=zala]')?.elements; if (e) vremenni = Object.fromEntries([...e].filter((x) => POLETA.includes(x.name) || /^n-\d+$/.test(x.name)).map((x) => [x.name, x.type === 'checkbox' ? x.checked : x.value])); };
const vurniPoletata = () => { const e = $('[data-f=zala]')?.elements; if (e) for (const [k, x] of Object.entries(vremenni)) if (typeof x === 'boolean') e[k].checked = x; else e[k].value = x; };

export const formi = {
  sabranie: async (f, el) => {
    const id = el.dataset.id, d = chetiSabranie(el), predi = K.m.sabraniya.length;
    K.v.sabranie = d;
    await zapishiM(id ? 'sabranie_promeni' : 'sabranie_novo', id ? { id: Number(id), ...d } : d);
    K.v.sabranie = null;
    location.hash = `sabraniya/${id || (K.m.sabraniya.at(-1)?.id ?? predi + 1)}`;
    return 'Събранието е запазено. Поставете поканата и го отбележете тук.';
  },
  zala: async (f, el) => {
    const id = Number(el.dataset.id), c = chetiZala(el);
    await zapishiM('sabranie_protokol', { id, prisastvie: c.prisastvie, glasove: c.glasove, kvorum: c.kvorum, predsedatel: f.predsedatel, protokolchik: f.protokolchik, belezhki: f.belezhki, neprisastveno: Object.keys(f).filter((k) => /^n-\d+$/.test(k)).map((k) => Number(k.slice(2))) });
    K.v.hod = null; vremenni = {};
    location.hash = `sabraniya/${id}`;
    return 'Протоколът е съставен и има номер. Свалете го за подпис.';
  },
};
/** Промяна в поле, от която зависи останалото: формата се чете и се рисува наново. */
export const pri = {
  sabranie: (el) => { K.v.sabranie = chetiSabranie(el.form); K.risuvay(); },
  zala: (el) => { chetiZala(el.form); zapaziPoletata(); K.risuvay(); vurniPoletata(); },
};
