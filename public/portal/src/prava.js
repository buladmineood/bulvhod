// Кой какво може в портала. Формата е същата като в platforma/: членство е
// { potrebitel, rolya, obekt, ot, do }, а собственик на три апартамента има три членства.
import { posledenIzbor } from './organi.js';

export const ROLI = {
  sobstvenik: 'Собственик', polzvatel: 'Ползвател', domoupravitel: 'Домоуправител',
  kasier: 'Касиер', kontrolyor: 'Контрольор', chlen_us: 'Член на управителния съвет',
  pomoshtnik: 'Помощник на домоуправителя',
};
/** Правата, които домоуправителят дава на помощника си. Одобряването на разходи и плащанията не са тук нарочно. */
export const POMOSHTNIK = {
  kasa: ['Вижда касата', 'Плащания, задължения и разходи на всички обекти'],
  razhodi: ['Въвежда разходи', 'Влизат като чакащи одобрение'],
  hora: ['Кани хора и приема заявки', 'Само собственици и ползватели'],
  deklaratsii: ['Преглежда декларации', 'Приема ги или ги връща за поправка'],
  otcheti: ['Публикува отчети', 'Виждат ги всички във входа'],
  moduli: ['Води сигнали, документи и календар', 'Отговаря, възлага и завежда; договорите остават за домоуправителя'],
};
const S_OBEKT = ['sobstvenik', 'polzvatel'];

export const PRAVA = {
  'organi.vizh': Object.keys(ROLI),
  'organi.zapishi': ['domoupravitel'],
  'obekti.promeni': ['domoupravitel'],
  'hora.kani': ['domoupravitel'],
  'kniga.vizh': ['domoupravitel', 'chlen_us', 'kontrolyor'], // чл. 7, ал. 4; касиерът не е сред изброените
  'deklaratsiya.podai': S_OBEKT,
  'deklaratsiya.vpishi': ['domoupravitel'], // чл. 7, ал. 8
  'moduli.upravlyava': ['domoupravitel'], // събрания, анкети, договори, наеми
  'moduli.vodi': ['domoupravitel'], // сигнали, деловодство, календар, поддръжка
  'moduli.vizhda': ['domoupravitel', 'chlen_us', 'kontrolyor', 'kasier'], // договорите и контрагентите, без да ги променя
  'moduli.potvarzhdava': ['domoupravitel', 'chlen_us', 'kontrolyor', 'kasier'],
};
const CHREZ = { 'hora.kani': 'hora', 'kniga.vizh': 'deklaratsii', 'deklaratsiya.vpishi': 'deklaratsii', 'moduli.vodi': 'moduli' }; // кое право на помощника стига

/**
 * Ролите в управлението идват от последния записан избор. Те не спират с края на мандата:
 * управителният съвет работи до избора на нов (чл. 21, ал. 2 ЗУЕС).
 */
export function chlenstva(s, potrebitel) {
  // Оператор на БУЛАДМИН. Такъв номер дава само сървърът; номерата на хората във входа започват с „u“.
  if (potrebitel?.startsWith('op:')) return [{ potrebitel, rolya: 'domoupravitel', obekt: null, ot: '0000-01-01', do: null }];
  const spisak = s.vrazki.filter((x) => x.potrebitel === potrebitel && !x.spryan);
  for (const organ of ['upravlenie', 'kontrol', 'kasier']) {
    const izbor = posledenIzbor(s, organ);
    for (const ch of izbor?.chlenove ?? []) {
      if (ch.potrebitel !== potrebitel) continue;
      const rolya = organ === 'kontrol' ? 'kontrolyor' : organ === 'kasier' ? 'kasier' : ch.predsedatel || izbor.vid !== 'savet' ? 'domoupravitel' : 'chlen_us';
      spisak.push({ potrebitel, rolya, obekt: null, ot: izbor.ot, do: null });
    }
  }
  return spisak;
}
export const deystva = (ch, dnes) => ch.ot <= dnes && (ch.do == null || dnes <= ch.do);

export function moga(s, potrebitel, deystvie, { obekt = null, dnes }) {
  const roli = PRAVA[deystvie];
  if (!roli) throw new Error(`Непознато действие ${deystvie}`);
  return chlenstva(s, potrebitel).some((ch) => deystva(ch, dnes) && (roli.includes(ch.rolya) || (ch.rolya === 'pomoshtnik' && ch.prava.includes(CHREZ[deystvie]))) && (obekt === null || !S_OBEKT.includes(ch.rolya) || ch.obekt === obekt));
}
/** Правата на човека като помощник днес; празно, ако не е помощник. */
export const pomaga = (s, potrebitel, dnes) => chlenstva(s, potrebitel).find((x) => x.rolya === 'pomoshtnik' && deystva(x, dnes))?.prava ?? [];
