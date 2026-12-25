// Анкети: нова анкета, гласуване и резултат.
import { K, h, $, dnes, den, koga, kogaMs, pole, greshka, zapishiM, obektIme, broy, segaTochno, denIme } from './k.js';
import { zn, dva, ko, otmetka, plochki } from '../../obshto/relsa.js';
import { PRAVO, VIZHDA } from '../src/moduli/ankety.js';
import { plyusDni } from '../src/srokove.js';

const nameri = (id) => K.m.ankety.find((x) => x.id === Number(id));
const nova = () => ({ vapros: '', podrobno: '', otgovori: ['', ''], pravo: 'obekt', tayna: false, data: plyusDni(dnes(), 10), chas: '20:00', vizhda: 'kray', otkrivane: true, den: true, kray: true });

export function ankety() {
  const [a] = K.put;
  if (a === 'nova' && K.m.mozhe.upravlyava) return forma();
  const x = a && nameri(a);
  if (x) return edna(x);
  const otvoreni = K.m.ankety.filter((y) => !y.kray), minali = K.m.ankety.filter((y) => y.kray).reverse(), chakat = otvoreni.filter((y) => y.za.length);
  return h`<h1>${chakat.length ? `${broy(chakat.length, 'анкета чака', 'анкети чакат')} Вашия глас` : otvoreni.length ? `${broy(otvoreni.length, 'отворена анкета', 'отворени анкети')}` : 'Няма отворени анкети'}</h1>${K.m.mozhe.upravlyava && h`<div class="butoni lb"><a class="kopche" href="#ankety/nova">Нова анкета</a></div>`}
  ${otvoreni.length > 0 && h`<div class="kol">${otvoreni.map((y) => karta(y))}</div>`}
  ${minali.length > 0 && h`<section class="karta" style="margin-top:20px"><h2>Приключили</h2><ul class="spisak">${minali.map((y) => { const n = Math.max(...y.broy), p = y.otgovori.filter((_, i) => y.broy[i] === n); return h`<li>${ko('vote', 'm')}<span class="g">${dva(y.vapros, n && p.length === 1 ? `Най-много гласове: ${p[0]}, ${n} от ${y.glasuvali}` : n ? 'Равен брой гласове' : 'Никой не е гласувал')}</span><a href="#ankety/${y.id}">Резултат</a></li>`; })}</ul></section>`}
  ${!K.m.ankety.length && h`<section class="karta"><p>${K.m.mozhe.upravlyava ? 'С анкета питате какво искат хората, преди да свикате събрание. Гласува се от телефона, а Вие виждате кой обект е гласувал.' : 'Когато домоуправителят попита нещо, ще получите писмо и ще гласувате оттук.'}</p></section>`}`;
}
const karta = (y) => h`<section class="karta ${y.za.length ? 'nebe' : ''} fo"><div class="ime-red">${ko('vote', y.za.length ? 'n' : '')}<h2 style="margin:0">${y.vapros}</h2></div><p>${broy(y.glasuvali, 'глас', 'гласа')} от ${y.mozhe}. Затваря на ${koga(y.do)}</p><div><a class="kopche ${y.za.length ? '' : 'vtori'}" href="#ankety/${y.id}">${y.za.length ? 'Гласувайте' : 'Отворете'}</a></div></section>`;

function edna(x) {
  const max = Math.max(1, ...(x.broy ?? [1])), vsichko = (x.broy ?? []).reduce((a, b) => a + b, 0);
  return h`<p class="nad"><a href="#ankety">Анкети</a></p><h1>${x.vapros}</h1><p class="s">${x.kray ? `Приключи на ${koga(x.zatvorena ?? x.do)}` : `Гласува се до ${koga(x.do)}`} ${PRAVO[x.pravo]}${x.tayna ? ', тайно' : ''}.</p>
  <div class="kol shir"><div class="kup">
    ${x.za.length > 0 && !x.kray && h`<section class="karta"><h2>Вашият глас</h2>${x.podrobno && h`<p class="tekst">${x.podrobno}</p>`}<form data-f="glas" data-id="${x.id}">${x.za.length > 1 ? h`<label>За кой обект<select name="za">${x.za.map((o) => h`<option value="${o}">${obektIme(o)}</option>`)}</select><small>За другите си обекти гласувате след това.</small></label>` : h`<input type="hidden" name="za" value="${x.za[0]}">${x.pravo === 'obekt' && h`<p class="s">Гласувате за ${obektIme(x.za[0])}.</p>`}`}
      <fieldset class="izbor-dalag"><legend class="skrito">Отговор</legend>${x.otgovori.map((o, i) => h`<label class="otgovor"><span>${o}</span><input type="radio" name="otgovor" value="${i}" required></label>`)}</fieldset>${greshka}<div class="butoni"><button>Гласувайте</button></div><p class="s">Гласът не се променя след изпращане.${x.tayna ? ' Записва се, че сте гласували, но не и какво.' : ''}</p></form></section>`}
    ${x.moi.length > 0 && h`<section class="karta">${x.moi.map((g) => h`<p>${zn('ok', `${x.pravo === 'obekt' ? obektIme(g.za) : 'Вие'}: гласувано на ${den(g.den)}`)}${g.otgovor !== undefined && ` ${x.otgovori[g.otgovor]}`}</p>`)}</section>`}
    <section class="karta"><h2>${x.kray ? 'Резултат' : 'Досега'}</h2>${x.broy ? h`<dl class="lenti rezultat">${x.otgovori.map((o, i) => h`<div><dt>${o}</dt><dd><i style="width:${x.broy[i] / max * 100}%"></i></dd><dd class="n">${x.broy[i]}${vsichko > 0 && h` <span class="s">${Math.round(x.broy[i] / vsichko * 100)}%</span>`}</dd></div>`)}</dl>` : h`<p>Гласували са ${x.glasuvali} от ${x.mozhe}. Резултатът се вижда ${x.vizhda === 'glas' ? 'след като гласувате' : 'след края'}.</p>`}</section></div>
  <div class="kup"><section class="karta fo"><h2>Участие</h2><p class="goliyamo">${x.glasuvali} от ${x.mozhe}</p><div class="lenta-dyal"><i style="flex:${x.glasuvali}"></i><span style="flex:${Math.max(0, x.mozhe - x.glasuvali)}"></span></div>${!x.kray && K.m.mozhe.upravlyava && h`<div><button type="button" class="vtori" data-a="anZatvori" data-id="${x.id}">Затворете сега</button></div>`}${x.kray && K.m.mozhe.upravlyava && h`<div><a class="kopche vtori" href="#sabraniya/novo">Предложете го на събранието</a></div>`}</section>
  <div class="kapaka"><p>Анкетата показва какво искат хората. Решение за разход взема общото събрание по чл. 17 ЗУЕС.</p></div></div></div>`;
}

export function cheti(f) {
  const d = new FormData(f), o = [];
  for (const [k, x] of d) { const m = /^o(\d+)$/.exec(k); if (m) o[m[1]] = x; }
  return { vapros: d.get('vapros'), podrobno: d.get('podrobno'), otgovori: o.filter((x) => x !== undefined), pravo: d.get('pravo'), tayna: d.has('tayna'), data: d.get('data'), chas: d.get('chas'), vizhda: d.get('vizhda'), otkrivane: d.has('otkrivane'), den: d.has('den'), kray: d.has('kray') };
}
function forma() {
  const c = K.v.anketa ??= nova();
  return h`<p class="nad"><a href="#ankety">Анкети</a></p><h1>Нова анкета</h1>
  <form data-f="anketa"><div class="kol shir"><div class="kup"><section class="karta fo"><h2>Въпрос</h2>${pole('vapros', 'Какво питате', { st: c.vapros, attr: 'maxlength="200"' })}${pole('podrobno', 'Пояснение', { st: c.podrobno, nezad: true })}
    ${c.otgovori.map((o, i) => h`<div class="red-pole"><label>Отговор ${i + 1}<input name="o${i}" value="${o}" maxlength="120" ${i < 2 ? 'required' : ''}></label>${c.otgovori.length > 2 && h`<button type="button" class="vtori" data-a="anMahni" data-id="${i}" aria-label="Махнете отговор ${i + 1}">Махнете</button>`}</div>`)}${c.otgovori.length < 10 && h`<div><button type="button" class="link" data-a="anDobavi">Добавете отговор</button></div>`}</section>
    <section class="karta fo"><h2>Право на глас</h2>${plochki('pravo', Object.entries(PRAVO), c.pravo)}<p class="s">Гласува се веднъж и гласът не се променя. Ако обектът има двама собственици, важи първият подаден глас, а другият вижда кога е гласувано.</p>${otmetka('tayna', 'Тайно: вижда се кой е гласувал, но не и какво', c.tayna)}</section></div>
  <div class="kup"><section class="karta sin fo"><h2>Отворена до</h2><div class="poleta"><label>Дата<input type="date" name="data" value="${c.data}" min="${dnes()}" required></label><label>Час<input type="time" name="chas" value="${c.chas}" required></label></div></section>
    <section class="karta fo"><h2>Писма</h2>${otmetka('otkrivane', 'При откриване, до всички', c.otkrivane)}${otmetka('den', 'Ден преди края, само до негласувалите', c.den)}${otmetka('kray', 'Резултатът след края', c.kray)}</section>
    <section class="karta fo"><h2>Кога се вижда резултатът</h2>${plochki('vizhda', Object.entries(VIZHDA), c.vizhda)}${greshka}<button>Пуснете анкетата</button></section></div></div></form>`;
}
const smeni = (pravi) => { K.v.anketa = cheti($('[data-f=anketa]')); pravi(K.v.anketa.otgovori); K.risuvay(); };
export const deystviya = {
  anDobavi: () => { smeni((o) => o.push('')); $(`[name=o${K.v.anketa.otgovori.length - 1}]`).focus(); },
  anMahni: (i) => { smeni((o) => o.splice(Number(i), 1)); $('[data-a=anDobavi]')?.focus(); },
  anZatvori: (id) => K.pitay('Затворете анкетата', h`<p>След това никой няма да може да гласува, а резултатът излиза веднага.</p>`, 'Затворете анкетата', async () => { await zapishiM('anketa_zatvori', { id: Number(id) }); return 'Анкетата е затворена.'; }),
};
export const formi = {
  anketa: async (f, el) => { K.v.anketa = cheti(el); await zapishiM('anketa_nova', K.v.anketa); K.v.anketa = null; location.hash = `ankety/${K.m.ankety.at(-1).id}`; return 'Анкетата е пусната.'; },
  glas: async (f, el) => { await zapishiM('anketa_glas', { id: Number(el.dataset.id), za: f.za, otgovor: Number(f.otgovor) }); return 'Гласът Ви е записан.'; },
};
