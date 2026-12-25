// Разпраща известията: в профила, по имейл и с почукване на телефона.
import * as pisma from './pisma.js';
import { obekt } from './obekti.js';

const NA_DEN = 60, POCHUKVANIYA = 30; // писма на вход за ден (едно писмо стига до всички); една заявка към Cloudflare има граница за изходящите
/** `vhod` е { id, es, hora }. Връща false, ако поща не е тръгнала. */
export async function razprati(env, exports, { id, es, hora }, spisak) {
  const registar = obekt(exports, 'Registar', 'registar');
  let vsichko = true;
  for (const i of spisak) {
    if (i.komu === null) { if (await registar.dopuska(`vanshni|${id}`, 30, 86_400_000)) vsichko = (await pisma.vanshno(env, i.imeyl, i)) && vsichko; continue; }
    const imeyli = [...new Set(i.komu.map((k) => hora.find((x) => x.id === k)?.imeyl).filter(Boolean))];
    if (!imeyli.length) continue;
    const { poshta, telefoni } = await registar.izvesti({ vhod: id, vid: i.vid, imeyli, zaglavie: i.zaglavie, tekst: i.redove.join('\n'), kam: i.kam });
    if (!i.bezPismo && poshta.length && await registar.dopuska(`izvestiya|${id}`, NA_DEN, 86_400_000)) vsichko = (await pisma.izvestie(env, poshta, { ...i, id, es })) && vsichko;
    await pochukay(registar, telefoni.slice(0, POCHUKVANIYA));
  }
  return vsichko;
}
async function pochukay(registar, krayishta) {
  const podpisi = new Map();
  for (const kraj of krayishta) {
    const kade = new URL(kraj).origin;
    if (!podpisi.has(kade)) podpisi.set(kade, await registar.podpisZaTelefon(kade));
    try {
      const r = await fetch(kraj, { method: 'POST', headers: { Authorization: podpisi.get(kade), TTL: '86400', Urgency: 'normal' } });
      if (r.status === 404 || r.status === 410) await registar.bezTelefon(kraj); // приложението е махнато
    } catch { /* телефонът ще види известието в профила */ }
  }
}
