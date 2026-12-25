// Сметки, които не променят касата: платено срещу бюджет, сравняване на начините, вноска за цел и проверки на разход.
import { sbor, razdeli, format } from './pari.js';
import { smetniTaksi } from './taksi.js';
import { periodNa } from './dati.js';
import { NACHINI, VID_RAZHOD } from './zues.js';
import { saldo } from './dnevnik.js';

/** Платеното по видове за годината срещу бюджета за същите месеци. */
export function sreshtuByudzheta(s, godina, dnes) {
  const platen = [...s.razhodi.values()].filter((r) => r.st === 'platen' && r.fond === 'poddrazhka' && r.platenData.startsWith(godina)), purvi = s.dvizheniya.map((d) => d.data).sort()[0] ?? dnes;
  const ot = purvi.startsWith(godina) ? Number(purvi.slice(5, 7)) : 1, do_ = dnes.startsWith(godina) ? Number(dnes.slice(5, 7)) : 12, mesetsi = Math.max(1, do_ - ot + 1);
  const vidove = [...new Set([...s.nastroyki.byudzhet.map((b) => b.vid), ...platen.map((r) => r.vid)])];
  const redove = vidove.map((vid) => ({ vid, plateno: sbor(platen.filter((r) => r.vid === vid), (r) => r.suma), byudzhet: mesetsi * sbor(s.nastroyki.byudzhet.filter((b) => b.vid === vid), (b) => b.suma) }));
  return { mesetsi, redove: redove.sort((a, b) => b.byudzhet - a.byudzhet), plateno: sbor(redove, (r) => r.plateno), byudzhet: sbor(redove, (r) => r.byudzhet) };
}
/** Един и същ бюджет, разделен по трите начина на чл. 51. */
export function sravniNachini(obekti, n, period, obshto = null) {
  const sega = sbor(n.byudzhet, (r) => r.suma), delove = obshto === null || obshto === sega ? n.byudzhet.map((r) => r.suma) : sega ? razdeli(obshto, n.byudzhet.map((r) => BigInt(r.suma))) : [obshto, ...n.byudzhet.slice(1).map(() => 0)];
  const byudzhet = n.byudzhet.map((r, i) => ({ ...r, suma: delove[i] })), po = Object.fromEntries(Object.keys(NACHINI).map((k) => [k, smetniTaksi(obekti, { ...n, nachin: k, byudzhet }, period)]));
  return obekti.map((o, i) => ({ koy: o, ...Object.fromEntries(Object.keys(NACHINI).map((k) => [k, po[k][i].poddrazhka])) }));
}
/** Колко на месец трябва за `suma` след `mesetsi` месеца при сегашното в касата. */
export function zaTsel(obekti, ima, suma, mesetsi) {
  const ostava = Math.max(0, suma - ima), naMesets = Math.ceil(ostava / mesetsi);
  return { ostava, naMesets, redove: naMesets ? razdeli(naMesets, obekti.map((o) => BigInt(o.idealni))).map((x, i) => ({ obekt: obekti[i], suma: x })) : [] };
}
/** Какво е необичайно в разхода. Предупреждава, но не спира: решава домоуправителят. */
export function proveriRazhod(s, k, dogovori = []) {
  const p = [], ime = k.dostavchik.trim().toLowerCase(), mes = periodNa(k.data), zhivi = [...s.razhodi.values()].filter((r) => !['otkazan', 'storniran'].includes(r.st)), negovi = zhivi.filter((r) => r.dostavchik.toLowerCase() === ime && r.vid === k.vid);
  const cifri = (t) => t.replace(/\D/g, ''), dv = zhivi.find((r) => r.dostavchik.toLowerCase() === ime && cifri(k.dokument) && cifri(r.dokument) === cifri(k.dokument)) ?? negovi.find((r) => r.suma === k.suma && periodNa(r.data) === mes);
  if (dv) p.push(`Прилича на разход № ${dv.id}: ${dv.dokument}, ${format(dv.suma)}. Проверете дали не е същата фактура.`);
  const sredno = negovi.length >= 2 ? sbor(negovi, (r) => r.suma) / negovi.length : 0;
  if (sredno && k.suma > sredno * 1.3) p.push(`Сумата е с ${Math.round((k.suma / sredno - 1) * 100)}% над средната за ${VID_RAZHOD[k.vid].replace(/^Разходи за /, '')} (${format(Math.round(sredno))}).`);
  const d = dogovori.find((x) => x.mesechno && x.ime?.toLowerCase() === ime);
  if (d && k.suma > d.mesechno) p.push(`По договор месечната сума е ${format(d.mesechno)}, а тази е ${format(k.suma)}.`);
  const chakat = sbor(zhivi.filter((r) => ['chaka', 'odobren'].includes(r.st) && r.fond === k.fond), (r) => r.suma), ima = saldo(s, { fond: k.fond });
  if (k.suma + chakat > ima) p.push(`Във фонда има ${format(ima)}${chakat ? `, а вече чакат ${format(chakat)}` : ''}. Парите няма да стигнат.`);
  return p;
}
