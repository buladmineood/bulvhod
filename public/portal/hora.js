// „Хора и достъп“: кой какъв е във входа, докъде е стигнал с профила си и какво му е позволено.
import { h, znak } from '../kasa/src/html.js';
import { dnesVSofia, sega, pokazhiData, pokazhiChas } from '../kasa/src/dati.js';
import { GRUPI, spisak, pokritie, segashni, sastoyanieNaDostapa } from './src/dostap.js';
import { ROLI, POMOSHTNIK, deystva } from './src/prava.js';

const DEN = 86_400_000;
const den = (ms) => dnesVSofia(new Date(ms));
/** „днес“, „вчера“ или датата. */
const koga = (ms) => (den(ms) === den(sega()) ? 'днес' : den(ms) === den(sega() - DEN) ? 'вчера' : pokazhiData(den(ms)));
const NACHIN = { parola: 'с парола', vrazka: 'с връзка по имейл', google: 'с Google', microsoft: 'с Microsoft' };
const SAST = {
  aktiven: () => znak('ok', 'Активен'),
  pokanen: (d) => znak('chaka', `Поканата важи до ${pokazhiChas(d.do)}`),
  iztekla: () => znak('zle', 'Поканата изтече'),
  nepokanen: () => h`<span class="s">Без достъп</span>`,
  predstoi: (d) => znak('chaka', `Достъп от ${pokazhiData(d.data)}`),
  spryan: (d) => h`<span class="s">${d.data ? `Спрян на ${pokazhiData(d.data)}` : 'Спрян'}</span>`,
  nyama: () => '',
  bezimeyl: () => h`<span class="s">Само в книгата, без имейл</span>`,
};
const b = (a, id, t, kl = 'link') => h`<button type="button" class="${kl}" data-a="${a}" data-id="${id}">${t}</button>`;
const DEYSTVIE = { pokanen: 'Нова връзка', iztekla: 'Нова връзка', nepokanen: 'Поканете' };

export function hora({ s, sastoyaniya, zayavki, dnes, filtar }) {
  const vsichki = spisak(s, sastoyaniya, dnes, sega()), p = pokritie(s, sastoyaniya, dnes);
  const broy = Object.fromEntries(Object.keys(GRUPI).map((g) => [g, vsichki.filter((x) => x.grupi.includes(g)).length])), g = broy[filtar] ? filtar : 'vsichki';
  const bez = vsichki.filter((x) => x.vrazka && ['iztekla', 'nepokanen'].includes(x.dostap.st)).length;
  return h`<h1>${sastoyaniya ? `${p.s} от ${p.ot} обекта имат достъп` : 'Хора и достъп'}</h1><div class="butoni lb"><button type="button" data-a="dostap">Добавете човек</button>${b('spisak', '', 'Добавете от списък', 'vtori')}${bez > 0 && b('pokaniVsichki', '', `Поканете всички без достъп (${bez})`, 'vtori')}</div>
  ${zayavki.length > 0 && h`<section class="karta"><h2>${zayavki.length === 1 ? '1 заявка за достъп' : `${zayavki.length} заявки за достъп`}</h2><p class="s">Сверете с документа за собственост или договора за наем. Имената и обекта ги е написал човекът.</p>
  ${zayavki.map((z) => h`<div class="chovek"><p><b>${z.ime}</b> иска достъп като ${z.rolya === 'polzvatel' ? 'ползвател' : 'собственик'} на ${z.obekt}<br><span class="s">${z.imeyl}, ${pokazhiData(z.data)}</span></p><p>${z.belezhka && h`<span class="s">${z.belezhka}</span>`}</p><div class="butoni">${b('priemi', z.id, 'Приемете', '')}${b('otkazhi', z.id, 'Откажете', 'vtori')}</div></div>`)}</section>`}
  <div class="chipove" role="group" aria-label="Кого да покаже">${Object.entries(GRUPI).filter(([k]) => k === 'vsichki' || broy[k]).map(([k, t]) => h`<button type="button" class="chip" data-a="grupa" data-id="${k}" aria-pressed="${k === g}">${t} <span>${broy[k]}</span></button>`)}</div>
  <section class="karta"><table class="karti hora"><thead><tr><th>Човек</th><th>Роли</th><th>Обекти</th><th>Достъп</th><th>Последен вход</th><th></th></tr></thead><tbody>${vsichki.filter((x) => x.grupi.includes(g)).map((x) => h`<tr><td><span><a href="#hora/${x.id}"><b>${x.ime}</b></a><br><span class="s">${x.imeyl}</span></span></td><td data-l="Роли"><span>${x.roli.map((r) => h`<span class="rolya">${r}</span>`)}</span></td><td data-l="Обекти">${x.obekti.join(', ')}</td><td data-l="Достъп">${SAST[x.dostap.st](x.dostap)}</td><td data-l="Последен вход">${x.posledno ? koga(x.posledno) : h`<span class="s">още няма</span>`}</td><td>${DEYSTVIE[x.dostap.st] ? b('pokaniChovek', x.id, DEYSTVIE[x.dostap.st]) : h`<a href="#hora/${x.id}" aria-label="Отворете ${x.ime}">Отворете</a>`}</td></tr>`)}</tbody></table></section>`;
}

export function chovek({ s, sastoyaniya, dnes, id, dom }) {
  const c = s.hora.find((x) => x.id === id);
  if (!c) return h`<p><a href="#hora">Хора и достъп</a></p><h1>Няма такъв човек</h1>`;
  const roli = segashni(s, id, dnes), prof = sastoyaniya?.[id], d = sastoyanieNaDostapa(s, id, prof, dnes, sega());
  const minali = s.vrazki.filter((x) => x.potrebitel === id && x.obekt !== null && x.do && x.do < dnes);
  const ime = (x) => (x.obekt === null ? ROLI[x.rolya] : `${ROLI[x.rolya]} на ${s.obekti.find((o) => o.id === x.obekt)?.ime}`);
  const izbran = roli.some((x) => !x.id && x.rolya !== 'pomoshtnik'), pomoshtnik = roli.find((x) => x.rolya === 'pomoshtnik');
  const mozhePomoshtnik = dom && !roli.some((x) => ['domoupravitel', 'kontrolyor'].includes(x.rolya));
  const red = (t, o, dyasno) => h`<div class="red"><p><b>${t}</b>${o && h`<br><span class="s">${o}</span>`}</p>${dyasno}</div>`;
  return h`<p class="nad"><a href="#hora">Хора и достъп</a></p><h1>${c.ime}</h1><div class="butoni lb">${roli.length > 0 && c.imeyl && b('pokaniChovek', id, prof?.profil ? 'Изпратете връзка за вход' : 'Изпратете покана', 'vtori')}${roli.some((x) => x.id && x.do == null) && b('spriVsichko', id, 'Спрете достъпа', 'vtori')}</div>
  <div class="dve"><div><section class="karta redove-v"><h2>Роли</h2>
    ${roli.map((x) => red(ime(x), `${deystva(x, dnes) ? 'от' : 'започва на'} ${pokazhiData(x.ot)}${x.do ? ` до ${pokazhiData(x.do)}` : ''}`, x.id ? (x.do == null || x.rolya === 'pomoshtnik') && (x.rolya !== 'pomoshtnik' || dom) && b('spri', x.id, 'Прекратете') : dom && h`<a href="#organi">Избор и мандат</a>`))}
    ${minali.map((x) => red(ime(x), `от ${pokazhiData(x.ot)} до ${pokazhiData(x.do)}, прекратен`))}
    ${!roli.length && !minali.length && h`<p class="s">Няма роля във входа.</p>`}
    <div style="margin-top:12px">${b('dostapNa', id, 'Добавете обект')}</div></section>
  <section class="karta"><h2>Профил</h2><dl class="danni-red"><dt>Имейл</dt><dd>${c.imeyl || 'Няма. Добавете го с „Добавете човек“ и същото име.'}</dd><dt>Достъп</dt><dd>${SAST[d.st](d)}</dd><dt>Активиран</dt><dd>${prof?.aktiviran ? pokazhiData(den(prof.aktiviran)) : 'още не е'}</dd><dt>Последен вход</dt><dd>${prof?.posledno ? `${koga(prof.posledno)}${prof.nachin ? `, ${NACHIN[prof.nachin] ?? prof.nachin}` : ''}` : 'още няма'}</dd></dl></section></div>
  <section class="karta"><h2>Права като помощник</h2>${mozhePomoshtnik ? h`<p class="s">Дава ги домоуправителят. Всяко действие се записва с името на човека.</p><form data-f="pomoshtnik" class="redove-v" data-id="${id}">
    <div>${Object.entries(POMOSHTNIK).map(([k, [t, o]]) => h`<label class="red klyuch"><span><b>${t}</b><br><span class="s">${o}</span></span><input type="checkbox" role="switch" name="${k}" ${pomoshtnik?.prava.includes(k) ? 'checked' : ''}></label>`)}
    ${red('Одобрява разходи', '', h`<span class="s">Само домоуправителят</span>`)}${red('Отбелязва платено', '', h`<span class="s">Само касиерът</span>`)}</div>
    <label for="p-do">Помага до<input id="p-do" name="do" type="date" min="${dnes}" value="${pomoshtnik?.do ?? ''}" required></label><p class="greshka" role="alert"></p><div class="butoni"><button>${pomoshtnik ? 'Запазете промените' : 'Дайте правата'}</button>${pomoshtnik && b('spri', pomoshtnik.id, 'Махнете правата', 'vtori')}</div></form>`
    : h`<p>${!dom ? 'Помощниците ги определя домоуправителят.' : roli.some((x) => x.rolya === 'kontrolyor') ? 'Контрольорът проверява управлението и не може да е помощник.' : 'Домоуправителят има всички тези права.'}</p>`}
    <p class="s" style="margin-top:14px">Домоуправител, касиер и контрольор се избират от общото събрание и се вписват в „Избор и мандат“.${izbran ? ' Ролята в управлението спира с нов избор, не оттук.' : ''}</p></section></div>`;
}
