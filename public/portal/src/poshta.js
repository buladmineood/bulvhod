// До кого отива писмо за един обект и какво пише в него. Общо за сървъра и демонстрацията.
// Касиерът вижда само колко души ще получат писмото, не и имейлите им.
import { deystva } from './prava.js';
import { posledenIzbor } from './organi.js';
import { dalzhi } from '../../kasa/src/dnevnik.js';
import { sbor } from '../../kasa/src/pari.js';
import { MESTA } from '../../kasa/src/zues.js';
import { pokazhiPeriod } from '../../kasa/src/dati.js';

/** Собствениците и ползвателите с действащ достъп до обекта. */
export const sDostap = (s, obekt, dnes) => {
  const id = new Set(s.vrazki.filter((x) => x.obekt === obekt && !x.spryan && deystva(x, dnes)).map((x) => x.potrebitel));
  return s.hora.filter((x) => id.has(x.id) && x.imeyl);
};
export const broyPoshta = (s, dnes) => Object.fromEntries(s.obekti.map((o) => [o.id, sDostap(s, o.id, dnes).length]));

const kasier = (s) => { const c = posledenIzbor(s, 'kasier')?.chlenove[0]; return c ? { ime: c.ime, telefon: c.telefon } : null; };
const zaKakvo = (x) => `${x.period ? pokazhiPeriod(x.period) : 'Старо задължение'}, ${x.fond === 'remont' ? 'ремонт' : 'поддържане'}`;

/**
 * По едно писмо на човек с всичките му обекти, които дължат. `obekt` е само за един обект, `prosrocheni` само за
 * тези с минал падеж, `ot` само ако последният минал падеж е от този ден нататък (за дневните напомняния).
 */
export function pismaZaDalg(s, kasa, { obekt = null, prosrocheni = false, ot = '' }, dnes) {
  const hora = new Map(), bezImeyl = [];
  for (const o of s.obekti.filter((x) => obekt === null || x.id === obekt)) {
    const zad = dalzhi(kasa, o.id), minali = zad.filter((x) => x.padezh < dnes).map((x) => x.padezh).sort();
    if (!zad.length || (prosrocheni && !minali.length) || (ot && !(minali.at(-1) >= ot))) continue;
    const red = { id: o.id, ime: o.ime, suma: sbor(zad, (x) => x.ostatak), padezh: minali.at(-1) ?? null, redove: zad.map((x) => ({ t: zaKakvo(x), suma: x.ostatak, padezh: x.period ? x.padezh : null, prosrocheno: x.padezh < dnes })) };
    const komu = sDostap(s, o.id, dnes);
    if (!komu.length) bezImeyl.push(o.ime);
    for (const c of komu) { if (!hora.has(c.id)) hora.set(c.id, { imeyl: c.imeyl, ime: c.ime, obekti: [] }); hora.get(c.id).obekti.push(red); }
  }
  return { es: s.es.ime, kasier: kasier(s), hora: [...hora.values()], bezImeyl };
}

/** Квитанцията, както е в дневника, и хората, които ще я получат. null, ако няма такава. */
export function pismoKvitantsiya(s, kasa, nomer, dnes) {
  const p = kasa.plashtaniya.find((x) => x.nomer === nomer);
  if (!p) return null;
  return {
    es: s.es.ime, nomer: p.nomer, data: p.data, suma: p.suma, nachin: MESTA[p.myasto], storno: p.storno, obekt: s.obekti.find((o) => o.id === p.obekt).ime,
    redove: p.redove.map((r) => { const x = kasa.nachisleniya.find((n) => n.id === r.nachislenie); return { t: x ? zaKakvo(x) : `Предплатено, ${r.fond === 'remont' ? 'ремонт' : 'поддържане'}`, suma: r.suma }; }),
    hora: sDostap(s, p.obekt, dnes).map(({ imeyl, ime }) => ({ imeyl, ime })),
  };
}
