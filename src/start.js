// Начало на нов вход от файл: обектите, началните салда и първото управление.
import { sazday } from '../public/kasa/src/dnevnik.js';
import { procheti } from '../public/kasa/src/pari.js';
import { iska, imeyl } from '../public/portal/src/greshka.js';
import { idealni } from '../public/portal/src/deklaratsii.js';
import { idObekt, idSgrada } from '../public/portal/src/kais.js';
import { noviyatIzbor } from '../public/portal/src/organi.js';
import { Greshka } from '../public/portal/src/greshka.js';
import { Greshka as GreshkaKasa } from '../public/kasa/src/dnevnik.js';

const pari = (x, kakvo) => { const c = procheti(x); iska(c !== null, `${kakvo}: въведете сума като „24,00“.`); return c; };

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

/** Като `zapochni`, но всяка грешка в данните е с текст за човека, който ги е въвел. */
export function otDanni(danni, dnes) {
  try { return zapochni(danni, dnes); } catch (g) { throw g instanceof Greshka || g instanceof GreshkaKasa ? g : new Greshka(g instanceof TypeError ? 'Данните са непълни. Проверете всички полета.' : g.message); }
}

export function zapochni(d, dnes) {
  iska(d?.es?.ime && d.es.adres && Array.isArray(d.obekti) && d.obekti.length && d.nastroyki && Array.isArray(d.izbori), 'Във файла трябва да има es, obekti, nastroyki и izbori.');
  const sgrada = d.es.identifikator ? idSgrada(d.es.identifikator) : '';
  const es = { ime: d.es.ime, adres: d.es.adres };
  const obekti = d.obekti.map((o) => ({ id: String(o.id), ime: o.ime, etazh: o.etazh, idealni: idealni(o.idealni) }));
  const n = d.nastroyki;
  const nachalo = sazday([], {
    tip: 'nachalo', es,
    obekti: obekti.map((o, i) => ({ ...o, lica: d.obekti[i].lica, deca: d.obekti[i].deca ?? 0, zhivotni: d.obekti[i].zhivotni ?? 0, deynost: d.obekti[i].deynost ?? 0, do30dni: Boolean(d.obekti[i].do30dni) })),
    nastroyki: {
      nachin: n.nachin, mnozhitel: n.mnozhitel, padezhDen: n.padezhDen, remont: pari(n.remont, 'Ремонт'),
      byudzhet: n.byudzhet.map((r) => ({ vid: r.vid, suma: pari(r.suma, `Бюджет ${r.vid}`), zhivotni: Boolean(r.zhivotni) })),
      zaplati: n.zaplati.map((r) => ({ ot: r.ot, suma: pari(r.suma, 'Минимална заплата') })),
    },
    salda: (d.salda ?? []).map((x) => ({ fond: x.fond, myasto: x.myasto, suma: pari(x.suma, 'Начално салдо') })),
    zadalzheniya: (d.zadalzheniya ?? []).map((x) => ({ obekt: String(x.obekt), fond: x.fond, suma: pari(x.suma, 'Старо задължение') })),
  }, { rolya: 'domoupravitel', koy: 'БулВход, начално въвеждане' });

  let portal = {
    es: { ...es, identifikator: sgrada },
    obekti: obekti.map((o, i) => {
      const plosht = Number(String(d.obekti[i].plosht).replace(',', '.'));
      iska(plosht > 0, `${o.ime}: въведете площта.`);
      return { ...o, plosht, prednaznachenie: d.obekti[i].prednaznachenie ?? 'жилище', identifikator: d.obekti[i].identifikator ? idObekt(d.obekti[i].identifikator, sgrada) : '', iztochnik: d.obekti[i].iztochnik ?? '' };
    }),
    hora: [], vrazki: [], izbori: [], obshtina: [], deklaratsii: [], dnevnik: [],
  };
  iska(d.izbori.some((i) => i.organ === 'upravlenie'), 'Въведете кой управлява входа. Без него никой не може да влезе.');
  for (const i of d.izbori) {
    const { chlenove, hora } = svarzhiIzbranite(portal.hora, i.chlenove);
    portal = { ...portal, hora, izbori: [...portal.izbori, noviyatIzbor(portal, { ...i, chlenove }, dnes)] };
  }
  return { portal, kasa: [nachalo] };
}
