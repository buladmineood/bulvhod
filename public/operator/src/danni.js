// Сметките зад операторския панел: без екран и без сървър.
import { sastoyanieNa, sledvasht, otvoreno, zaIzdavane, prechki, lipsva, planNa } from '../../abonament/src/abonament.js';
import { dobaviDni, dniMezhdu } from '../../abonament/src/srokove.js';
import { pokazhiData as data, sledvasht as sledvashtMesets } from '../../kasa/src/dati.js';
import { format, sbor } from '../../kasa/src/pari.js';

export const GRUPI = { proben: 'Пробни', aktiven: 'Платени', gratisen: 'Изтекли', ogranichen: 'Само за четене', prekraten: 'Прекратени', spryana: 'Спрени от нас' };
/** Групата, в която входът се брои. Спреният от БУЛАДМИН е отделно, каквото и да е платил. */
export const grupa = (s, e, dnes) => (e.st !== 'aktivna' ? 'spryana' : s.vhodove.has(e.id) ? sastoyanieNa(s, e.id, dnes).st : null);
export function poGrupi(s, es, dnes) {
  const b = Object.fromEntries(Object.keys(GRUPI).map((k) => [k, 0]));
  for (const e of es) { const g = grupa(s, e, dnes); if (g) b[g]++; }
  return b;
}

/** Получените преводи за последните `n` месеца, в центове. */
export function poMesetsi(s, dnes, n = 6) {
  let period = dnes.slice(0, 7);
  const [g, m] = period.split('-').map(Number), t = g * 12 + m - n;
  period = `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
  const izhod = [];
  for (let i = 0; i < n; i++, period = sledvashtMesets(period)) izhod.push({ period, a: sbor([...s.iskaniya.values()].filter((x) => x.st === 'plateno' && x.plateno.data.startsWith(period)), (x) => x.smetka.obshto) });
  return izhod;
}
/** От приключилите пробен период: колко са платили поне веднъж. */
export function prevarnati(s, es, dnes) {
  const minali = es.filter((e) => { const v = s.vhodove.get(e.id); return v && (v.probenDo < dnes || platil(s, e.id)); });
  return { ot: minali.length, platili: minali.filter((e) => platil(s, e.id)).length };
}
const platil = (s, id) => [...s.iskaniya.values()].some((i) => i.vhod === id && i.st === 'plateno');

/** Готовите за издаване: период, сметка и какво липсва. */
export const zaFakturi = (s, es, dnes) => {
  const rabotyat = new Set(es.filter((e) => e.st === 'aktivna').map((e) => e.id));
  return zaIzdavane(s, dnes).filter((id) => rabotyat.has(id)).map((id) => ({ id, ...sledvasht(s, id, dnes), lipsva: prechki(s, id) }));
};

/** Какво чака екипа, по важност: [{ znak, tekst, deystviya: [[действие, номер, надпис, право]] }]. */
export function chaka(p, s, dnes) {
  const x = [], ime = (id) => s.vhodove.get(id).ime, dobavi = (znak, tekst, ...deystviya) => x.push({ znak, tekst, deystviya });
  const plateni = p.es.map((e) => s.vhodove.get(e.id)).filter((v) => v && !v.prekraten);
  const l = [...new Set([...(s.firma ? [] : ['данните на фирмата и банковата сметка']), ...plateni.flatMap((v) => lipsva(s, v.nivo, planNa(s, v), v.uslovie))])];
  if (l.length) dobavi('zle', `Фактури не се издават, докато липсва: ${l.join(', ')}`, ...(s.firma ? [] : [['kam', 'firma', 'Въведете', 'firma']]), ...(l.some((t) => t.startsWith('цена')) ? [['kam', 'tseni', 'Цени', 'firma']] : []));
  for (const i of s.iskaniya.values()) {
    if (i.st !== 'chaka') continue;
    if (s.vhodove.get(i.vhod).prekraten) dobavi('chaka', `${ime(i.vhod)} прекрати абонамента, а фактура ${i.faktura.nomer} не е платена`, ['kreditno', i.nomer, 'Сторнирайте', 'fakturi']);
    else if (i.padezh < dnes) { const d = dniMezhdu(i.padezh, dnes); dobavi('zle', `Фактура ${i.faktura.nomer} на ${ime(i.vhod)} е просрочена с ${d === 1 ? '1 ден' : `${d} дни`}, ${format(i.smetka.obshto)}`, ['napomni', i.faktura.nomer, 'Напомнете', 'fakturi'], ['faktura', i.faktura.nomer, 'Отворете']); }
  }
  const dokumenti = [...[...s.iskaniya.values()].map((i) => i.faktura?.prodavach && i.faktura.nomer), ...s.kreditni.keys()].filter((n) => n && !p.prateni.includes(n));
  for (const n of dokumenti) dobavi('zle', `Документ ${n} е издаден, но писмото не е тръгнало`, ['prati', n, 'Изпратете', 'fakturi']);
  for (const c of p.izvanCloud ?? []) dobavi('zle', `Документ ${c.nomer} не е записан в Cloud. ${c.greshka}`, ['cloud', c.nomer, 'Опитайте пак', 'fakturi']);
  for (const e of p.es) {
    if (e.st !== 'aktivna' || !s.vhodove.has(e.id)) continue;
    const st = sastoyanieNa(s, e.id, dnes);
    if (st.st === 'proben' && st.kray <= dobaviDni(dnes, 7) && !otvoreno(s, e.id)) dobavi('chaka', `Пробният период на ${e.ime} изтича на ${data(st.kray)}`, ['udalzhi', e.id, 'Удължете', 'poddrazhka'], ['izday', e.id, 'Издайте фактура', 'fakturi']);
    const k = zaIzdavane(s, dnes).includes(e.id) ? prechki(s, e.id).filter((t) => !l.includes(t)) : [];
    if (k.length) dobavi('zle', `${e.ime}: за фактурата липсва ${k.join(', ')}`, ['kupuvach', e.id, 'Въведете', 'fakturi']);
    if (p.sastoyaniya[e.podal] && !p.sastoyaniya[e.podal].profil) dobavi('chaka', `${e.ime}: домоуправителят не е активирал профила си`, ['vrazka', e.id, 'Нова връзка', 'poddrazhka'], ['kam', `vhod/${e.id}`, 'Отворете']);
    if (!e.sayt && e.greshka) dobavi('zle', `${e.ime}: сайтът в SharePoint не се създава`, ['sayt', e.id, 'Опитайте пак', 'poddrazhka'], ['kam', `vhod/${e.id}`, 'Отворете']);
  }
  return x;
}

/** Редовете за счетоводството: всяка фактура и всяко кредитно известие, по номер. */
export function redoveZaSchetovodstvo(s, ot, do_) {
  const evro = (c) => `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, '0')}`;
  const red = (vid, nomer, den, i, z) => { const k = i.faktura.kupuvach, c = i.smetka; return [vid, nomer, data(den).replace(' г.', ''), k.ime, k.eik, k.adres, evro(z * c.osnova), `${c.stavka}`, evro(z * c.danak), evro(z * c.obshto), i.plateno && z > 0 ? data(i.plateno.data).replace(' г.', '') : '', z < 0 ? i.faktura.nomer : '']; };
  const vsichki = [...[...s.iskaniya.values()].filter((i) => i.faktura?.prodavach).map((i) => [i.faktura.data, red('Фактура', i.faktura.nomer, i.faktura.data, i, 1)]), ...[...s.kreditni.values()].map((k) => [k.data, red('Кредитно известие', k.nomer, k.data, k.iskane, -1)])];
  return [['Вид', 'Номер', 'Дата', 'Получател', 'ЕИК', 'Адрес', 'Данъчна основа', 'ДДС %', 'ДДС', 'Общо', 'Платена на', 'Към фактура'],
    ...vsichki.filter(([d]) => d >= ot && d <= do_).map(([, r]) => r).sort((a, b) => a[1].localeCompare(b[1]))];
}
/** CSV за Excel: точка и запетая, кавички и защита от формули в текста, въведен от хора. */
export const csv = (redove) => `\ufeff${redove.map((r) => r.map((x) => { const t = /^[=+\-@\t]/.test(x) && !/^-?\d+(,\d+)?$/.test(x) ? `'${x}` : x; return `"${t.replace(/"/g, '""')}"`; }).join(';')).join('\r\n')}\r\n`;
