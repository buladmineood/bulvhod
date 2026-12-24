// Мястото за връзка с КАИС, кадастралната система на АГКК. Връзката НЕ е включена.
// За нея трябва договор с АГКК.
import { iska } from './greshka.js';

/** ЕКАТТЕ.район.имот.сграда.обект, например 00000.1234.567.1.12. Без последната част е сграда. */
const SHABLON = /^(\d{5})\.(\d{1,4})\.(\d{1,5})\.(\d{1,3})(?:\.(\d{1,4}))?$/;
export function razglobi(t) {
  const m = SHABLON.exec(String(t ?? '').replace(/\s/g, ''));
  return m && { ekatte: m[1], rayon: m[2], imot: m[3], sgrada: m[4], obekt: m[5] ?? null };
}
export function idSgrada(t) {
  const x = razglobi(t);
  iska(x && !x.obekt, 'Идентификаторът на сградата има четири числа с точки, например 00000.1234.567.1.');
  return `${x.ekatte}.${x.rayon}.${x.imot}.${x.sgrada}`;
}
export function idObekt(t, sgrada) {
  const x = razglobi(t);
  iska(x?.obekt, 'Идентификаторът на обекта има пет числа с точки, например 00000.1234.567.1.12.');
  const id = `${x.ekatte}.${x.rayon}.${x.imot}.${x.sgrada}`;
  iska(!sgrada || id === sgrada, `Обектът не е в тази сграда. Идентификаторът трябва да започва с ${sgrada}.`);
  return `${id}.${x.obekt}`;
}

/**
 * Всеки бъдещ доставчик е обект с тези две полета. `spravka` връща
 * { plosht, prednaznachenie, kam } за един идентификатор, без имена на собственици.
 */
export const kais = {
  svarzana: false,
  async spravka() { throw new Error('Връзката с КАИС не е включена.'); },
};
