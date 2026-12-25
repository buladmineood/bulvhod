// Промените и изгледите на портала. Екраните не четат състоянието направо: минават през
// функциите тук, които връщат само каквото се полага на човека.
import { Greshka, iska, tekst, imeyl } from './greshka.js';
import { chlenstva, deystva, moga, pomaga, ROLI, POMOSHTNIK } from './prava.js';
import { ORGANI, posledenIzbor, noviyatIzbor, novaStapka, dlazhnost, imeOrgan, mandat, vpisvane } from './organi.js';
import { proveri, sastoyanieNa, broy, poluchena } from './deklaratsii.js';
import { idSgrada, idObekt } from './kais.js';
import { validnaData } from '../../kasa/src/dati.js';
export { Greshka };

const DEYSTVIE = {
  izbor: 'organi.zapishi', kontakt: 'organi.zapishi', obshtina: 'organi.zapishi',
  sgrada: 'obekti.promeni', obekt: 'obekti.promeni', dostap: 'hora.kani', kraydostap: 'hora.kani', pomoshtnik: 'organi.zapishi',
  deklaratsiya: 'deklaratsiya.podai', deklaratsiya_za: 'deklaratsiya.vpishi', vpishi: 'deklaratsiya.vpishi', varni: 'deklaratsiya.vpishi',
};
const smeni = (spisak, id, promeni) => spisak.map((x) => (x.id === id ? { ...x, ...promeni } : x));

/** Прави една промяна и връща новото състояние. Старото не се пипа. */
export function napravi(s, k, { koy, dnes, vnoska = 0 }) {
  iska(DEYSTVIE[k.tip], 'Непознато действие.');
  iska(moga(s, koy, DEYSTVIE[k.tip], { obekt: k.tip === 'deklaratsiya' ? k.obekt : null, dnes }), 'Нямате право на това действие.');
  // Дневникът казва кой какво е направил, без лични данни.
  const n = { ...s, dnevnik: [...s.dnevnik, { data: dnes, koy, tip: k.tip, obekt: k.obekt ?? null }] };
  const obekt = () => { const o = s.obekti.find((x) => x.id === k.obekt); iska(o, 'Изберете обект.'); return o; };

  switch (k.tip) {
    case 'izbor': return { ...n, izbori: [...s.izbori, noviyatIzbor(s, k, dnes)] };
    case 'kontakt': {
      const i = posledenIzbor(s, k.organ);
      const ch = i?.chlenove[k.chlen];
      iska(ch, 'Няма такъв член.');
      const nov = { ...ch, telefon: tekst(k.telefon, 'Въведете телефон.'), imeyl: imeyl(k.imeyl, k.organ === 'upravlenie'), pokazhiImeyl: k.organ === 'upravlenie' || Boolean(k.pokazhiImeyl) };
      return { ...n, izbori: smeni(s.izbori, i.id, { chlenove: i.chlenove.map((x) => (x === ch ? nov : x)) }) };
    }
    case 'obshtina': return { ...n, obshtina: [...s.obshtina, novaStapka(s, k, dnes, vnoska)] };
    case 'sgrada': {
      const id = idSgrada(k.identifikator);
      iska(s.obekti.every((o) => !o.identifikator || o.identifikator.startsWith(`${id}.`)), 'Има обекти с идентификатор от друга сграда. Поправете първо тях.');
      return { ...n, es: { ...s.es, identifikator: id } };
    }
    case 'obekt': {
      const o = obekt();
      const id = k.identifikator ? idObekt(k.identifikator, s.es.identifikator) : '';
      iska(!id || !s.obekti.some((x) => x.id !== o.id && x.identifikator === id), 'Друг обект вече има този идентификатор.');
      const plosht = Number(String(k.plosht ?? '').replace(',', '.'));
      iska(plosht > 0, 'Въведете площта в квадратни метри.');
      return { ...n, obekti: smeni(s.obekti, o.id, { identifikator: id, plosht, prednaznachenie: tekst(k.prednaznachenie, 'Въведете предназначението.'), iztochnik: String(k.iztochnik ?? '').trim() }) };
    }
    case 'dostap': {
      obekt();
      iska(['sobstvenik', 'polzvatel'].includes(k.rolya), 'Изберете собственик или ползвател.');
      iska(validnaData(k.ot), 'Въведете от коя дата.');
      const m = imeyl(k.imeyl, true);
      // Който е вписан от хартия, няма имейл. С имейла му същият запис получава достъп, без нов човек.
      const bez = s.hora.find((x) => !x.imeyl && x.ime.toLowerCase() === String(k.ime ?? '').trim().toLowerCase() && s.vrazki.some((v) => v.potrebitel === x.id && v.obekt === k.obekt && !v.spryan));
      if (bez && !s.hora.some((x) => x.imeyl === m)) return { ...n, hora: smeni(s.hora, bez.id, { imeyl: m }) };
      let p = s.hora.find((x) => x.imeyl === m);
      const hora = p ? s.hora : [...s.hora, (p = { id: `u${s.hora.length + 1}`, ime: tekst(k.ime, 'Въведете името.'), imeyl: m })];
      iska(!s.vrazki.some((x) => x.potrebitel === p.id && x.obekt === k.obekt && (x.do == null || x.do >= k.ot)), 'Този човек вече има достъп до обекта.');
      return { ...n, hora, vrazki: [...s.vrazki, { id: `v${s.vrazki.length + 1}`, potrebitel: p.id, rolya: k.rolya, obekt: k.obekt, ot: k.ot, do: null }] };
    }
    case 'kraydostap': {
      const x = s.vrazki.find((y) => y.id === k.vrazka);
      iska(x && !x.spryan && (x.do == null || (x.rolya === 'pomoshtnik' && x.do >= dnes)), 'Този достъп вече е спрян.');
      iska(x.rolya !== 'pomoshtnik' || moga(s, koy, 'organi.zapishi', { dnes }), 'Помощниците се сменят само от домоуправителя.');
      if (x.rolya === 'pomoshtnik') return { ...n, vrazki: smeni(s.vrazki, x.id, { do: dnes, spryan: true }) }; // правата спират веднага
      iska(validnaData(k.do) && k.do >= x.ot, 'Въведете последния ден на достъпа.');
      return { ...n, vrazki: smeni(s.vrazki, x.id, { do: k.do }) };
    }
    case 'pomoshtnik': {
      const p = s.hora.find((x) => x.id === k.potrebitel);
      iska(p, 'Изберете човек от списъка.');
      iska(!s.izbori.some((i) => i.organ === 'kontrol' && posledenIzbor(s, 'kontrol') === i && i.chlenove.some((c) => c.potrebitel === p.id)), 'Контролът проверява управлението, затова контрольор не може да е и помощник.');
      iska(!moga(s, p.id, 'organi.zapishi', { dnes }), 'Домоуправителят вече има всички тези права.');
      const prava = Object.keys(POMOSHTNIK).filter((x) => k.prava?.includes(x));
      iska(prava.length, 'Изберете поне едно право.');
      if (!prava.includes('kasa') && (prava.includes('razhodi') || prava.includes('otcheti'))) prava.unshift('kasa'); // без касата няма къде да ги въведе
      iska(validnaData(k.do) && k.do >= dnes, 'Въведете до коя дата помага.');
      // Предишните права спират с новите: в сила е винаги един запис.
      const vrazki = s.vrazki.map((x) => (x.potrebitel === p.id && x.rolya === 'pomoshtnik' && deystva(x, dnes) ? { ...x, do: dnes, spryan: true } : x));
      return { ...n, vrazki: [...vrazki, { id: `v${s.vrazki.length + 1}`, potrebitel: p.id, rolya: 'pomoshtnik', obekt: null, ot: dnes, do: k.do, prava }] };
    }
    case 'deklaratsiya': {
      const vrazka = s.vrazki.find((x) => x.potrebitel === koy && x.obekt === k.obekt && deystva(x, dnes));
      iska(!s.deklaratsii.some((d) => d.vrazka === vrazka.id && d.st === 'podadena'), 'Вече сте подали декларация, която чака вписване.');
      const nomer = Math.max(0, ...s.deklaratsii.map((d) => d.id)) + 1;
      return { ...n, deklaratsii: [...s.deklaratsii, { id: nomer, vrazka: vrazka.id, obekt: k.obekt, podal: koy, data: dnes, st: 'podadena', danni: proveri(k.danni, vrazka.rolya) }] };
    }
    case 'deklaratsiya_za': {
      const o = obekt();
      let vrazka = s.vrazki.find((x) => x.id === k.vrazka && x.obekt === o.id && !x.spryan), hora = s.hora, vrazki = s.vrazki;
      iska(vrazka || !k.vrazka, 'Няма такъв човек в обекта.');
      const danni = proveri({ ...k.danni, verno: true }, vrazka?.rolya ?? (k.rolya === 'polzvatel' ? 'polzvatel' : 'sobstvenik'));
      if (!vrazka) {
        // Човек без имейл влиза в книгата, но не може да влиза в платформата, докато не получи покана.
        iska(!hora.some((x) => x.ime.toLowerCase() === danni.podatel.ime.toLowerCase() && vrazki.some((v) => v.potrebitel === x.id && v.obekt === o.id && !v.spryan && (!v.do || v.do >= dnes))), 'Този човек вече е към обекта. Изберете го от списъка.');
        const p = { id: `u${hora.length + 1}`, ime: danni.podatel.ime, imeyl: '' };
        hora = [...hora, p];
        vrazki = [...vrazki, (vrazka = { id: `v${vrazki.length + 1}`, potrebitel: p.id, rolya: danni.rolya, obekt: o.id, ot: danni.ot > dnes ? dnes : danni.ot, do: null })];
      }
      iska(!s.deklaratsii.some((d) => d.vrazka === vrazka.id && d.st === 'podadena'), 'За този човек вече има декларация, която чака вписване.');
      const vKnigata = [hora.find((x) => x.id === vrazka.potrebitel)?.imeyl, ...s.deklaratsii.filter((d) => d.vrazka === vrazka.id && d.st === 'vpisana').map((d) => d.danni.imeyl)].filter(Boolean);
      const nomer = Math.max(0, ...s.deklaratsii.map((d) => d.id)) + 1;
      return { ...n, hora, vrazki, deklaratsii: [...s.deklaratsii, { id: nomer, vrazka: vrazka.id, obekt: o.id, podal: vrazka.potrebitel, data: k.poluchena, st: 'podadena', vavel: koy, ...poluchena(k, vKnigata, dnes), danni }] };
    }
    case 'vpishi': case 'varni': {
      const d = s.deklaratsii.find((x) => x.id === k.id);
      iska(d?.st === 'podadena', 'Тази декларация вече не чака.');
      const promeni = k.tip === 'vpishi'
        ? { st: 'vpisana', vpisanaNa: dnes, vpisal: koy }
        : { st: 'varnata', prichina: tekst(k.prichina, 'Напишете какво да се поправи.') };
      return { ...n, deklaratsii: smeni(s.deklaratsii, d.id, promeni) };
    }
  }
}

// ---- какво вижда собственикът или ползвателят
const chovek = (s, id) => s.hora.find((x) => x.id === id);
const negovi = (s, vrazka) => s.deklaratsii.filter((d) => d.vrazka === vrazka.id);

/** Само неговите обекти и само неговите декларации за тях. */
export function moiteObekti(s, koy, dnes) {
  return s.vrazki.filter((x) => x.obekt !== null && x.potrebitel === koy && deystva(x, dnes)).map((x) => {
    const deklaratsii = negovi(s, x);
    return { ...s.obekti.find((o) => o.id === x.obekt), rolya: x.rolya, ot: x.ot, deklaratsii, deklaratsiya: sastoyanieNa(x, deklaratsii, dnes) };
  });
}

/** Кой управлява входа: имена, длъжност и контакти. Имейл на контрол и касиер само ако са се съгласили. */
export function upravlenieto(s, koy, dnes, vnoska) {
  iska(moga(s, koy, 'organi.vizh', { dnes }), 'Нямате достъп до този вход.');
  const v = vpisvane(s, vnoska);
  return {
    organi: Object.keys(ORGANI).map((o) => posledenIzbor(s, o)).filter(Boolean).map((i) => ({
      organ: imeOrgan(i), registar: i.registar, ot: i.ot, do: i.do, mandat: mandat(i, dnes).st,
      chlenove: i.chlenove.map((ch) => ({ ime: ch.ime, dlazhnost: dlazhnost(i, ch), telefon: ch.telefon, imeyl: ch.pokazhiImeyl ? ch.imeyl : '' })),
    })),
    vpisano: v.st === 'vpisano', kod: v.st === 'vpisano' ? s.obshtina.at(-1).nomer : '',
  };
}

// ---- какво вижда управлението
/** Книгата с декларациите: управителен съвет и контрол (чл. 7, ал. 4). */
export function knigata(s, koy, dnes) {
  iska(moga(s, koy, 'kniga.vizh', { dnes }), 'Книгата е достъпна за управителния съвет и контрола (чл. 7, ал. 4 ЗУЕС).');
  return s.vrazki.filter((x) => x.obekt !== null && deystva(x, dnes)).map((x) => {
    const deklaratsii = negovi(s, x);
    return { vrazka: x, chovek: chovek(s, x.potrebitel), obekt: s.obekti.find((o) => o.id === x.obekt), deklaratsii, ...sastoyanieNa(x, deklaratsii, dnes) };
  });
}

/**
 * Хората в обекта след вписване на декларация `id`: последната вписана на всеки с достъп.
 * Ако собственик и ползвател са вписали едни и същи хора, домоуправителят поправя броя.
 */
export function horaV(s, obekt, id, dnes) {
  const vsichko = { lica: 0, deca: 0, zhivotni: 0 };
  for (const x of s.vrazki.filter((y) => y.obekt === obekt && deystva(y, dnes))) {
    const d = negovi(s, x).filter((y) => y.st === 'vpisana' || y.id === id).at(-1);
    if (d) for (const [k, n] of Object.entries(broy(d.danni, dnes))) vsichko[k] += n;
  }
  return vsichko;
}

export const roliNa = (s, koy, dnes) => [...new Set(chlenstva(s, koy).filter((x) => deystva(x, dnes)).map((x) => ROLI[x.rolya]))];
