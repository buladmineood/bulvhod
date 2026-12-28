// Фактурите в профила на БУЛАДМИН в cloud.buladmin.eu: какво се записва там и под какъв ключ.
// Листът и PDF в Cloud се рисуват от `danni` със същите файлове като тук (public/obshto/faktura.js и pdf).
import { PLANOVE } from '../public/abonament/src/abonament.js';
import { NIVA } from '../public/abonament/src/niva.js';
import { pokazhiData } from '../public/kasa/src/dati.js';

const danniNa = (i) => ({
  faktura: i.faktura, smetka: i.smetka, nivo: i.nivo ?? null, plan: i.plan, padezh: i.padezh,
  // Периодът, който пише във фактурата. Късно плащане мести платения период, но не и фактурата.
  ot: i.predi?.ot ?? i.ot, do: i.predi?.do ?? i.do,
});

/**
 * Всички издадени фактури и кредитни известия по реда на издаване: Map ключ → запис. Ключът е от входа и поредността
 * на фактурата в него, а не от номера, защото номерът на нов документ го дава Cloud.
 */
export function dokumenti(s) {
  const r = new Map(), broy = new Map();
  for (const i of s.iskaniya.values()) {
    const n = (broy.get(i.vhod) ?? 0) + 1;
    broy.set(i.vhod, n);
    if (!i.faktura?.prodavach) continue; // издадена извън платформата
    const kl = `${i.vhod}|${n}`, danni = danniNa(i);
    r.set(`${kl}|f`, {
      klyuch: `${kl}|f`, nomer: i.faktura.nomer, danni: { i: danni, k: null }, plateno: i.plateno,
      opisanie: `Абонамент за БулВход, ${i.nivo ? `план „${NIVA[i.nivo].ime}“, ` : ''}${PLANOVE[i.plan].ime.toLowerCase()}, ${pokazhiData(danni.ot)} до ${pokazhiData(danni.do)}`,
    });
    const k = i.kreditno && s.kreditni.get(i.kreditno);
    if (k) r.set(`${kl}|k`, { klyuch: `${kl}|k`, kam: `${kl}|f`, nomer: k.nomer, danni: { i: danni, k: { nomer: k.nomer, data: k.data, prichina: k.prichina, sastavitel: k.sastavitel } }, plateno: null, opisanie: `Абонамент за БулВход, сторно на фактура ${i.faktura.nomer}` });
  }
  return r;
}
