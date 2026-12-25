// Дневникът на модулите: записите само се добавят, състоянието се смята от тях, както в касата.
// Запис: { n, den, koga, koy, ime, tip, d, dok }. `d` е проверената команда, `dok` е документът с номер, ако има такъв.
import { iska, tochno } from './obshto.js';
import { nomerNa, KOMANDI as DELO } from './delo.js';
import { KOMANDI as SABRANIYA } from './sabraniya.js';
import { KOMANDI as ANKETY } from './ankety.js';
import { KOMANDI as SIGNALI } from './signali.js';
import { KOMANDI as NAEMI } from './naemi.js';
import { KOMANDI as KONTRAGENTI } from './kontragenti.js';
import { KOMANDI as KALENDAR } from './kalendar.js';
import { chlenstva, deystva, moga } from '../prava.js';
import { granitsa, otkazZa } from '../../../abonament/src/niva.js';

export const KOMANDI = { ...DELO, ...SABRANIYA, ...ANKETY, ...SIGNALI, ...NAEMI, ...KONTRAGENTI, ...KALENDAR };
export const prazno = () => ({ n: 0, nomera: {}, dokumenti: [], spravki: [], napomneni: {}, sabraniya: [], ankety: [], signali: [], mesta: [], naemi: [], zali: [], zaemaniya: [], kontragenti: [], dogovori: [], povtaryashti: [], sravneniya: [], sabitiya: [], saorazheniya: [] });

export function sastoyanie(dnevnik) {
  const m = prazno();
  for (const z of dnevnik) {
    m.n = z.n;
    if (z.dok) {
      const { k, n } = z.dok;
      m.nomera[k] = n;
      const { faylove = z.d.faylove ?? [], ...dok } = z.dok;
      m.dokumenti.push({ ...dok, tip: z.tip, den: z.den, vpisal: z.ime, faylove, srok: dok.srok ?? null });
    }
    KOMANDI[z.tip].prilozhi(m, z.d, z);
  }
  return m;
}
const AZBUKA = 'abcdefghjkmnpqrstuvwxyz23456789';
const kod = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => AZBUKA[b % AZBUKA.length]).join('');
const PRAVA = { upravlyava: 'moduli.upravlyava', vodi: 'moduli.vodi', potvarzhdava: 'moduli.potvarzhdava', vizhda: 'moduli.vizhda' };

/** Правата и ограниченията, с които се проверява всяка команда. */
export function okolo({ portal, kasa, p, dnes, sega, nivo = 'profesionalen', tayni = {}, gost = false }) {
  return {
    portal, kasa, koy: p.id, ime: p.ime, dnes, tochno: tochno(sega), tayni, gost, kod,
    moga: (pravo) => !gost && (pravo === 'uchastva' ? chlenstva(portal, p.id).some((x) => deystva(x, dnes)) : moga(portal, p.id, PRAVA[pravo], { dnes })),
    obektiNa: (id) => { const x = new Set(portal.vrazki.filter((v) => v.potrebitel === id && v.obekt !== null && !v.spryan && deystva(v, dnes)).map((v) => v.obekt)); return portal.obekti.filter((o) => x.has(o.id)); },
    granitsa: (f) => granitsa(nivo, f), otkaz: otkazZa,
  };
}
/** Проверява командата и връща { zapis, taen }. `taen` е гласът в тайна анкета и не влиза в записа. */
export function sazday(dnevnik, k, c, sega) {
  const m = sastoyanie(dnevnik), x = Object.hasOwn(KOMANDI, String(k?.tip)) ? KOMANDI[k.tip] : null;
  iska(x, 'Непознато действие.');
  if (x.pravo === 'sistema') iska(c.sistema, 'Непознато действие.');
  else if (c.gost) iska(k.tip === 'signal_nov', 'Влезте в профила си.');
  else iska(c.moga(x.pravo), 'Нямате право на това действие.');
  if (x.funktsiya) iska(c.granitsa(x.funktsiya) > 0, otkazZa(x.funktsiya));
  if (x.broy) { const [f, broy] = x.broy, sega_ = broy(m, c); iska(sega_ < c.granitsa(f), otkazZa(f, sega_ + 1)); }
  const { dok, taen = null, ...d } = x.proveri(m, k, c);
  const den = tochno(sega).slice(0, 10);
  return { zapis: { n: dnevnik.length + 1, den, koga: new Date(sega).toISOString(), koy: c.koy, ime: c.ime, tip: k.tip, d, ...(dok && { dok: { ...dok, ...nomerNa(m, dok.posoka, den) } }) }, taen };
}
