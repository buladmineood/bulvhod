// Един запис във входа: кой може да го направи и какво става с двата модула. Ползват го сървърът и демонстрацията.
import { sazday, sastoyanie, PRAVA as PRAVA_KASA } from '../../kasa/src/dnevnik.js';
import { napravi, Greshka } from './portal.js';
import { imeyl, iska } from './greshka.js';
import { sazday as sazdayModul, sastoyanie as sastoyanieModuli, okolo } from './moduli/dnevnik.js';
import { vrazkaZaPrihod } from './moduli/naemi.js';
import { pokazhiPeriod } from '../../kasa/src/dati.js';
import { rolyaVKasata, zapisiNaPomoshtnika } from './izgled.js';

const KOMANDI = ['izbor', 'kontakt', 'obshtina', 'sgrada', 'obekt', 'dostap', 'kraydostap', 'pomoshtnik', 'deklaratsiya', 'deklaratsiya_za', 'vpishi', 'varni'];

/** Достъпът на избраните се определя по имейла за вход, а не от изпратеното от браузъра. */
export function svarzhiIzbranite(hora, chlenove) {
  const novi = [...hora];
  return {
    chlenove: chlenove.map((c) => {
      const m = imeyl(c.imeyl, false);
      if (!m) return { ...c, potrebitel: null };
      let p = novi.find((x) => x.imeyl === m);
      if (!p) novi.push((p = { id: `u${novi.length + 1}`, ime: String(c.ime ?? '').trim(), imeyl: m }));
      return { ...c, potrebitel: p.id };
    }),
    hora: novi,
  };
}

/** Вписаната декларация и броят хора за таксите се записват заедно или никак. */
function sBroya(s, k, kasa, p, sega) {
  const { obekt } = s.deklaratsii.find((x) => x.id === k.id);
  const o = sastoyanie(kasa).obekti.find((x) => x.id === obekt), broy = { lica: k.lica, deca: k.deca, zhivotni: k.zhivotni };
  if (Object.keys(broy).every((x) => broy[x] === o[x])) return kasa;
  return [...kasa, sazday(kasa, { tip: 'obitateli', obekt, ...broy }, { rolya: 'domoupravitel', koy: p.ime, sega })];
}
/** `p` е човекът { id, ime }. Връща новото { portal, kasa }. */
export function vPortala({ portal: s, kasa }, k, p, dnes, sega) {
  iska(KOMANDI.includes(k?.tip), 'Непознато действие.');
  if (k.tip === 'izbor') {
    const { chlenove, hora } = svarzhiIzbranite(s.hora, k.chlenove);
    s = { ...s, hora };
    k = { ...k, chlenove };
  }
  const portal = napravi(s, k, { koy: p.id, dnes, vnoska: sastoyanie(kasa).nastroyki.remont });
  return { portal, kasa: k.tip === 'vpishi' ? sBroya(s, k, kasa, p, sega) : kasa };
}
/** Ролята в касата идва от последния избор. Връща новия запис. */
export function vKasata({ portal: s, kasa, moduli = [] }, k, p, dnes, sega) {
  const rolya = rolyaVKasata(s, p.id, dnes);
  iska(rolya, 'Нямате достъп до този вход.');
  iska(Object.hasOwn(PRAVA_KASA, String(k?.tip)), 'Непознато действие.');
  iska(rolya !== 'pomoshtnik' || zapisiNaPomoshtnika(s, p.id, dnes).includes(k.tip), 'Домоуправителят не Ви е дал това право.');
  const { vrazka, ...ostanalo } = k;
  if (k.tip === 'prihod' && vrazka) k = { ...ostanalo, vrazka: vrazkaZaPrihod(sastoyanieModuli(moduli), sastoyanie(kasa), vrazka, k.suma) };
  return sazday(kasa, k, { rolya, koy: p.ime, sega });
}
/** Запис в модулите. `c` носи номера на човека, плана и гласовете на тайните анкети. Връща { zapis, taen }. */
export function vModulite({ portal, kasa, moduli = [] }, k, p, dnes, sega = new Date(), oshte = {}) {
  return sazdayModul(moduli, k, { ...okolo({ portal, kasa: sastoyanie(kasa), p, dnes, sega, ...oshte }), ...(oshte.sistema && { sistema: true }) }, sega);
}
/** Документът, който остава в деловодството след запис в портала или касата; null, ако няма такъв. */
export function dokumentOt(portal, k) {
  if (k.tip === 'otchet') return { tip: 'dok_avto', posoka: 'iz', otnosno: `Месечен отчет за ${pokazhiPeriod(k.period)}`, ot: 'Всички собственици', vrazka: { vid: 'otchet', period: k.period } };
  if (!['deklaratsiya', 'deklaratsiya_za'].includes(k.tip)) return null;
  const d = portal.deklaratsii.at(-1), o = portal.obekti.find((x) => x.id === d.obekt);
  return { tip: 'dok_avto', posoka: 'vh', otnosno: `Декларация за домовата книга, ${o.ime}`, ot: portal.hora.find((x) => x.id === portal.vrazki.find((v) => v.id === d.vrazka)?.potrebitel)?.ime ?? '', vrazka: { vid: 'deklaratsiya', id: d.id }, faylove: k.faylove ?? [] };
}
export { Greshka };
