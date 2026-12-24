// Какво напуска сървъра. Екранът получава само това, което се полага на влезлия човек,
// в същата форма като пълното състояние, за да работят върху него функциите от portal.js.
import { chlenstva, deystva, moga } from '../public/portal/src/prava.js';
import { ORGANI, posledenIzbor } from '../public/portal/src/organi.js';
import { dalzhi, saldo } from '../public/kasa/src/dnevnik.js';
import { otchet } from '../public/kasa/src/otcheti.js';
import { sbor } from '../public/kasa/src/pari.js';

const V_KASATA = ['kasier', 'domoupravitel', 'kontrolyor'];

/** Ролята в касата идва от последния избор, никога от браузъра. */
export const rolyaVKasata = (s, koy, dnes) => {
  const roli = chlenstva(s, koy).filter((x) => deystva(x, dnes)).map((x) => x.rolya);
  return V_KASATA.find((r) => roli.includes(r)) ?? null;
};
export const imaDostap = (s, koy, dnes) => chlenstva(s, koy).some((x) => deystva(x, dnes));

/**
 * Парите на входа за всеки с достъп: общи суми, одобрени и платени разходи, публикувани отчети.
 * Чакащите одобрение, отказаните и сторнираните остават за управлението, а чуждите задължения не излизат никъде.
 */
function parite(kasa, moiObekti) {
  const razhodi = [...kasa.razhodi.values()].filter((r) => ['odobren', 'platen'].includes(r.st))
    .map(({ id, st, vid, fond, suma, dostavchik, dokument, platenData, reshenData }) => ({ id, st, vid, fond, suma, dostavchik, dokument, data: platenData ?? reshenData }))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  return {
    zadalzheniya: Object.fromEntries([...moiObekti].map((id) => [id, dalzhi(kasa, id).map(({ fond, period, padezh, ostatak }) => ({ fond, period, padezh, ostatak }))])),
    fondove: { poddrazhka: saldo(kasa, { fond: 'poddrazhka' }), remont: saldo(kasa, { fond: 'remont' }) },
    tsel: kasa.tsel,
    razhodi,
    otcheti: [...kasa.otcheti.values()].map(({ period, data }) => ({ period, data })).sort((a, b) => b.period.localeCompare(a.period)),
  };
}
/** Публикуваният отчет, какъвто е бил при публикуването. null, ако месецът не е публикуван. */
export function publikuvanOtchet(dnevnik, kasa, period) {
  const z = kasa.otcheti.get(period);
  if (!z) return null;
  const { plateni, ...o } = otchet(dnevnik, period);
  return { otchet: o, publikuvan: z.data };
}

export function izgledPortal(s, koy, dnes, kasa) {
  const upravlyava = moga(s, koy, 'obekti.promeni', { dnes });
  const kniga = moga(s, koy, 'kniga.vizh', { dnes });
  const moi = s.vrazki.filter((x) => x.potrebitel === koy && deystva(x, dnes));
  const moiObekti = new Set(moi.map((x) => x.obekt));
  const obshto = {
    koy,
    vnoska: kasa.nastroyki.remont,
    pari: parite(kasa, moiObekti),
    vKasata: rolyaVKasata(s, koy, dnes),
    dalgove: Object.fromEntries([...moiObekti].map((id) => [id, sbor(dalzhi(kasa, id), (x) => x.ostatak)])),
  };
  if (upravlyava) {
    const broy = Object.fromEntries(kasa.obekti.map(({ id, lica, deca, zhivotni }) => [id, { lica, deca, zhivotni }]));
    return { ...obshto, broy, s: { ...s, dnevnik: [] } };
  }

  const vrazki = kniga ? s.vrazki.filter((x) => deystva(x, dnes)) : moi;
  const idVrazki = new Set(vrazki.map((x) => x.id));
  const hora = new Set([koy, ...vrazki.map((x) => x.potrebitel)]);
  const posledna = s.obshtina.at(-1);
  return {
    ...obshto,
    broy: {},
    s: {
      es: s.es,
      // Броят на обектите е част от данните за общината; за чуждите обекти остава само номерът.
      obekti: s.obekti.map((o) => (kniga || moiObekti.has(o.id) ? o : { id: o.id })),
      hora: s.hora.filter((x) => hora.has(x.id)).map((x) => (x.id === koy ? x : { id: x.id, ime: x.ime })),
      vrazki,
      izbori: Object.keys(ORGANI).map((o) => posledenIzbor(s, o)).filter(Boolean)
        .map((i) => ({ ...i, chlenove: i.chlenove.map((c) => (c.pokazhiImeyl ? c : { ...c, imeyl: '' })) })),
      obshtina: posledna ? [{ ...posledna, belezhka: '' }] : [],
      deklaratsii: s.deklaratsii.filter((d) => idVrazki.has(d.vrazka)),
      dnevnik: [],
    },
  };
}
