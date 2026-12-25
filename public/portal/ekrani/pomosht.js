// Запитванията към екипа на БУЛАДМИН от страна на клиента.
import { K, h, $, dnes, den, pole, izbor, greshka, imeDen, broy } from './k.js';
import { zn, dva, ko } from '../../obshto/relsa.js';
import { cheti, prati } from '../../obshto/api.js';
import { VIDOVE, ST, nomer } from '../../obshto/zapitvaniya.js';
import { rabotim, srok } from '../../obshto/rabotno.js';
import { tochno } from '../src/moduli/obshto.js';
import { sega } from '../../kasa/src/dati.js';

let spisak = null;
export async function zarediZapitvaniya() { spisak = (await cheti('zapitvaniya')).zapitvaniya; return spisak; }
export const chakatMe = () => (spisak ?? []).filter((x) => x.st === 'chaka').length;
const kogaMs = (ms) => { const t = tochno(ms); return `${den(t.slice(0, 10))}, ${t.slice(11)} ч.`; };

export function pomosht() {
  const x = K.put[0] && spisak?.find((y) => y.n === Number(K.put[0]));
  if (x) return edno(x);
  const s = Number(sega()), t = tochno(srok(s)), otv = rabotim(s);
  return h`<h1>Пишете на екипа на БУЛАДМИН</h1><p class="s">${otv ? 'Сега сме на работа.' : 'Сега е извън работното време.'} Делнични дни от 8:00 до 18:00 ч. Отговаряме най-късно ${imeDen(t.slice(0, 10))}, ${den(t.slice(0, 10))}, до ${t.slice(11)} ч.</p>
  <div class="kol shir"><form class="karta fo" data-f="poNovo"><h2>Ново запитване</h2>${izbor('vid', 'За какво става дума', Object.entries(VIDOVE))}${pole('zaglavie', 'Накратко', { attr: 'maxlength="120"' })}${pole('tekst', 'Опишете какво се случва', { tip: 'dalag', pod: 'Без пароли, ЕГН и данни на съседи.' })}
    ${K.otKade && h`<label class="izbor"><input type="checkbox" name="kade" value="${K.otKade}" checked><span>Приложете екрана, от който идвам: ${K.otKade}</span></label>`}${K.m?.mozhe.upravlyava && h`<label class="izbor"><input type="checkbox" name="dostap"><span>Разрешавам на екипа да влезе във входа до 7 дни</span></label>`}${greshka}<div><button>Изпратете</button></div></form>
  <div class="kup"><section class="karta"><h2>Вашите запитвания</h2>${spisak === null ? h`<p>Зарежда се.</p>` : spisak.length ? h`<ul class="spisak">${spisak.map((y) => h`<li><span class="g"><a href="#pomosht/${y.n}"><b>${y.zaglavie}</b></a><br><span class="s">${nomer(y.n)}</span></span>${zn(...ST[y.st])}</li>`)}</ul>` : h`<p class="s">Още не сте писали.</p>`}</section>
    <section class="karta nebe fo"><h2>Не чакайте работното време</h2><p>При съмнение, че чужд човек е влязъл във Вашия профил, излезте от всички устройства и сменете паролата веднага.</p><p><a href="/profil/">Профил и устройства</a></p><p>За повреда или спор във входа ${K.m ? h`<a href="#signali/nov">подайте сигнал</a> до домоуправителя` : 'подайте сигнал от екрана на входа си'}. Оттук се пише само до екипа на платформата.</p></section></div></div>`;
}
function edno(x) {
  return h`<p class="nad"><a href="#pomosht">Помощ от БУЛАДМИН</a></p><h1>${x.zaglavie}</h1><p class="s">${nomer(x.n)}, ${VIDOVE[x.vid]}${x.vhod && `, ${x.vhod}`}</p>
  <div class="kol shir"><div class="kup">${x.otgovori.map((o) => h`<section class="karta ${o.ekip ? 'nebe' : ''}"><p class="s"><b>${o.koy}</b>, ${kogaMs(o.koga)}</p><p class="tekst" style="margin:0">${o.tekst}</p></section>`)}
    <form class="karta fo" data-f="poOtgovor" data-id="${x.n}">${pole('tekst', x.st === 'resheno' ? 'Не е решено? Пишете пак' : 'Вашият отговор', { tip: 'dalag' })}${greshka}<div class="butoni"><button>Изпратете</button>${x.st !== 'resheno' && h`<button type="button" class="vtori" data-a="poResheno" data-id="${x.n}">Решено е</button>`}</div></form></div>
  <section class="karta fo"><h2>Състояние</h2><p>${zn(...ST[x.st])}</p>${!x.parvi && x.st !== 'resheno' && h`<p>Ще отговорим до ${kogaMs(x.srok)}</p>`}${x.dostapDo && h`<p>Екипът може да влиза във входа до ${den(x.dostapDo)} Всяко влизане остава записано.</p>`}</section></div>`;
}
const pratiZ = async (t) => { spisak = (await prati('zapitvane', t)).zapitvaniya; };
export const deystviya = { poResheno: async (n) => { await pratiZ({ n: Number(n), tekst: '', deystvie: 'resheno' }); K.risuvay(); K.kazhi('Запитването е отбелязано като решено.'); } };
export const formi = {
  poNovo: async (f) => { await pratiZ({ vid: f.vid, zaglavie: f.zaglavie, tekst: f.tekst, kade: f.kade ?? '', vhod: K.id, dostap: f.dostap === 'on' }); location.hash = `pomosht/${spisak[0].n}`; return `Запитването е изпратено под № ${nomer(spisak[0].n)}.`; },
  poOtgovor: async (f, el) => { await pratiZ({ n: Number(el.dataset.id), tekst: f.tekst }); return 'Отговорът е изпратен.'; },
};
