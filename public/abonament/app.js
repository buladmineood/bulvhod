import { h, parche, $, znak } from '../kasa/src/html.js';
import { format } from '../kasa/src/pari.js';
import { dnesVSofia, pokazhiData as data } from '../kasa/src/dati.js';
import { cheti, prati, zapishi, lenta, neTragna } from '../obshto/api.js';
import { kazhi, pitay, svarzhi } from '../obshto/ekran.js';
import { zapaziFayl } from '../kasa/src/svali.js';
import { listFaktura, pdfNaFaktura } from '../obshto/faktura.js';
import { pokazhiIban, lipsvaZaFaktura } from './src/firma.js';
import { PLANOVE, sastoyanie, sastoyanieNa, nivoNa, planNa, smetka, otvoreno, razhodZaKasata } from './src/abonament.js';
import { NIVA } from './src/niva.js';
import { stIskane, kakESmetnato, tablitsaFunktsii } from './izgled.js';

let s, pat, id, plashtane = null;
const priemi = (dnevnik) => { s = sastoyanie(dnevnik); };
const promeni = async (komanda) => priemi((await prati(`${pat}/abonament`, { komanda })).dnevnik);

function risuvay() {
  const x = s.vhodove.get(id), dnes = dnesVSofia();
  if (!x) { $('#main').innerHTML = parche(h`<h1>Този вход е без абонамент</h1><p>Примерният вход не се таксува.</p>`); return; }
  $('#vhod').textContent = x.ime;
  const st = sastoyanieNa(s, id, dnes), o = otvoreno(s, id), n = s.nastroyki;
  const zaglavie = { proben: `Пробният период е до ${data(st.kray)}`, aktiven: `Абонаментът е платен до ${data(st.kray)}`, gratisen: `Платете до ${data(st.gratisDo)}, за да не спрат записите`, ogranichen: 'Входът е само за четене', prekraten: 'Абонаментът е прекратен' }[st.st];
  const usl = x.uslovie && (!x.uslovie.do || x.uslovie.do >= dnes) ? x.uslovie : null, nachin = plashtane ?? planNa(s, x), sega = nivoNa(s, id, dnes);
  const godishno = n.godishni && Object.values(n.tseni).some((c) => c.godishen !== null);
  const plan = (v) => {
    const c = smetka({ ...n, dds: n.dds ?? 0 }, v, nachin, x.obekti, usl), izb = v === x.nivo && nachin === planNa(s, x);
    return h`<div class="plan ${izb ? 'izbran' : ''}"><h2>${NIVA[v].ime}</h2><p class="s">${NIVA[v].za}</p>${c ? h`<p class="suma">${format(n.dds === null ? c.osnova : c.obshto)}</p><p>${PLANOVE[nachin].na}<br><span class="s">${n.dds === null ? kakESmetnato(c).replace(', без ДДС', '') : kakESmetnato(c)}</span></p>` : h`<p>Цената още не е обявена. Ще я видите тук преди първата фактура.</p>`}<div class="dolen">${izb ? znak('ok', st.st === 'proben' ? 'Избран за след пробния период' : 'Вашият план') : h`<button type="button" class="vtori" data-a="izberi" data-id="${v}">Изберете ${NIVA[v].ime}</button>`}</div></div>`;
  };
  const k = x.kupuvach, lipsva = lipsvaZaFaktura(k), sm = o?.faktura?.smetka;
  const istoriya = [...s.iskaniya.values()].filter((i) => i !== o).reverse();
  $('#main').innerHTML = parche(h`<h1>${zaglavie}</h1><p>${['ogranichen', 'prekraten'].includes(st.st) ? 'Справките, документите и декларациите работят. Новите такси, плащания и разходи са спрени.' : st.prekraten ? 'Няма да се подновява. До тази дата всичко работи.' : 'Абонаментът е един за целия вход. Собствениците не плащат отделно.'}</p>
  ${st.st === 'proben' ? h`<p>През пробния период са отключени всички функции. След него работят тези от избрания план.</p>` : sega !== x.nivo && h`<p>Сега работи план „${NIVA[sega].ime}“. От следващия период: „${NIVA[x.nivo].ime}“.</p>`}
  ${godishno && h`<div class="chipove" role="group" aria-label="Как се плаща">${Object.entries(PLANOVE).map(([p, y]) => h`<button type="button" class="chip" data-a="nachin" data-id="${p}" aria-pressed="${p === nachin}">${y.ime}</button>`)}</div>`}
  <div class="planove tri-plana">${Object.keys(NIVA).map(plan)}</div>
  <details class="karta"><summary>Какво влиза във всеки план</summary>${tablitsaFunktsii()}</details>
  <div class="dve"><section class="karta"><h2>${o ? `Платете ${format(o.smetka.obshto)}${o.padezh < dnes ? `, срокът беше ${data(o.padezh)}` : ` до ${data(o.padezh)}`}` : 'Няма нищо за плащане'}</h2>${o ? h`
    <dl class="danni"><div><dt>Фактура</dt><dd>${o.faktura ? `${o.faktura.nomer} от ${data(o.faktura.data)}` : `Искане ${o.nomer}`}</dd></div>${sm && h`<div><dt>Получател</dt><dd>${sm.titulyar}</dd></div><div><dt>Банка</dt><dd>${sm.banka}, ${sm.bic}</dd></div>`}<div><dt>IBAN</dt><dd>${pokazhiIban(sm?.iban ?? n.iban)}</dd></div><div><dt>Основание</dt><dd>${o.faktura ? `Фактура ${o.faktura.nomer}` : `БулВход, искане ${o.nomer}`}</dd></div><div><dt>Период</dt><dd>${data(o.ot)} до ${data(o.do)}</dd></div><div><dt>Как е сметнато</dt><dd>${kakESmetnato(o.smetka)}</dd></div></dl>
    ${o.faktura && h`<p class="s">Добавете я като разход на входа. Одобрявате я в касата, а касиерът плаща.</p>`}<div class="butoni">${o.faktura?.prodavach && h`<button type="button" data-a="faktura" data-id="${o.faktura.nomer}">Вижте фактурата</button>`}${o.faktura && h`<button type="button" class="vtori" data-a="vKasata" data-id="${o.nomer}">Добавете в касата</button>`}</div>` : h`<p>${st.prekraten ? 'Подновете абонамента, за да получите фактура.' : `Следващата фактура идва по имейл ${n.dniPredi} дни преди ${data(st.kray)}`}</p>`}
  <h3>Данни за фактурата</h3><p><b>${k.ime}</b>${(k.eik || k.bezEik) && h`<br>${k.eik ? `ЕИК ${k.eik}` : 'Без ЕИК'}`}${k.adres && h`<br>${k.adres}`}${k.mol && h`<br>МОЛ ${k.mol}`}</p>${lipsva.length > 0 && h`<div class="vnimanie"><span>Липсва: ${lipsva.join(', ')}. Без това фактура не може да се издаде.</span></div>`}<button type="button" class="link" data-a="kupuvach">${lipsva.length ? 'Попълнете данните' : 'Променете данните'}</button></section>
  <section class="karta"><h2>Досегашни фактури</h2>${istoriya.length ? h`<table class="istoriya"><tbody>${istoriya.map((i) => h`<tr><td>${data(i.ot)} до ${data(i.do)}<br>${i.faktura?.prodavach ? h`<button type="button" class="link" data-a="faktura" data-id="${i.faktura.nomer}">Фактура ${i.faktura.nomer}</button>` : h`<span class="s">${i.faktura ? `Фактура ${i.faktura.nomer}` : `Искане № ${i.nomer}`}</span>`}${i.kreditno && h`<br><button type="button" class="link" data-a="faktura" data-id="${i.kreditno}">Кредитно известие ${i.kreditno}</button>`}</td><td class="n">${format(i.smetka.obshto)}<br>${stIskane(i, dnes)}</td></tr>`)}</tbody></table>` : h`<p class="s">Още няма.</p>`}
  <h3>Прекратяване</h3>${st.prekraten ? h`<p>Решението е записано на ${data(st.prekraten)}</p><button type="button" class="vtori" data-a="vazobnovi">Подновете абонамента</button>` : h`<p>Може по всяко време. Достъпът остава до края на платения период.</p><button type="button" class="link" data-a="prekrati">Прекратете абонамента</button>`}</section></div>`);
}
svarzhi({
  risuvay,
  deystviya: {
    nachin: (p) => { plashtane = p; risuvay(); },
    izberi: (v) => {
      const x = s.vhodove.get(id), nachin = plashtane ?? planNa(s, x), proben = sastoyanieNa(s, id, dnesVSofia()).st === 'proben';
      pitay(`План „${NIVA[v].ime}“, ${PLANOVE[nachin].ime.toLowerCase()}`, h`<p>Важи от следващия период${proben ? ', след края на пробния' : ''}. Ако има неплатена фактура, първо я платете. За смяна веднага пишете от „Помощ“.</p><p class="s">Ако новият план е с по-малко функции, въведеното остава и се вижда, но над границата не може да се добавя.</p>`, 'Изберете плана', async () => {
        if (v !== x.nivo) await promeni({ tip: 'nivo', nivo: v });
        if (nachin !== x.plan) await promeni({ tip: 'plan', plan: nachin });
        return 'Планът е избран.';
      });
    },
    prekrati: () => pitay('Прекратете абонамента', h`<p>Всичко работи до ${data(sastoyanieNa(s, id, dnesVSofia()).kray)} След това входът остава само за четене.</p>`, 'Прекратете', async () => { await promeni({ tip: 'prekrati' }); return 'Абонаментът няма да се подновява.'; }),
    vazobnovi: async () => { await promeni({ tip: 'vazobnovi' }); risuvay(); kazhi('Абонаментът ще се подновява.'); },
    faktura: (nomer) => {
      const kr = s.kreditni.get(nomer), i = kr?.iskane ?? [...s.iskaniya.values()].find((y) => y.faktura?.nomer === nomer);
      pitay('', listFaktura(i, kr), 'Свалете PDF', async () => { await zapaziFayl(`${kr ? 'kreditno-izvestie' : 'faktura'}-${nomer}.pdf`, await pdfNaFaktura(i, kr), 'application/pdf'); });
      const w = $('#prozorets');
      w.classList.add('shirok');
      $('h2', w).remove();
      $('.list h2', w).id = 'dz';
    },
    kupuvach: () => {
      const k = s.vhodove.get(id).kupuvach, pole = (ime, etiket, oshte = '') => h`<label for="f-${ime}">${etiket}<input id="f-${ime}" name="${ime}" value="${k[ime]}" maxlength="200" ${ime === 'eik' ? '' : 'required'}>${oshte && h`<small>${oshte}</small>`}</label>`;
      pitay('Данни за фактурата', h`${pole('ime', 'Име на етажната собственост')}${pole('eik', 'ЕИК по БУЛСТАТ', '9 или 13 цифри')}<label class="izbor"><input type="checkbox" name="bezEik" ${k.bezEik ? 'checked' : ''}>Етажната собственост няма ЕИК</label>${pole('adres', 'Адрес')}${pole('mol', 'МОЛ', 'Управителят или председателят на управителния съвет')}`, 'Запазете', async (f) => { await promeni({ tip: 'kupuvach', kupuvach: { ...f, bezEik: Boolean(f.bezEik) } }); return 'Данните са записани. Важат за следващата фактура.'; });
    },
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
