import { h, parche, $, znak } from '../kasa/src/html.js';
import { format } from '../kasa/src/pari.js';
import { dnesVSofia, pokazhiData as data } from '../kasa/src/dati.js';
import { cheti, prati, zapishi, lenta, neTragna } from '../obshto/api.js';
import { kazhi, pitay, svarzhi } from '../obshto/ekran.js';
import { DOSTAVCHIK, PLANOVE, sastoyanie, sastoyanieNa, smetka, otvoreno, razhodZaKasata } from './src/abonament.js';
import { stIskane, kakESmetnato } from './izgled.js';

let s, pat, id;
const priemi = (dnevnik) => { s = sastoyanie(dnevnik); };
const promeni = async (komanda) => priemi((await prati(`${pat}/abonament`, { komanda })).dnevnik);

function risuvay() {
  const x = s.vhodove.get(id), dnes = dnesVSofia();
  if (!x) { $('#main').innerHTML = parche(h`<h1>Този вход е без абонамент</h1><p>Примерният вход не се таксува.</p>`); return; }
  $('#vhod').textContent = x.ime;
  const st = sastoyanieNa(s, id, dnes), o = otvoreno(s, id), n = s.nastroyki;
  const zaglavie = { proben: `Пробният период е до ${data(st.kray)}`, aktiven: `Абонаментът е платен до ${data(st.kray)}`, gratisen: `Платете до ${data(st.gratisDo)}, за да не спрат записите`, ogranichen: 'Входът е само за четене', prekraten: 'Абонаментът е прекратен' }[st.st];
  const plan = (p) => { const c = smetka(n, p, x.obekti), izb = p === x.plan; return h`<div class="plan ${izb ? 'izbran' : ''}"><h2>${PLANOVE[p].ime}</h2>${c ? h`<p class="suma">${format(c.obshto)}</p><p>${PLANOVE[p].na}<br><span class="s">${kakESmetnato(c)}</span></p>` : h`<p>Цената още не е обявена. Ще я видите тук преди първото плащане.</p>`}<div class="dolen">${izb ? znak('ok', 'Вашият план') : h`<button type="button" class="vtori" data-a="plan" data-id="${p}">Изберете ${PLANOVE[p].ime.toLowerCase()}</button>`}</div></div>`; };
  const istoriya = [...s.iskaniya.values()].filter((i) => i !== o).reverse();
  $('#main').innerHTML = parche(h`<h1>${zaglavie}</h1><p>${['ogranichen', 'prekraten'].includes(st.st) ? 'Справките, документите и декларациите работят. Новите такси, плащания и разходи са спрени.' : st.prekraten ? 'Няма да се подновява. До тази дата всичко работи.' : 'Абонаментът е един за целия вход. Собствениците не плащат отделно.'}</p>
  <div class="planove">${Object.keys(PLANOVE).map(plan)}</div>
  <div class="dve"><section class="karta"><h2>${o ? `Платете ${format(o.smetka.obshto)}${o.padezh < dnes ? `, срокът беше ${data(o.padezh)}` : ` до ${data(o.padezh)}`}` : 'Няма нищо за плащане'}</h2>${o ? h`
    <dl class="danni"><div><dt>Получател</dt><dd>${DOSTAVCHIK}</dd></div><div><dt>IBAN</dt><dd>${n.iban}</dd></div><div><dt>Основание</dt><dd>БулВход, искане ${o.nomer}</dd></div><div><dt>Период</dt><dd>${data(o.ot)} до ${data(o.do)}</dd></div><div><dt>Как е сметнато</dt><dd>${kakESmetnato(o.smetka)}</dd></div><div><dt>Фактура</dt><dd>${o.faktura ? `${o.faktura.nomer} от ${data(o.faktura.data)}` : 'още не е издадена'}</dd></div></dl>
    ${o.faktura ? h`<p class="s">Запишете фактурата като разход на входа. Одобрявате я в касата, а касиерът плаща.</p><button type="button" data-a="vKasata" data-id="${o.nomer}">Добавете в касата</button>` : h`<p class="s">Щом фактурата излезе, ще можете да я добавите като разход в касата.</p>`}` : h`<p>${st.prekraten ? 'Подновете абонамента, за да получите искане за плащане.' : `Следващото искане идва ${n.dniPredi} дни преди ${data(st.kray)}`}</p>`}</section>
  <section class="karta"><h2>Досегашни плащания</h2>${istoriya.length ? h`<table class="istoriya"><tbody>${istoriya.map((i) => h`<tr><td>${data(i.ot)} до ${data(i.do)}<br><span class="s">${i.faktura ? `Фактура ${i.faktura.nomer}` : `Искане № ${i.nomer}`}</span></td><td class="n">${format(i.smetka.obshto)}<br>${stIskane(i, dnes)}</td></tr>`)}</tbody></table>` : h`<p class="s">Още няма.</p>`}
  <h3>Прекратяване</h3>${st.prekraten ? h`<p>Решението е записано на ${data(st.prekraten)}</p><button type="button" class="vtori" data-a="vazobnovi">Подновете абонамента</button>` : h`<p>Може по всяко време. Достъпът остава до края на платения период.</p><button type="button" class="link" data-a="prekrati">Прекратете абонамента</button>`}</section></div>`);
}
svarzhi({
  risuvay,
  deystviya: {
    plan: (p) => pitay(`Изберете ${PLANOVE[p].ime.toLowerCase()} план`, h`<p>Важи от следващия период. Ако има искане без фактура, БУЛАДМИН ще издаде ново по новия план.</p>`, `Изберете ${PLANOVE[p].ime.toLowerCase()}`, async () => { await promeni({ tip: 'plan', plan: p }); return 'Планът е сменен.'; }),
    prekrati: () => pitay('Прекратете абонамента', h`<p>Всичко работи до ${data(sastoyanieNa(s, id, dnesVSofia()).kray)} След това входът остава само за четене.</p>`, 'Прекратете', async () => { await promeni({ tip: 'prekrati' }); return 'Абонаментът няма да се подновява.'; }),
    vazobnovi: async () => { await promeni({ tip: 'vazobnovi' }); risuvay(); kazhi('Абонаментът ще се подновява.'); },
    vKasata: async (n) => { await zapishi(`${pat}/kasa`, razhodZaKasata(s.iskaniya.get(Number(n))), { ot: Number.MAX_SAFE_INTEGER }); kazhi('Фактурата чака одобрение в касата, екран „Разходи“.'); },
  },
});
try {
  const l = await lenta('abonament');
  pat = l.pat;
  const x = await cheti(`${pat}/abonament`);
  id = x.id;
  priemi(x.dnevnik);
  risuvay();
} catch (g) { neTragna(g); }
