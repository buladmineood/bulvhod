import { razdeli, sbor, format } from './pari.js';
import { minimumRemont } from './zues.js';

export const CELI_CHASTI = 100_000; // 100% в хилядни от процента: 4,215% е 4215

export const pokazhiProcent = (hilyadni) => `${(hilyadni / 1000).toFixed(3).replace('.', ',')}%`;
const hora = (n) => (n === 1 ? '1 човек' : `${n} души`);

/**
 * За колко души плаща обектът при разпределяне на човек.
 * lica: всички обитатели; deca: от тях под 6 години; zhivotni: извеждани животни;
 * deynost: души, които приемат външни лица в обекта, без отделен вход.
 */
export function dushi(o, mnozhitel) {
  if (o.do30dni || o.lica === 0) return { bez: 1, sas: 1, zashto: 'необитаван или до 30 дни в годината: като 1 човек (чл. 51, ал. 1)' };
  const plashtat = o.lica - o.deca;
  const deynost = o.deynost ?? 0;
  const bez = plashtat + deynost * (mnozhitel - 1);
  const beleshki = [hora(plashtat)];
  if (o.deca) beleshki.push(`без ${o.deca === 1 ? '1 дете' : `${o.deca} деца`} под 6 г. (ал. 2)`);
  if (deynost) beleshki.push(`${hora(deynost)} с външни посетители × ${mnozhitel} (ал. 5)`);
  if (o.zhivotni) beleshki.push(`${o.zhivotni === 1 ? '1 животно' : `${o.zhivotni} животни`} за ток, вода, отопление, почистване и асансьор (ал. 7)`);
  return { bez, sas: bez + o.zhivotni, zashto: beleshki.join('; ') };
}

export function proveriObekti(obekti) {
  const s = sbor(obekti, (o) => o.idealni);
  if (s !== CELI_CHASTI) throw new Error(`Идеалните части са общо ${pokazhiProcent(s)}, а трябва да са 100%. Вижте чл. 17, ал. 4 и 5 ЗУЕС.`);
  for (const o of obekti) {
    if (![o.lica, o.deca, o.zhivotni, o.deynost ?? 0, o.idealni].every((n) => Number.isInteger(n) && n >= 0)) throw new Error(`${o.ime}: броят трябва да е цяло число.`);
    if (o.deca > o.lica || (o.lica > 0 && o.deca === o.lica)) throw new Error(`${o.ime}: броят на децата не може да е равен или по-голям от броя на обитателите.`);
    if ((o.deynost ?? 0) > o.lica - o.deca) throw new Error(`${o.ime}: броят на хората с дейност е по-голям от броя на възрастните.`);
  }
}

/** Месечните такси на всички обекти. Сборът за поддържане е равен на бюджета до цент. */
export function smetniTaksi(obekti, n, period) {
  proveriObekti(obekti);
  const byudzhet = sbor(n.byudzhet, (r) => r.suma);
  const d = obekti.map((o) => dushi(o, n.mnozhitel));

  let chisliteli;
  if (n.nachin === 'litsa') {
    // Редовете със и без животни имат различен брой плащащи, затова се свеждат към общ знаменател.
    const sZhivotni = BigInt(sbor(n.byudzhet.filter((r) => r.zhivotni), (r) => r.suma));
    const bezZhivotni = BigInt(byudzhet) - sZhivotni;
    const vsS = BigInt(sbor(d, (x) => x.sas));
    const vsB = BigInt(sbor(d, (x) => x.bez));
    chisliteli = d.map((x) => sZhivotni * BigInt(x.sas) * vsB + bezZhivotni * BigInt(x.bez) * vsS);
  } else if (n.nachin === 'idealni') {
    chisliteli = obekti.map((o) => BigInt(o.idealni));
  } else if (n.nachin === 'obekt') {
    chisliteli = obekti.map(() => 1n);
  } else throw new Error('Непознат начин на разпределяне.');

  const poddrazhka = byudzhet === 0 ? obekti.map(() => 0) : razdeli(byudzhet, chisliteli);
  const poDyal = razdeli(n.remont, obekti.map((o) => BigInt(o.idealni)));
  const minimum = minimumRemont(n.zaplati, period);

  return obekti.map((o, i) => ({
    obekt: o.id,
    poddrazhka: poddrazhka[i],
    zashtoPoddrazhka: n.nachin === 'litsa' ? d[i].zashto : n.nachin === 'idealni' ? `${pokazhiProcent(o.idealni)} от ${format(byudzhet)}` : `1 от ${obekti.length} обекта`,
    remont: Math.max(poDyal[i], minimum),
    zashtoRemont: poDyal[i] < minimum
      ? `по дял ${format(poDyal[i])}, вдигнато до минимума ${format(minimum)} (чл. 50, ал. 2)`
      : `${pokazhiProcent(o.idealni)} от ${format(n.remont)}`,
  }));
}
