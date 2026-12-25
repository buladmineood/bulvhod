// Един ред за входа в общото табло: какво чака управлението.
import { knigata } from '../portal.js';

export function obobshteno({ portal, kasa, m, p, dnes }) {
  const prosrocheni = kasa.nachisleniya.filter((x) => x.ostatak > 0 && x.padezh < dnes), kniga = knigata(portal, p.id, dnes);
  const posledna = kniga.map((x) => x.deklaratsii.at(-1)?.st), bezSobstvenik = portal.obekti.filter((o) => !kniga.some((x) => x.obekt.id === o.id && x.vrazka.rolya === 'sobstvenik')).length;
  const sabranie = m.sabraniya.filter((x) => x.st === 'pokaneno' && x.data >= dnes).map((x) => ({ data: x.data, kakvo: 'Общо събрание' }));
  const proverki = m.saorazheniya.filter((x) => !x.spryano).map((x) => ({ data: x.sledvashta, kakvo: x.ime }));
  return {
    obekti: portal.obekti.length,
    dalzhat: new Set(prosrocheni.map((x) => x.obekt)).size, suma: prosrocheni.reduce((s, x) => s + x.ostatak, 0),
    signali: m.signali.filter((x) => x.st !== 'reshen').length,
    lipsvat: posledna.filter((st) => st !== 'vpisana' && st !== 'podadena').length + bezSobstvenik, chakat: posledna.filter((st) => st === 'podadena').length,
    sledvashto: [...sabranie, ...proverki].sort((a, b) => a.data.localeCompare(b.data))[0] ?? null,
  };
}
