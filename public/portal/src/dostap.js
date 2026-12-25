// Кой има достъп и докъде е стигнал. Без екран и без сървър.
import { chlenstva, deystva, ROLI } from './prava.js';

export const GRUPI = { vsichki: 'Всички', upravlenie: 'Управление и контрол', sobstvenitsi: 'Собственици', polzvateli: 'Ползватели', chakat: 'Чакат активиране', spreni: 'Спрени' };
const V_GRUPA = { sobstvenik: 'sobstvenitsi', polzvatel: 'polzvateli' };
const RED = ['domoupravitel', 'chlen_us', 'kasier', 'kontrolyor', 'pomoshtnik', 'sobstvenik', 'polzvatel'];

/** Членствата, които са в сила днес или предстоят, по важност. */
export const segashni = (s, id, dnes) => chlenstva(s, id).filter((x) => x.do == null || x.do >= dnes).sort((a, b) => RED.indexOf(a.rolya) - RED.indexOf(b.rolya));

/** Състоянието на достъпа: `st` е активен, поканен, изтекла, непоканен, предстои или спрян. `prof` идва от сървъра. */
export function sastoyanieNaDostapa(s, id, prof, dnes, sega) {
  const x = segashni(s, id, dnes);
  if (!x.length) return { st: 'spryan', data: s.vrazki.filter((y) => y.potrebitel === id && y.do).map((y) => y.do).sort().at(-1) ?? null };
  if (s.hora.find((y) => y.id === id)?.imeyl === '') return { st: 'bezimeyl' };
  if (!prof) return { st: 'nyama' };
  if (!prof.profil) return prof.pokana ? { st: prof.pokana > sega ? 'pokanen' : 'iztekla', do: prof.pokana } : { st: 'nepokanen' };
  return x.some((y) => deystva(y, dnes)) ? { st: 'aktiven' } : { st: 'predstoi', data: x.map((y) => y.ot).sort()[0] };
}

/** Списъкът за екрана, управлението първо, спрените последни. */
export function spisak(s, sastoyaniya, dnes, sega) {
  const redove = s.hora.map((c) => {
    const roli = segashni(s, c.id, dnes), minali = s.vrazki.filter((x) => x.potrebitel === c.id && x.obekt !== null);
    const obekti = [...new Set((roli.length ? roli : minali).map((x) => x.obekt).filter((o) => o !== null))].map((o) => s.obekti.find((y) => y.id === o)?.ime).filter(Boolean);
    const dostap = sastoyanieNaDostapa(s, c.id, sastoyaniya?.[c.id], dnes, sega);
    const grupi = ['vsichki', ...new Set(roli.map((x) => V_GRUPA[x.rolya] ?? 'upravlenie')), ...(['pokanen', 'iztekla', 'nepokanen'].includes(dostap.st) ? ['chakat'] : []), ...(dostap.st === 'spryan' ? ['spreni'] : [])];
    return {
      ...c, obekti, dostap, grupi,
      roli: roli.length ? [...new Set(roli.map((x) => (x.rolya === 'pomoshtnik' ? 'Помощник' : ROLI[x.rolya])))] : [...new Set(minali.map((x) => `Бивш ${ROLI[x.rolya].toLowerCase()}`))],
      vrazka: roli.find((x) => x.obekt !== null)?.id ?? null, posledno: sastoyaniya?.[c.id]?.posledno ?? null, red: roli.length ? RED.indexOf(roli[0].rolya) : 99,
    };
  });
  return redove.sort((a, b) => a.red - b.red || a.ime.localeCompare(b.ime, 'bg'));
}

/** Колко обекта имат поне един човек с активен профил. */
export function pokritie(s, sastoyaniya, dnes) {
  const x = new Set(s.vrazki.filter((y) => y.obekt !== null && deystva(y, dnes) && sastoyaniya?.[y.potrebitel]?.profil).map((y) => y.obekt));
  return { s: x.size, ot: s.obekti.length };
}
