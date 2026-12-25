// Сигнали: списък и подробности, нов сигнал и стикерите с QR код.
import { K, h, $, opts, dnes, den, kasa_, kogaMs, pole, izbor, fayl, greshka, prikacheni, faylove, zapishiM, list, pokazhi, broy, imeNa, obektIme } from './k.js';
import { zn, dva, ko, av, otmetka, plochki, chipove } from '../../obshto/relsa.js';
import { VIDOVE, ST } from '../src/moduli/signali.js';
import { qr } from '../../obshto/qr.js';

const IK = { povreda: 'wrench', oplakvane: 'bell', predlozhenie: 'lightbulb', vapros: 'message-circle' };
const nameri = (id) => K.m.signali.find((x) => x.id === Number(id));
const vodi = () => K.m.mozhe.vodi;
const mesto = (x) => x.kade || 'Без място';
export const otvoreni = () => K.m.signali.filter((x) => x.st !== 'reshen');

export function signali() {
  const [a] = K.put;
  if (a === 'nov') return nov();
  if (a === 'mesta' && vodi()) return mesta();
  const f = K.v.fSignali ?? 'otvoreni', vsichki = [...K.m.signali].reverse(), otv = vsichki.filter((x) => x.st !== 'reshen'), r = f === 'otvoreni' ? otv : f === 'resheni' ? vsichki.filter((x) => x.st === 'reshen') : vsichki;
  const izb = nameri(a) ?? (vodi() ? r[0] : null), chakat = otv.filter((x) => x.st === 'nov').length;
  const zagl = vodi() ? (chakat ? `${broy(chakat, 'нов сигнал чака', 'нови сигнала чакат')} действие` : otv.length ? `${broy(otv.length, 'сигнал е', 'сигнала са')} в работа` : 'Няма отворени сигнали') : 'Сигнали';
  return h`<h1>${zagl}</h1><div class="butoni lb"><a class="kopche" href="#signali/nov">${vodi() ? 'Запишете сигнал' : 'Подайте сигнал'}</a>${vodi() && h`<a class="kopche vtori" href="#signali/mesta">QR стикери</a>`}</div>
  ${chipove('sgFiltar', [['otvoreni', 'Отворени', otv.length], ['resheni', 'Решени', vsichki.length - otv.length], ['vsichki', 'Всички', vsichki.length]], f)}
  <div class="kol tes"><div class="kup" style="gap:12px">${r.map((x) => h`<a class="karta plochka-red ${x === izb ? 'izbrana' : ''}" href="#signali/${x.id}" ${x === izb ? h`aria-current="true"` : ''}>${ko(IK[x.vid])}<span><b>${x.zaglavie}</b><br><span class="s">${VIDOVE[x.vid]}, ${mesto(x)}, ${kasa_(x.den)}</span><br>${zn(...ST[x.st])}</span></a>`)}${!r.length && h`<section class="karta"><p>${f === 'otvoreni' ? 'Нищо не чака.' : 'Няма сигнали тук.'}</p></section>`}</div>
  ${izb ? podrobno(izb) : h`<section class="karta nebe"><h2>Как работи</h2><p>Опишете проблема и добавете снимка. Домоуправителят го поема или го възлага на фирма, а Вие получавате писмо при всяка стъпка.</p><p>Оплакване от съсед виждат само Вие и управлението.</p></section>`}</div>`;
}
function podrobno(x) {
  const zatvoren = x.st === 'reshen', moy = x.moy, kon = K.m.kontragenti.filter((k) => !k.spryan), koy = x.gost ? `${x.gost.ime}, гост, тел. ${x.gost.telefon}` : x.podalIme;
  const dog = vodi() && x.kontragent && K.m.dogovori.find((d) => d.kontragent === x.kontragent && !d.prekraten && (!d.do || d.do >= dnes()));
  return h`<section class="karta fo"><div class="gl" style="margin:0"><div><p class="s" style="margin:0">Сигнал № ${x.id}${x.dok && `, ${x.dok}`}</p><h2 style="margin:0">${x.zaglavie}</h2></div>${zn(...ST[x.st])}</div>
    <p class="tekst">${x.opisanie}</p>${faylove(x.faylove)}${koy && h`<div class="ime-red">${av(koy)}<span class="s">${koy}, ${kogaMs(x.koga)}<br>${mesto(x)}</span></div>`}
    ${x.iAz > 0 && h`<p>${zn('chaka', `${broy(x.iAz, 'съсед има', 'съседи имат')} същия проблем`)}</p>`}
    ${x.izpalnitel && h`<p>Поема го ${x.izpalnitel}${x.srok ? `, до ${den(x.srok)}` : ''}</p>`}
    ${vodi() && !zatvoren && h`<form data-f="sgVazlozhi" data-id="${x.id}" class="razdel"><div class="poleta">${izbor('kontragent', 'Кой поема', kon.map((k) => [String(k.id), k.ime]), String(x.kontragent ?? ''), { prazno: 'Домоуправителят' })}${pole('srok', 'Срок', { tip: 'date', st: x.srok ?? '', nezad: true })}</div>${dog && h`<div class="kapaka"><b>Има договор${dog.do ? ` до ${den(dog.do)}` : ', безсрочен'}</b><p>${dog.predmet}</p></div>`}${kon.length > 0 && otmetka('pismo', 'Писмо до фирмата с описанието, без името на подателя', true)}${greshka}<div class="butoni"><button>${x.st === 'nov' ? 'Възложете' : 'Променете'}</button><button type="button" class="vtori" data-a="sgReshen" data-id="${x.id}">Решен е</button></div></form>`}
    <div><h3 style="margin-top:0">Ход</h3><ul class="hod"><li>${kogaMs(x.koga)} Подаден${x.dok && ` и заведен като ${x.dok}`}</li>${x.hod.map((y) => h`<li><span class="s">${kogaMs(y.koga)}, ${y.ime}</span><br>${y.tekst}</li>`)}</ul></div>
    ${(vodi() || moy) && h`<div class="butoni"><button type="button" class="vtori" data-a="sgOtgovor" data-id="${x.id}">Напишете отговор</button>${zatvoren && h`<button type="button" class="vtori" data-a="sgOtvori" data-id="${x.id}">Проблемът се върна</button>`}</div>`}
    ${!moy && !x.azSashto && !zatvoren && !vodi() && h`<div><button type="button" data-a="sgIAz" data-id="${x.id}">И при мен</button></div>`}${x.azSashto && h`<p>${zn('ok', 'Отбелязали сте, че е и при Вас')}</p>`}
    ${vodi() && x.vid === 'oplakvane' && h`<p class="s">Оплакването виждат само подателят и управлението. При нарушение управителният съвет може да състави протокол за общината (чл. 57 ЗУЕС).</p>`}</section>`;
}
function nov() {
  const c = K.v.signal ?? {}, m = K.m.mesta.filter((x) => !x.mahnato);
  return h`<p class="nad"><a href="#signali">Сигнали</a></p><h1>Нов сигнал</h1><form data-f="sgNov" class="dalga"><section class="karta fo"><h2>Какъв е</h2>${plochki('vid', Object.entries(VIDOVE), c.vid ?? 'povreda', IK)}</section>
  <section class="karta fo"><h2>Какво става</h2><div class="poleta">${m.length > 0 && izbor('myasto', 'Къде', m.map((x) => [String(x.id), x.ime]), '', { prazno: 'Другаде' })}${pole('kade', m.length ? 'Ако е другаде, напишете къде' : 'Къде', { nezad: true, attr: 'maxlength="80" placeholder="Етаж 2"' })}</div>${pole('zaglavie', 'Накратко', { attr: 'maxlength="100" placeholder="Не свети лампата на етаж 2"' })}${pole('opisanie', 'Подробности', { tip: 'dalag', attr: 'maxlength="3000"' })}${fayl('Снимки')}
  ${otmetka('vidim', 'Съседите да виждат проблема, без името и снимките Ви', true)}<p class="s">Оплакване не се показва на съседите, дори да е отбелязано.</p>${greshka}<div class="butoni"><button>Изпратете</button><a class="kopche vtori" href="#signali">Откажете се</a></div></section></form>`;
}

// ---- места със стикер
const adres = (x) => `https://www.bulvhod.eu/signal/?s=${K.id}.${x.kod}`;
function mesta() {
  const r = K.m.mesta.filter((x) => !x.mahnato), broyZa = (id) => K.m.signali.filter((x) => x.myasto === id).length;
  return h`<p class="nad"><a href="#signali">Сигнали</a></p><h1>Сканирате и сигналът тръгва</h1><div class="butoni lb">${r.length > 0 && h`<button type="button" data-a="sgStikeri">Стикери за печат</button>`}<button type="button" class="${r.length ? 'vtori' : ''}" data-a="sgMyasto">Добавете място</button></div>
  <div class="kol shir"><section class="karta"><h2>Места във входа</h2>${r.length ? h`<ul class="spisak">${r.map((x) => h`<li>${ko('qr-code')}<span class="g">${dva(x.ime, `При сигнал: ${K.m.kontragenti.find((k) => k.id === x.kontragent)?.ime ?? 'домоуправителят'}`)}</span><span class="s">${broyZa(x.id) ? broy(broyZa(x.id), 'сигнал', 'сигнала') : 'Няма сигнали'}</span><button type="button" class="link" data-a="sgMahni" data-id="${x.id}">Махнете</button></li>`)}</ul>` : h`<p>Добавете асансьора, мазето или входната врата. За всяко място излиза стикер с QR код.</p>`}</section>
  ${r.length > 0 && h`<section class="stiker"><img src="/brand/logos/bulvhod-logo-on-dark.svg" alt="" width="130"><h2>${r[0].ime}: има проблем?</h2><div class="qr-pole">${qr(adres(r[0]), `Стикер за ${r[0].ime}`)}</div><p>Сканирайте с камерата на телефона и опишете какво става.</p></section>`}</div>
  <p class="s" style="margin-top:20px">Стикерът не отваря данни за входа. Който има профил, подава от свое име, а гост оставя име и телефон.</p>`;
}
const stikeri = () => list('Стикери за сигнали', 'Изрежете и залепете на мястото. Кодът важи, докато мястото е в списъка.', K.m.mesta.filter((x) => !x.mahnato).map((x) => h`<div class="kutiya"><div><p><b>${x.ime}: има проблем?</b></p><p>Сканирайте с камерата на телефона и опишете какво става.</p>${/асансьор/i.test(x.ime) && h`<p><b>Ако в кабината има човек, звънете на аварийния телефон на асансьора.</b></p>`}<p class="s">${K.s.es.ime}</p></div>${qr(adres(x), `Стикер за ${x.ime}`)}</div>`), 'QR стикери за сигнали');

const N = (id) => Number(id);
export const deystviya = {
  sgFiltar: (f) => { K.v.fSignali = f; if (K.put.length) location.hash = 'signali'; else K.risuvay(); },
  sgIAz: async (id) => { await zapishiM('signal_iaz', { id: N(id) }); K.risuvay(); K.kazhi('Отбелязано. Ще получите писмо, когато проблемът е решен.'); },
  sgOtgovor: (id) => K.pitay('Отговор по сигнала', h`${pole('tekst', 'Текст', { tip: 'dalag' })}${fayl()}`, 'Изпратете', async (f, el) => { await zapishiM('signal_otgovor', { id: N(id), tekst: f.tekst, faylove: await prikacheni(el) }); return 'Отговорът е изпратен.'; }),
  sgReshen: (id) => K.pitay('Какво е направено', pole('tekst', 'За подателя и съседите, които имат същия проблем', { tip: 'dalag' }), 'Приключете сигнала', async (f) => { await zapishiM('signal_reshen', { id: N(id), tekst: f.tekst }); return 'Сигналът е решен.'; }),
  sgOtvori: (id) => K.pitay('Проблемът се върна', pole('tekst', 'Какво не е наред', { tip: 'dalag' }), 'Отворете сигнала пак', async (f) => { await zapishiM('signal_otvori', { id: N(id), tekst: f.tekst }); return 'Сигналът е отворен пак.'; }),
  sgStikeri: () => pokazhi(stikeri(), 'stikeri'),
  sgMyasto: () => K.pitay('Ново място', h`${pole('ime', 'Име', { attr: 'maxlength="60" placeholder="Асансьор"' })}${K.m.kontragenti.length > 0 && izbor('kontragent', 'Кой го поддържа', K.m.kontragenti.filter((k) => !k.spryan).map((k) => [String(k.id), k.ime]), '', { prazno: 'Домоуправителят' })}${pole('chesti', 'Чести проблеми, по един на ред', { tip: 'dalag', nezad: true, pod: 'Излизат като готов избор след сканиране, най-много 6.' })}`, 'Добавете мястото', async (f) => { await zapishiM('myasto_novo', { ime: f.ime, kontragent: f.kontragent || null, chesti: f.chesti.split('\n') }); return 'Мястото е добавено. Отпечатайте стикера.'; }),
  sgMahni: (id) => K.pitay('Махнете мястото', h`<p>Залепеният стикер спира да работи. Сигналите оттам остават.</p>`, 'Махнете мястото', async () => { await zapishiM('myasto_mahni', { id: N(id) }); return 'Мястото е махнато.'; }),
};
export const formi = {
  sgNov: async (f, el) => { await zapishiM('signal_nov', { vid: f.vid, myasto: f.myasto || null, kade: f.kade, zaglavie: f.zaglavie, opisanie: f.opisanie, vidim: f.vidim === 'on', faylove: await prikacheni(el) }); location.hash = `signali/${K.m.signali.at(-1).id}`; return 'Сигналът е подаден.'; },
  sgVazlozhi: async (f, el) => { await zapishiM('signal_vazlozhi', { id: N(el.dataset.id), kontragent: f.kontragent || null, srok: f.srok || null, pismo: f.pismo === 'on' && Boolean(f.kontragent) }); return 'Сигналът е възложен. Подателят получава писмо.'; },
};
