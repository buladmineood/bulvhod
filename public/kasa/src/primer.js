// Примерен вход. Адресът, доставчиците и сумите са измислени.
import { sazday, sastoyanie, saldo } from './dnevnik.js';

const o = (id, etazh, idealni, lica, deca = 0, zhivotni = 0, oshte = {}) => ({ id, ime: id.startsWith('m') ? `Маг. ${id.slice(1)}` : `Ап. ${id}`, etazh, idealni, lica, deca, zhivotni, deynost: 0, do30dni: false, ...oshte });

export const OBEKTI = [
  o('m1', 0, 11250, 1, 0, 0, { deynost: 1 }),
  o('1', 1, 8120, 2), o('2', 1, 6480, 1, 0, 1), o('3', 1, 4215, 3, 1),
  o('4', 2, 8120, 3), o('5', 2, 6480, 2), o('6', 2, 7535, 0),
  o('7', 3, 8120, 4, 1, 1), o('8', 3, 6480, 1), o('9', 3, 7535, 2),
  o('10', 4, 8120, 2, 0, 0, { do30dni: true }), o('11', 4, 9040, 2), o('12', 4, 8505, 1),
];

export const NASTROYKI = {
  nachin: 'litsa', mnozhitel: 3, padezhDen: 15, remont: 20000,
  byudzhet: [
    { vid: 'II.1', suma: 9000, zhivotni: true },
    { vid: 'II.2', suma: 5200, zhivotni: true },
    { vid: 'II.3', suma: 3800, zhivotni: true },
    { vid: 'I.1', suma: 4000, zhivotni: false },
    { vid: 'I.3', suma: 2000, zhivotni: false },
  ],
  zaplati: [{ ot: '2026-01', suma: 62020 }, { ot: '2027-01', suma: 66000 }],
};

export function primer() {
  let d = [];
  const pravi = (data, rolya, k) => {
    const z = sazday(d, { data, ...k }, { rolya, koy: rolya === 'kasier' ? 'Касиер (пример)' : 'Домоуправител (пример)', sega: new Date(`${data}T10:00:00Z`) });
    d = [...d, z];
    return z;
  };
  const K = (data, k) => pravi(data, 'kasier', k);
  const D = (data, k) => pravi(data, 'domoupravitel', k);
  const dalzhimo = (obekt, period) => sastoyanie(d).nachisleniya.filter((x) => x.obekt === obekt && (!period || x.period === period)).reduce((s, x) => s + x.ostatak, 0);
  const plati = (data, obekt, myasto = 'kasa', suma = dalzhimo(obekt)) => K(data, { tip: 'plashtane', obekt, myasto, suma, platets: '' });
  const vnesi = (data, dok) => {
    for (const fond of ['poddrazhka', 'remont']) {
      const suma = saldo(sastoyanie(d), { fond, myasto: 'kasa' });
      if (suma > 0) K(data, { tip: 'prehvarlyane', fond, ot: 'kasa', suma, dokument: `Вносна бележка ${dok}${fond === 'remont' ? 'Р' : 'П'}` });
    }
  };
  const izravni = (data, dok) => { // ремонтни пари, дошли по сметката за поддържане
    const suma = saldo(sastoyanie(d), { fond: 'remont', myasto: 'smetka_poddrazhka' });
    if (suma > 0) K(data, { tip: 'prehvarlyane', fond: 'remont', ot: 'smetka_poddrazhka', suma, dokument: `Превод ${dok}` });
  };
  const priklyuchi = (data, razlika = 0, obyasnenie = '') => K(data, { tip: 'priklyuchvane', broeno: saldo(sastoyanie(d), { myasto: 'kasa', kam: data }) + razlika, obyasnenie });
  const razhod = (data, vid, suma, dostavchik, dokument, plashtane, myasto = 'smetka_poddrazhka', oshte = {}) => {
    const r = K(data, { tip: 'razhod', fond: 'poddrazhka', vid, suma, dostavchik, dokument, ...oshte });
    if (plashtane) { D(data, { tip: 'reshenie_razhod', razhod: r.id, odobren: true }); K(plashtane, { tip: 'plati_razhod', razhod: r.id, myasto }); }
    return r;
  };
  const publikuvay = (data, period, kray) => {
    const s = sastoyanie(d);
    D(data, { tip: 'otchet', period, izvlecheniya: { smetka_poddrazhka: saldo(s, { myasto: 'smetka_poddrazhka', kam: kray }), smetka_remont: saldo(s, { myasto: 'smetka_remont', kam: kray }) } });
  };

  D('2026-10-01', {
    tip: 'nachalo', es: { ime: 'Примерен вход', adres: 'гр. Примерград, ул. „Примерна“ 1, вх. А' }, obekti: OBEKTI, nastroyki: NASTROYKI,
    salda: [{ fond: 'poddrazhka', myasto: 'kasa', suma: 4650 }, { fond: 'poddrazhka', myasto: 'smetka_poddrazhka', suma: 31240 }, { fond: 'remont', myasto: 'smetka_remont', suma: 186400 }],
    zadalzheniya: [{ obekt: '6', fond: 'poddrazhka', suma: 3150 }, { obekt: '6', fond: 'remont', suma: 4500 }],
  });

  const rutinni = (p, n, dni) => {
    razhod(`${p}-${dni[0]}`, 'II.3', [3714, 3962, 4120][n], 'Енергоснабдяване Пример', `Фактура 55${n}10`, `${p}-${dni[0]}`);
    razhod(`${p}-${dni[1]}`, 'II.1', 9000, 'Чист вход Пример ЕООД', `Фактура ${1201 + n}`, `${p}-${dni[1]}`);
    razhod(`${p}-${dni[1]}`, 'II.2', 5200, 'Лифт Пример ООД', `Фактура ${884 + n}`, `${p}-${dni[1]}`);
  };

  D('2026-10-01', { tip: 'nachislyavane', period: '2026-10' });
  for (const x of ['1', '2', '4', '8']) plati('2026-10-08', x);
  for (const x of ['5', 'm1', '11']) plati('2026-10-12', x, 'smetka_poddrazhka');
  for (const x of ['3', '7', '9', '12']) plati('2026-10-14', x);
  priklyuchi('2026-10-14');
  vnesi('2026-10-15', '101');
  izravni('2026-10-15', '3301');
  rutinni('2026-10', 0, ['16', '20']);
  razhod('2026-10-30', 'I.1', 4000, 'Домоуправител', 'РКО 1', '2026-10-30');
  razhod('2026-10-30', 'I.3', 2000, 'Касиер', 'РКО 2', '2026-10-30');
  razhod('2026-10-30', 'IV.4', 350, 'Банка', 'Извлечение 10', '2026-10-30');
  priklyuchi('2026-10-31');
  publikuvay('2026-11-02', '2026-10', '2026-10-31');

  D('2026-11-02', { tip: 'nachislyavane', period: '2026-11' });
  for (const x of ['1', '2', '4', '8', '12']) plati('2026-11-07', x);
  plati('2026-11-07', '9', 'kasa', 2000);
  priklyuchi('2026-11-07', -100, 'Върнат 1 € повече при плащане на ап. 12. Касиерът ще го възстанови.');
  for (const x of ['5', 'm1', '11', '10']) plati('2026-11-11', x, 'smetka_poddrazhka');
  const greshka = plati('2026-11-13', '3', 'kasa', dalzhimo('7'));
  K('2026-11-13', { tip: 'storno', kam: greshka.nomer, prichina: 'Записано на ап. 3 вместо на ап. 7' });
  plati('2026-11-13', '7'); plati('2026-11-13', '3');
  priklyuchi('2026-11-13');
  vnesi('2026-11-14', '118');
  izravni('2026-11-14', '3365');
  rutinni('2026-11', 1, ['16', '20']);
  const r = razhod('2026-11-18', 'III.1', 46800, 'Покриви Пример ЕООД', 'Фактура 312', null, null, { fond: 'remont', osnovanie: 'sabranie', reshenie: 'Протокол 2 от 05.11.2026 г., т. 3' });
  D('2026-11-19', { tip: 'reshenie_razhod', razhod: r.id, odobren: true });
  K('2026-11-24', { tip: 'plati_razhod', razhod: r.id, myasto: 'smetka_remont' });
  K('2026-11-25', { tip: 'prihod', vid: 'IV', fond: 'poddrazhka', myasto: 'smetka_poddrazhka', suma: 6000, ot: 'Реклама Пример АД', dokument: 'Договор 7/2026', vrazka: { vid: 'naem', id: 1, period: '2026-11' } });
  razhod('2026-11-30', 'I.1', 4000, 'Домоуправител', 'РКО 3', '2026-11-30');
  razhod('2026-11-30', 'I.3', 2000, 'Касиер', 'РКО 4', '2026-11-30');
  razhod('2026-11-30', 'IV.4', 350, 'Банка', 'Извлечение 11', '2026-11-30');
  priklyuchi('2026-11-30');
  publikuvay('2026-12-02', '2026-11', '2026-11-30');

  D('2026-12-02', { tip: 'nachislyavane', period: '2026-12' });
  for (const x of ['1', '4', '8']) plati('2026-12-09', x);
  plati('2026-12-09', '2', 'kasa', 5000);
  for (const x of ['5', 'm1']) plati('2026-12-11', x, 'smetka_poddrazhka');
  priklyuchi('2026-12-11');
  vnesi('2026-12-14', '131');
  rutinni('2026-12', 2, ['16', '18']);
  plati('2026-12-22', '12');
  razhod('2026-12-21', 'II.7', 1860, 'Железария Пример', 'Касова бележка 0457', null);
  razhod('2026-12-22', 'III.2', 23500, 'ВиК Пример ЕООД', 'Фактура 98', null, null, { fond: 'remont', osnovanie: 'neotlozhen', reshenie: 'Решение на управителя от 22.12.2026 г.' });
  return d;
}
