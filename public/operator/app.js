import { h, parche, $, opts } from '../kasa/src/html.js';
import { zapaziFayl } from '../kasa/src/svali.js';
import { format, procheti, sbor } from '../kasa/src/pari.js';
import { dnesVSofia, pokazhiData as data } from '../kasa/src/dati.js';
import { cheti, prati, izhod, koySam, neTragna } from '../obshto/api.js';
import { kazhi, koyE, pitay, svarzhi } from '../obshto/ekran.js';
import { relsa, sLenta } from '../obshto/relsa.js';
import { listFaktura, pdfNaFaktura } from '../obshto/faktura.js';
import { PLANOVE, sastoyanie, sastoyanieNa, sledvasht, smetka, otvoreno, prechki, sledvashtNomer, nivoNa, planNa } from '../abonament/src/abonament.js';
import { NIVA } from '../abonament/src/niva.js';
import { dobaviDni, dobaviMesetsi, dniMezhdu } from '../abonament/src/srokove.js';
import { ROLI, mozhe } from './src/prava.js';
import { zaFakturi, redoveZaSchetovodstvo, csv } from './src/danni.js';
import * as E from './ekrani.js';

const EKRANI = { pregled: ['Преглед', 'layout-dashboard'], zapitvaniya: ['Запитвания', 'life-buoy'], vhodove: ['Входове', 'building'], fakturi: ['Фактури', 'receipt'], tseni: ['Цени и срокове', 'coins'], firma: ['Фирма и банка', 'landmark'], operatori: ['Оператори', 'users'], zhurnal: ['Журнал', 'history'] };
let p, s, az, z = null, ekran = 'pregled', id = null, vhodat = null, firma = null;
const filtar = { q: '', grupa: '', fakturi: '', zapitvaniya: '' }, izbrani = new Set();
const dnes = () => dnesVSofia();
const x = () => ({ p, s, z, dnes: dnes(), id, vhodat, filtar, izbrani, firma });
const ime = (v) => s.vhodove.get(v).ime;
const pari = (t) => { const c = procheti(t); if (!c) throw new Error('Въведете сума като 24,00.'); return c; };

async function zaredi() { p = await cheti('op/pregled'); s = sastoyanie(p.dnevnik); }
async function zarediVhoda() { const za = id; const r = await cheti(`op/vhod/${za}`); if (za === id) vhodat = r; }
async function zapishi(komanda, oshte) { const r = await prati('op/abonament', { komanda, ...oshte }); p.dnevnik = r.dnevnik; s = sastoyanie(r.dnevnik); return r.dnevnik.at(-1); }

// ---- документите: PDF се прави тук и отива като прикачен файл към писмото
function dokument(nomer) {
  const k = s.kreditni.get(nomer);
  return k ? { i: k.iskane, k } : { i: [...s.iskaniya.values()].find((y) => y.faktura?.nomer === nomer), k: null };
}
async function izprati(nomer) {
  const { i, k } = dokument(nomer), b = await pdfNaFaktura(i, k);
  let t = '';
  for (let n = 0; n < b.length; n += 0x8000) t += String.fromCharCode(...b.subarray(n, n + 0x8000));
  await prati('op/dokument', { nomer, pdf: btoa(t) });
  if (!p.prateni.includes(nomer)) p.prateni.push(nomer);
}
/** Издава подред. Фактура, чието писмо не тръгне, остава издадена и чака в „Преглед“. */
async function izdayVsichki(ids) {
  let izdadeni = 0;
  const bezPismo = [];
  for (const vhod of ids) {
    let z;
    try { z = await zapishi({ tip: 'iskane', vhod }); } catch (g) { throw Object.assign(new Error(`${izdadeni ? `Издадени: ${izdadeni}. ` : ''}Спря на ${ime(vhod)}: ${g.message}`), { status: g.status }); }
    izdadeni++;
    try { await izprati(z.faktura.nomer); } catch (g) { if (g.status === 401) throw g; console.error(g); bezPismo.push(z.faktura.nomer); }
  }
  if (bezPismo.length) return `Издадени: ${izdadeni}. Писмото не тръгна за ${bezPismo.join(', ')}, пратете го от „Преглед“.`;
  return izdadeni === 1 ? 'Фактурата е издадена и изпратена.' : `Издадени и изпратени са ${izdadeni} фактури.`;
}
function prozorIzdavane(ids) {
  const redove = ids.map((v) => ({ v, ...sledvasht(s, v, dnes()), lipsva: prechki(s, v), chaka: otvoreno(s, v), spryan: s.vhodove.get(v).prekraten }));
  const mozhe_ = redove.filter((r) => !r.lipsva.length && !r.chaka && !r.spryan), ne = redove.filter((r) => !mozhe_.includes(r));
  if (!mozhe_.length) throw new Error(`Не може да се издаде: ${ne.map((r) => `${ime(r.v)}, ${r.chaka ? `фактура ${r.chaka.faktura?.nomer} чака плащане` : r.spryan ? 'абонаментът е прекратен' : `липсва ${r.lipsva.join(', ')}`}`).join('; ')}`);
  pitay(mozhe_.length === 1 ? 'Издайте фактура' : `Издайте ${mozhe_.length} фактури`, h`<p>${p.cloud ? 'Номерата се взимат от общата поредица на БУЛАДМИН в Cloud.' : `Номерата започват от ${sledvashtNomer(s)}.`} Издадена фактура не се поправя, само се сторнира с кредитно известие.</p><div class="scroll"><table><tbody>${mozhe_.map((r) => h`<tr><td><b>${ime(r.v)}</b><br><span class="s">${data(r.ot)} до ${data(r.do)}, ${E.kakESmetnato(r.smetka)}</span></td><td class="n">${format(r.smetka.obshto)}</td></tr>`)}<tr><td><b>Общо</b></td><td class="n"><b>${format(sbor(mozhe_, (r) => r.smetka.obshto))}</b></td></tr></tbody></table></div>${ne.length > 0 && h`<p class="s">Без тях: ${ne.map((r) => ime(r.v)).join(', ')}.</p>`}`,
    mozhe_.length === 1 ? 'Издайте и изпратете' : 'Издайте и изпратете всички', async () => { const t = await izdayVsichki(mozhe_.map((r) => r.v)); izbrani.clear(); return t; });
}

// ---- удължаване на пробния период
const SROKOVE = { 14: '14 дни', 30: '30 дни', m3: '3 месеца', data: 'До дата' };
/** Новият край се брои от сегашния, а при изтекъл период от днес. */
function novKray(vhod, f) {
  const osnova = [s.vhodove.get(vhod).probenDo, dobaviDni(dnes(), -1)].sort().at(-1);
  return f.srok === 'data' ? f.do : f.srok === 'm3' ? dobaviMesetsi(osnova, 3) : dobaviDni(osnova, Number(f.srok));
}
function udalzhavane(ids) {
  const edin = ids.length === 1, v = s.vhodove.get(ids[0]), nay = ids.map((i) => s.vhodove.get(i).probenDo).sort().at(-1);
  pitay('Удължете пробния период', h`<p class="s">${edin ? `${v.ime}. ${v.probenDo < dnes() ? 'Изтекъл е' : 'Сега изтича'} на ${data(v.probenDo)}` : `${ids.length} входа. Всеки се удължава от своя край.`}</p>
    <div class="izbor-golyam" role="radiogroup" aria-label="С колко">${Object.entries(SROKOVE).map(([k, t]) => h`<label><input type="radio" name="srok" value="${k}" ${k === '30' ? 'checked' : ''}>${t}</label>`)}</div>
    <label for="d-do" id="d-do-red" hidden>Нов край<input id="d-do" name="do" type="date" min="${dobaviDni([nay, dnes()].sort().at(-1), 1)}" max="${dobaviDni(dnes(), 366)}"></label>
    ${edin && h`<div><div class="os-vreme" aria-hidden="true" id="d-os"></div><p class="os-tekst" id="d-kazva"></p></div>`}
    <label for="d-pr">Причина<input id="d-pr" name="prichina" required maxlength="300" placeholder="Например чакат общо събрание"></label>
    <label class="izbor"><input type="checkbox" name="pismo" checked>Пратете писмо на домоуправителя с новата дата</label><p class="s" id="d-faktura"></p>`, 'Удължете', async (f) => {
    for (const vhod of ids) await zapishi({ tip: 'proben', vhod, do: novKray(vhod, f), prichina: f.prichina }, { pismo: Boolean(f.pismo) });
    izbrani.clear();
    if (ekran === 'vhod') await zarediVhoda();
    return edin ? `Пробният период е до ${data(s.vhodove.get(ids[0]).probenDo)}` : `Удължени са ${ids.length} входа.`;
  });
  $('#prozorets').dataset.udalzhi = ids[0];
  $('#prozorets').dataset.edin = edin ? '1' : '';
  osaNaSroka();
}
function osaNaSroka() {
  const w = $('#prozorets'), form = $('form', w), vhod = w.dataset.udalzhi;
  if (!vhod || !form?.elements.srok) return;
  const f = Object.fromEntries(new FormData(form)), v = s.vhodove.get(vhod), d = dnes();
  $('#d-do-red').hidden = f.srok !== 'data';
  $('#d-do').required = f.srok === 'data';
  const kray = novKray(vhod, f), b = $('button:not([type])', form);
  if (!w.dataset.edin) return;
  b.textContent = kray ? `Удължете до ${data(kray)}` : 'Удължете';
  if (!kray) { $('#d-faktura').textContent = ''; return; }
  const minalo = Math.max(1, dniMezhdu(v.ot, [d, v.probenDo].sort()[0])), ostava = Math.max(0, dniMezhdu(d, v.probenDo)), novo = Math.max(1, dniMezhdu([d, v.probenDo].sort().at(-1), kray));
  $('#d-os').innerHTML = parche(h`<i style="flex:${minalo}"></i>${ostava > 0 && h`<i class="ostava" style="flex:${ostava}"></i>`}<i class="novo" style="flex:${novo}"></i>`);
  $('#d-kazva').innerHTML = parche(h`<span>${data(v.ot)} начало</span><span><b>днес, ${data(d)}</b></span><span>нов край ${data(kray)}</span>`);
  $('#d-faktura').textContent = `Фактурата ще се появи за издаване на ${data([dobaviDni(kray, -s.nastroyki.dniPredi), d].sort().at(-1))}, ${s.nastroyki.dniPredi} дни преди новия край.`;
}

const dataPole = (etiket) => h`<label for="d-d">${etiket}<input id="d-d" name="data" type="date" max="${dnes()}" value="${dnes()}" required></label>`;
const prichina = (etiket = 'Причина') => h`<label for="d-pr">${etiket}<input id="d-pr" name="prichina" required maxlength="300"></label>`;
const vzemi = (n) => s.iskaniya.get(Number(n));
const sled = async (t) => { if (ekran === 'vhod') await zarediVhoda(); return t; };
const mnogo = () => p.es.filter((e) => izbrani.has(e.id) && s.vhodove.has(e.id)).map((e) => e.id);

const zaZapitvane = async (n, k) => { z = await prati('op/zapitvane', { n: Number(n), ...k }); };
const DEYSTVIYA = {
  grupaZ: (k) => { filtar.zapitvaniya = k; risuvay(); },
  poemi: async (n) => { await zaZapitvane(n, { deystvie: 'poemi' }); risuvay(); kazhi('Запитването е Ваше.'); },
  resheno: async (n) => { await zaZapitvane(n, { deystvie: 'resheno', tekst: '' }); risuvay(); kazhi('Запитването е решено.'); },
  bezKod: (m) => pitay('Изключете кода от телефона', h`<p>${m} излиза от всички устройства и влиза без код, докато не го включи пак. Получава писмо за това.</p><p>Първо проверете кой пита: обадете се на номера, който е във входа, а не на този от писмото.</p>`, 'Изключете кода', async () => { await prati('op/vtorispri', { imeyl: m }); return 'Кодът е изключен.'; }),
  kam: (k) => { location.hash = k; },
  grupa: (k) => { filtar.grupa = k; risuvay(); },
  grupaF: (k) => { filtar.fakturi = k; risuvay(); },
  nishto: () => { izbrani.clear(); risuvay(); },
  udalzhi: (v) => udalzhavane([v]),
  udalzhiMnogo: () => udalzhavane(mnogo()),
  izday: (v) => prozorIzdavane([v]),
  izdayMnogo: (koi) => prozorIzdavane(koi === 'dnes' ? zaFakturi(s, p.es, dnes()).filter((f) => !f.lipsva.length).map((f) => f.id) : mnogo()),
  novaFaktura: () => {
    const v = p.es.filter((e) => e.st === 'aktivna' && s.vhodove.has(e.id) && !otvoreno(s, e.id) && !s.vhodove.get(e.id).prekraten);
    if (!v.length) throw new Error('Няма вход, на който да се издаде фактура.');
    pitay('Нова фактура', h`<p>Фактурата е за следващия период на входа, дори да е рано за нея.</p><label for="d-v">Вход<select id="d-v" name="vhod" required><option value="">Изберете</option>${opts(v.map((e) => [e.id, e.ime]))}</select></label>`, 'Напред', async (f) => { setTimeout(() => { try { prozorIzdavane([f.vhod]); } catch (g) { kazhi(g.message); } }); });
  },
  faktura: (nomer) => {
    const { i, k } = dokument(nomer);
    if (!i?.faktura?.prodavach) throw new Error('Тази фактура е издадена извън платформата.');
    const b = (d, n, t, kl = 'vtori') => h`<button type="button" class="${kl}" data-a="${d}" data-id="${n}">${t}</button>`, f = mozhe(p.rolya, 'fakturi');
    pitay('', h`${listFaktura(i, k)}`, 'Свалете PDF', async () => { await zapaziFayl(`${k ? 'kreditno-izvestie' : 'faktura'}-${nomer}.pdf`, await pdfNaFaktura(i, k), 'application/pdf'); });
    const w = $('#prozorets');
    w.classList.add('shirok');
    $('h2', w).remove();
    $('.list h2', w).id = 'dz';
    $('.butoni', w).insertAdjacentHTML('beforeend', parche(f && [b('prati', nomer, 'Изпратете по имейл'), !k && i.st === 'chaka' && b('plateno', i.nomer, 'Платена'), !k && i.st === 'plateno' && b('storno', i.nomer, 'Върнете плащането'), !k && i.st !== 'otkazano' && b('kreditno', i.nomer, 'Сторнирайте')]));
  },
  prati: async (nomer) => { await izprati(nomer); kazhi(`Документ ${nomer} е изпратен.`); risuvay(); },
  cloud: async () => { const r = await prati('op/cloud', {}); Object.assign(p, { izvanCloud: r.izvanCloud }); kazhi(r.izvanCloud.length ? `Още не са в Cloud: ${r.izvanCloud.map((c) => c.nomer).join(', ')}.` : 'Всички документи са в Cloud.'); risuvay(); },
  napomni: async (nomer) => { await prati('op/napomni', { nomer }); kazhi('Напомнянето е изпратено.'); },
  plateno: (n) => { const i = vzemi(n); pitay('Получен превод', h`<p>Фактура ${i.faktura?.nomer}, ${ime(i.vhod)}: ${format(i.smetka.obshto)}</p><div class="poleta">${E.pole('suma', 'Получена сума', '', 'inputmode="decimal" required')}${dataPole('Дата на превода')}</div>${E.pole('referentsiya', 'Номер или основание от извлечението', '', 'required')}`, 'Отбележете като платена', async (f) => { await zapishi({ tip: 'plateno', iskane: i.nomer, suma: pari(f.suma), dataPlashtane: f.data, referentsiya: f.referentsiya }); return sled(`Платено до ${data(vzemi(n).do)}`); }); },
  storno: (n) => pitay('Върнете плащането', h`<p>Фактура ${vzemi(n).faktura?.nomer} отново става неплатена. Използвайте го, ако преводът е отбелязан по грешка.</p>${prichina()}`, 'Върнете като неплатена', async (f) => { await zapishi({ tip: 'storno', iskane: Number(n), prichina: f.prichina }); return sled('Плащането е върнато.'); }),
  kreditno: (n) => { const i = vzemi(n); pitay('Сторнирайте с кредитно известие', h`<p>Фактура ${i.faktura.nomer} за ${format(i.smetka.obshto)}, ${ime(i.vhod)}. Кредитното известие получава ${p.cloud ? 'следващия номер от Cloud' : `номер ${sledvashtNomer(s)}`} и тръгва по имейл.${i.st === 'plateno' ? ' Платеният период отпада, а сумата се връща по банков път отделно.' : ''}</p>${prichina('Основание, както ще излезе на документа')}`, 'Издайте кредитно известие', async (f) => {
    const z = await zapishi({ tip: 'kreditno', iskane: i.nomer, prichina: f.prichina });
    try { await izprati(z.nomer); } catch (g) { if (g.status === 401) throw g; return sled(`Кредитно известие ${z.nomer} е издадено. Писмото не тръгна, пратете го от „Преглед“.`); }
    return sled(`Кредитно известие ${z.nomer} е издадено и изпратено.`);
  }); },
  iznos: () => pitay('Свалете за счетоводството', h`<p>Файл за Excel с всички фактури и кредитни известия за периода.</p><div class="poleta"><label for="d-ot">От<input id="d-ot" name="ot" type="date" value="${dobaviMesetsi(`${dnes().slice(0, 7)}-01`, -1)}" required></label><label for="d-do2">До<input id="d-do2" name="do" type="date" value="${dobaviDni(`${dnes().slice(0, 7)}-01`, -1)}" required></label></div>`, 'Свалете', async (f) => {
    const r = redoveZaSchetovodstvo(s, f.ot, f.do);
    if (r.length === 1) throw new Error('За този период няма документи.');
    await zapaziFayl(`fakturi-${f.ot}-${f.do}.csv`, csv(r), 'text/csv;charset=utf-8');
    return `Свалени са ${r.length - 1} документа.`;
  }),
  podari: (v) => pitay('Подарете месеци', h`<p>${ime(v)}. Започват след ${data(sastoyanieNa(s, v, dnes()).kray)}, а ако входът е само за четене, от днес.</p><label for="d-m">Месеци<select id="d-m" name="meseci">${opts(Array.from({ length: 12 }, (_, i) => [String(i + 1), String(i + 1)]), '1')}</select></label>${prichina()}`, 'Подарете', async (f) => { const z = await zapishi({ tip: 'podarak', vhod: v, meseci: Number(f.meseci), prichina: f.prichina }); return sled(`Подарени до ${data(z.do)}`); }),
  uslovie: (v) => {
    const u = s.vhodove.get(v).uslovie;
    pitay('Цена за този вход', h`<p>${ime(v)}. Важи за следващите фактури.</p><label for="d-vid">Каква е цената<select id="d-vid" name="vid" data-c="uslovie">${opts([['otstapka', 'Отстъпка от ценоразписа'], ['tsena', 'Своя цена'], ['nyama', 'По ценоразписа, без отстъпка']], u?.vid ?? 'otstapka')}</select></label>
      <div data-vid="otstapka">${E.pole('protsent', 'Отстъпка, %', u?.protsent, 'type="number" min="1" max="90"')}</div><div data-vid="tsena" class="poleta">${Object.keys(PLANOVE).map((k) => E.pole(`tsena-${k}`, `${PLANOVE[k].ime} план, без ДДС`, E.kratko(u?.tseni?.[k]), 'inputmode="decimal"'))}</div><div data-vid="srok"><label for="d-k">Важи до <small>(празно е без край)</small><input id="d-k" name="do" type="date" min="${dnes()}" value="${u?.do ?? ''}"></label></div>${prichina()}`, 'Запазете', async (f) => {
      const uslovie = f.vid === 'nyama' ? null : f.vid === 'otstapka' ? { vid: 'otstapka', protsent: Number(f.protsent), do: f.do || null } : { vid: 'tsena', tseni: Object.fromEntries(Object.keys(PLANOVE).map((k) => [k, f[`tsena-${k}`].trim() ? pari(f[`tsena-${k}`]) : null])), do: f.do || null };
      await zapishi({ tip: 'uslovie', vhod: v, uslovie, prichina: f.prichina });
      return sled('Цената е записана.');
    });
    poVid();
  },
  plan: (v) => { const drug = Object.keys(PLANOVE).find((k) => k !== s.vhodove.get(v).plan); pitay('Сменете плащането', h`<p>${ime(v)} минава на ${PLANOVE[drug].ime.toLowerCase()} плащане от следващия период.</p>`, `Сменете на ${PLANOVE[drug].ime.toLowerCase()}`, async () => { await zapishi({ tip: 'plan', vhod: v, plan: drug }); return sled('Плащането е сменено.'); }); },
  nivo: (v) => pitay('Сменете плана', h`<p>${ime(v)}. Сега работи с „${NIVA[nivoNa(s, v, dnes())].ime}“.</p><label for="d-n">План<select id="d-n" name="nivo">${opts(Object.entries(NIVA).map(([k, y]) => [k, y.ime]), s.vhodove.get(v).nivo)}</select></label><label class="izbor"><input type="checkbox" name="vednaga">Пуснете го веднага, без да чака следващия период</label><p class="s">Веднага пуснатият план не променя вече издадените фактури.</p>`, 'Сменете', async (f) => { await zapishi({ tip: 'nivo', vhod: v, nivo: f.nivo, vednaga: Boolean(f.vednaga) }); return sled('Планът е сменен.'); }),
  obekti: (v) => pitay('Брой обекти', h`<p>${ime(v)}. Промяната важи от следващата фактура.</p>${E.pole('obekti', 'Обекти', s.vhodove.get(v).obekti, 'type="number" min="1" required')}`, 'Запазете', async (f) => { await zapishi({ tip: 'obekti', vhod: v, obekti: Number(f.obekti) }); return sled('Броят е променен.'); }),
  prekrati: (v) => pitay('Прекратете подновяването', h`<p>${ime(v)} работи до ${data(sastoyanieNa(s, v, dnes()).kray)} После остава само за четене.</p>`, 'Прекратете', async () => { await zapishi({ tip: 'prekrati', vhod: v }); return sled('Абонаментът няма да се подновява.'); }),
  vazobnovi: async (v) => { await zapishi({ tip: 'vazobnovi', vhod: v }); await sled(); risuvay(); kazhi('Абонаментът ще се подновява.'); },
  kupuvach: (v) => {
    const k = s.vhodove.get(v).kupuvach, e = p.es.find((y) => y.id === v);
    pitay('Данни за фактурата', h`<p>${ime(v)}</p>${E.pole('ime', 'Име на получателя', k.ime, 'required')}${E.pole('eik', 'ЕИК по БУЛСТАТ', k.eik, 'inputmode="numeric"')}<label class="izbor"><input type="checkbox" name="bezEik" ${k.bezEik ? 'checked' : ''}>Етажната собственост няма ЕИК</label>${E.pole('adres', 'Адрес', k.adres || e?.adres, 'required')}${E.pole('mol', 'МОЛ', k.mol || e?.upravitel, 'required', 'Управителят или председателят на управителния съвет')}`, 'Запазете', async (f) => { await zapishi({ tip: 'kupuvach', vhod: v, kupuvach: { ...f, bezEik: Boolean(f.bezEik) } }); return sled('Данните са записани.'); });
  },
  vrazka: async (v) => { await prati('op/vrazka', { id: v }); kazhi('Новата връзка е изпратена на домоуправителя.'); if (ekran === 'vhod') { await zarediVhoda(); risuvay(); } },
  sayt: async (v) => { await prati('op/sayt', { id: v }); kazhi('Опитът започна. Презаредете след минута.'); },
  spri: (v) => pitay('Спрете достъпа', h`<p>Никой от ${p.es.find((e) => e.id === v).ime} няма да може да влезе, докато не го пуснете. Данните остават.</p>`, 'Спрете достъпа', async () => { await prati('op/spri', { id: v }); await zaredi(); return sled('Достъпът е спрян.'); }),
  pusni: async (v) => { await prati('op/pusni', { id: v }); await zaredi(); await sled(); risuvay(); kazhi('Достъпът е пуснат.'); },
  pishi: () => {
    const ids = mnogo();
    pitay('Изпратете съобщение', h`<p>До домоуправителя на ${ids.length === 1 ? ime(ids[0]) : `${ids.length} входа`}. Всеки го получава отделно.</p>${E.pole('zaglavie', 'Заглавие', '', 'required maxlength="120"')}<label for="d-t">Текст<textarea id="d-t" name="tekst" rows="6" required maxlength="4000"></textarea></label>`, 'Изпратете', async (f) => {
      let n = 0;
      const ne = [];
      for (const v of ids) try { await prati('op/saobshtenie', { id: v, zaglavie: f.zaglavie, tekst: f.tekst }); n++; } catch (g) { if (g.status === 401) throw g; ne.push(ime(v)); }
      if (!n) throw new Error('Нито едно писмо не тръгна. Опитайте след няколко минути.');
      izbrani.clear();
      return `Изпратени: ${n}.${ne.length ? ` Не тръгна до: ${ne.join(', ')}.` : ''}`;
    });
  },
  dobaviSmetka: () => { firma = chetiFirma($('[data-f=firma]')); firma.smetki.push({ banka: '', iban: '', bic: '', titulyar: firma.ime }); risuvay(); },
  mahniSmetka: (n) => { firma = chetiFirma($('[data-f=firma]')); firma.smetki.splice(Number(n), 1); firma.glavna = Math.min(firma.glavna, firma.smetki.length - 1); risuvay(); },
  novOperator: () => pitay('Добавете оператор', h`${E.pole('imeyl', 'Имейл', '', 'type="email" required')}<label for="d-r">Роля<select id="d-r" name="rolya">${opts(Object.entries(ROLI).reverse(), 'poddrazhka')}</select></label><p class="s">Човекът получава писмо с връзка. Какво вижда всяка роля, пише в таблицата долу.</p>`, 'Добавете', async (f) => { ({ operatori: p.operatori } = await prati('op/operator', f)); return 'Операторът е добавен, писмото е изпратено.'; }),
  vrazkaOperator: async (m) => { ({ operatori: p.operatori } = await prati('op/operator', { imeyl: m, rolya: p.operatori.find((o) => o.imeyl === m).rolya, pismo: true })); risuvay(); kazhi('Новата връзка е изпратена.'); },
  rolyaOperator: (m) => pitay('Променете ролята', h`<p>${m}</p><label for="d-r">Роля<select id="d-r" name="rolya">${opts([...Object.entries(ROLI), ['', 'Без достъп до панела']], p.operatori.find((o) => o.imeyl === m).rolya)}</select></label>`, 'Запазете', async (f) => { ({ operatori: p.operatori } = await prati('op/operator', { imeyl: m, rolya: f.rolya })); return f.rolya ? 'Ролята е сменена.' : 'Операторът няма достъп.'; }),
};

function chetiFirma(form) {
  const f = Object.fromEntries(new FormData(form)), stari = firma;
  const smetki = stari.smetki.map((_, i) => Object.fromEntries(['banka', 'iban', 'bic', 'titulyar'].map((k) => [k, (f[`${k}|${i}`] ?? '').replace(k === 'iban' ? /\s/g : /^$/, '')])));
  const poleta = Object.fromEntries(['ime', 'eik', 'mol', 'adres', 'imeyl', 'telefon', 'ddsNomer', 'osnovanie', 'parviNomer', 'sastavitel'].map((k) => [k, f[k] ?? stari[k] ?? '']));
  return { ...poleta, dds: f.dds === undefined ? null : Number(f.dds), smetki, glavna: Number(f.glavna ?? 0) };
}
function poVid() { const v = $('#d-vid')?.value; for (const el of document.querySelectorAll('#prozorets [data-vid]')) el.hidden = v === 'nyama' || (el.dataset.vid !== 'srok' && el.dataset.vid !== v); }
function sravni() {
  const el = $('[data-f=tseni]');
  if (!el) return;
  const f = chetiTseni(el, (x) => procheti(x)), dds = s.nastroyki.dds, n = { ...f, dds: dds ?? 0 };
  for (const p of el.querySelectorAll('[data-godishno]')) p.readOnly = !f.godishni;
  const redove = Object.entries(NIVA).map(([v, y]) => { const c = ['mesechen', ...(f.godishni ? ['godishen'] : [])].map((p) => [p, smetka(n, v, p, 20)]).filter(([, z]) => z); return c.length ? `„${y.ime}“ ${c.map(([p, z]) => `${format(z.obshto)} ${PLANOVE[p].na}`).join(' или ')}` : ''; }).filter(Boolean);
  const evtina = f.godishni ? Object.entries(NIVA).filter(([v]) => f.tseni[v].godishen !== null && f.tseni[v].mesechen !== null && f.tseni[v].godishen <= f.tseni[v].mesechen).map(([, y]) => `„${y.ime}“`) : [];
  $('#proverka-tseni').textContent = evtina.length ? `Проверете цената на година за ${evtina.join(', ')}: цялата година излиза колкото един месец или по-малко. Тук се пише сумата за 12 месеца.` : '';
  $('#sravnenie').textContent = redove.length ? `Вход с 20 обекта плаща: ${redove.join('; ')}.${dds === null ? ' Без ДДС. Дали се начислява, се избира във „Фирма и банка“.' : dds ? ' С ДДС.' : ' Не се начислява ДДС.'}` : 'Въведете цена, за да видите колко плаща вход с 20 обекта.';
}
const PO_PERIOD = { mesechen: 'на месец', godishen: 'на година' };
/** Цена над нула; за минимума нула значи „няма минимум“. Грешката казва кое поле е. */
function tsenaOt(t, { vid, nivo, plan }) {
  const c = procheti(t), kade = `План „${NIVA[nivo].ime}“, ${vid === 'minimum' ? 'минимум' : 'цена'} ${PO_PERIOD[plan]}`;
  if (c === null) throw new Error(`${kade}: въведете сума като 0,45.`);
  if (!c && vid === 'tseni') throw new Error(`${kade}: цената трябва да е над нула. Оставете полето празно, ако планът още не се таксува.`);
  return c;
}
/** Таблицата с цените. `chislo` превръща текста в центове или null. */
function chetiTseni(el, chislo) {
  const f = Object.fromEntries(new FormData(el)), vzemi = (vid) => Object.fromEntries(Object.keys(NIVA).map((v) => [v, Object.fromEntries(Object.keys(PLANOVE).map((p) => [p, f[`${vid}|${v}|${p}`].trim() ? chislo(f[`${vid}|${v}|${p}`], { vid, nivo: v, plan: p }) || null : null]))]));
  return { tseni: vzemi('tseni'), minimum: vzemi('minimum'), godishni: f.godishni === 'on', edinitsa: f.edinitsa, probniDni: Number(f.probniDni), dniPredi: Number(f.dniPredi), gratisniDni: Number(f.gratisniDni) };
}

function risuvay() {
  const d = x(), kade = ekran === 'vhod' ? 'vhodove' : ekran, red = (k, n = 0) => [`#${k}`, ...EKRANI[k], n];
  relsa([[null, [red('pregled'), red('zapitvaniya', E.chakatEkipa(z)), red('vhodove')]], ['Пари', [red('fakturi', E.broyFakturi(d)), red('tseni'), red('firma')]], ['Екип', [red('operatori'), red('zhurnal'), ['/profil/', 'Моят профил', 'user', 0]]]], `#${kade}`);
  document.title = `${ekran === 'vhod' ? p.es.find((e) => e.id === id)?.ime ?? 'Вход' : EKRANI[ekran][0]} | Операторски панел`;
  $('#main').innerHTML = sLenta(ekran === 'vhod' ? 'vhodove' : ekran, E[ekran](d));
  sravni();
}
svarzhi({
  risuvay, deystviya: DEYSTVIYA,
  formi: {
    otgovor: async (f, el) => { await zaZapitvane(el.dataset.id, { tekst: f.tekst, deystvie: f.resheno ? 'resheno' : '' }); return 'Отговорът е изпратен.'; },
    belezhka: async (f, el) => { const r = await prati('op/belezhka', { id: el.dataset.id, tekst: f.tekst }); if (vhodat) vhodat.belezhki = r.belezhki; return 'Бележката е записана.'; },
    firma: async (_, el) => { firma = chetiFirma(el); await zapishi({ tip: 'firma', firma }); firma = E.nachalnaFirma(s); return 'Данните важат за следващите фактури.'; },
    tseni: async (_, el) => { await zapishi({ tip: 'nastroyki', nastroyki: chetiTseni(el, tsenaOt) }); return 'Цените и сроковете са записани.'; },
  },
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'tarsi') { filtar.q = e.target.value; const m = e.target.selectionStart; risuvay(); const t = $('#tarsi'); t.focus(); t.setSelectionRange(m, m); }
  if (e.target.closest('[data-f=tseni]')) sravni();
  if (e.target.closest('#prozorets')) osaNaSroka();
});
document.addEventListener('change', (e) => {
  const { c } = e.target.dataset;
  if (c === 'uslovie') poVid();
  if (c === 'dds') { firma = chetiFirma(e.target.form); risuvay(); $(`[name=dds][value="${firma.dds}"]`).focus(); }
  if (c === 'vhod') { if (e.target.checked) izbrani.add(e.target.value); else izbrani.delete(e.target.value); risuvay(); $(`[data-c=vhod][value="${e.target.value}"]`)?.focus(); }
  if (c === 'vsichki') { for (const el of document.querySelectorAll('[data-c=vhod]')) if (e.target.checked) izbrani.add(el.value); else izbrani.delete(el.value); risuvay(); }
});
$('#prozorets').addEventListener('close', (e) => { e.target.classList.remove('shirok'); delete e.target.dataset.udalzhi; });
function smeni() {
  const [k, koy] = location.hash.slice(1).split('/');
  ekran = k === 'vhod' && koy ? 'vhod' : Object.hasOwn(EKRANI, k) ? k : 'pregled';
  id = ['vhod', 'zapitvaniya'].includes(ekran) ? koy ?? null : null;
  vhodat = null;
  firma = E.nachalnaFirma(s);
  risuvay();
  scrollTo(0, 0);
  if (ekran === 'zapitvaniya') cheti('op/zapitvaniya').then((r) => { z = r; if (ekran === 'zapitvaniya' && !$('#z-t')?.value) risuvay(); }, (g) => kazhi(g.message));
  if (ekran === 'vhod' && p.es.some((e) => e.id === id)) zarediVhoda().then(risuvay, (g) => kazhi(g.message));
}
try {
  az = await koySam();
  await zaredi();
  z = await cheti('op/zapitvaniya').catch(() => null);
  koyE(az, '', ROLI[p.rolya]);
  izhod($('#izlez'));
  addEventListener('hashchange', smeni);
  smeni();
} catch (g) { if (g.vtori) location.replace('/profil/?operator=1#kod'); else neTragna(g); }
