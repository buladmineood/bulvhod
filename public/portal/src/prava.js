// Кой какво може в портала. Формата е същата като в platforma/: членство е
// { potrebitel, rolya, obekt, ot, do }, а собственик на три апартамента има три членства.
import { posledenIzbor } from './organi.js';

export const ROLI = {
  sobstvenik: 'Собственик', polzvatel: 'Ползвател', domoupravitel: 'Домоуправител',
  kasier: 'Касиер', kontrolyor: 'Контрольор', chlen_us: 'Член на управителния съвет',
};
const S_OBEKT = ['sobstvenik', 'polzvatel'];

export const PRAVA = {
  'organi.vizh': Object.keys(ROLI),
  'organi.zapishi': ['domoupravitel'],
  'obekti.promeni': ['domoupravitel'],
  'kniga.vizh': ['domoupravitel', 'chlen_us', 'kontrolyor'], // чл. 7, ал. 4; касиерът не е сред изброените
  'deklaratsiya.podai': S_OBEKT,
  'deklaratsiya.vpishi': ['domoupravitel'], // чл. 7, ал. 8
};

/**
 * Ролите в управлението идват от последния записан избор. Те не спират с края на мандата:
 * управителният съвет работи до избора на нов (чл. 21, ал. 2 ЗУЕС).
 */
export function chlenstva(s, potrebitel) {
  // Оператор на БУЛАДМИН. Такъв номер дава само сървърът; номерата на хората във входа започват с „u“.
  if (potrebitel?.startsWith('op:')) return [{ potrebitel, rolya: 'domoupravitel', obekt: null, ot: '0000-01-01', do: null }];
  const spisak = s.vrazki.filter((x) => x.potrebitel === potrebitel);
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
  return chlenstva(s, potrebitel).some((ch) => deystva(ch, dnes) && roli.includes(ch.rolya) && (obekt === null || !S_OBEKT.includes(ch.rolya) || ch.obekt === obekt));
}
