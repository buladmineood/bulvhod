import { sbor } from './pari.js';
import { sastoyanie, saldo } from './dnevnik.js';
import { FONDOVE, MESTA, PRIHODI, RAZHODI } from './zues.js';
import { posledenDen } from './dati.js';

/**
 * Отчет за период от месеци, по редовете на образеца по чл. 23, ал. 1, т. 3а.
 * Смята се само от записи с дата до края на периода, затова публикуван отчет не се променя.
 */
export function otchet(dnevnik, otPeriod, doPeriod = otPeriod) {
  const ot = `${otPeriod}-01`;
  const kray = posledenDen(doPeriod);
  const s = sastoyanie(dnevnik, kray);
  const vPerioda = (d) => d >= ot && d <= kray;

  const prihodi = Object.fromEntries(PRIHODI.map(([v]) => [v, 0]));
  const vnoski = { poddrazhka: { tekushti: 0, stari: 0, avans: 0, storno: 0 }, remont: { tekushti: 0, stari: 0, avans: 0, storno: 0 } };
  for (const p of s.plashtaniya) for (const r of p.redove) {
    prihodi[r.fond === 'remont' ? 'II' : 'I'] += (vPerioda(p.data) ? r.suma : 0) - (p.storno && vPerioda(p.storno.data) ? r.suma : 0);
    const v = vnoski[r.fond];
    if (vPerioda(p.data)) v[!r.nachislenie || r.period > doPeriod ? 'avans' : r.period && r.period >= otPeriod ? 'tekushti' : 'stari'] += r.suma;
    if (p.storno && vPerioda(p.storno.data)) v.storno -= r.suma;
  }
  for (const p of s.prihodi) prihodi[p.vid] += (vPerioda(p.data) ? p.suma : 0) - (p.storno && vPerioda(p.storno.data) ? p.suma : 0);

  const razhodi = Object.fromEntries(RAZHODI.flatMap(([, , r]) => r).map(([v]) => [v, 0]));
  const plateni = [];
  for (const r of s.razhodi.values()) {
    if (!r.platenData) continue;
    if (vPerioda(r.platenData)) { razhodi[r.vid] += r.suma; plateni.push(r); }
    if (r.stornoData && vPerioda(r.stornoData)) razhodi[r.vid] -= r.suma;
  }

  const fondove = Object.fromEntries(Object.keys(FONDOVE).map((fond) => {
    const d = s.dvizheniya.filter((x) => x.fond === fond);
    const vPer = d.filter((x) => vPerioda(x.data) && x.vid !== 'nachalo');
    return [fond, {
      nachalo: sbor(d.filter((x) => x.data < ot || x.vid === 'nachalo'), (x) => x.suma),
      prihodi: sbor(vPer.filter((x) => ['vnoska', 'prihod', 'storno'].includes(x.vid)), (x) => x.suma),
      razhodi: -sbor(vPer.filter((x) => ['razhod', 'storno_razhod'].includes(x.vid)), (x) => x.suma),
      kray: saldo(s, { fond }),
      mesta: Object.fromEntries(Object.keys(MESTA).map((m) => [m, saldo(s, { fond, myasto: m })])),
      nachisleno: sbor(s.nachisleniya.filter((x) => x.fond === fond && x.period >= otPeriod && x.period <= doPeriod), (x) => x.suma),
      nesabrano: sbor(s.nachisleniya.filter((x) => x.fond === fond && x.padezh <= kray), (x) => x.ostatak),
    }];
  }));

  const o = {
    ot: otPeriod, do: doPeriod, prihodi, vnoski, razhodi, plateni, fondove,
    obshtoPrihodi: sbor(Object.values(prihodi)), obshtoRazhodi: sbor(Object.values(razhodi)),
    dalzhatObekti: new Set(s.nachisleniya.filter((x) => x.padezh <= kray && x.ostatak > 0).map((x) => x.obekt)).size,
    razlikaKasa: s.priklyuchvaniya.at(-1)?.razlika ?? 0,
  };
  proveri(o);
  return o;
}

/** Двете независими сметки, по документи и по движения, трябва да съвпаднат. */
function proveri(o) {
  const f = Object.values(o.fondove);
  const ok = f.every((x) => x.nachalo + x.prihodi - x.razhodi === x.kray && sbor(Object.values(x.mesta)) === x.kray)
    && sbor(f, (x) => x.prihodi) === o.obshtoPrihodi && sbor(f, (x) => x.razhodi) === o.obshtoRazhodi;
  if (!ok) throw new Error('Отчетът не излиза до цент. Не го публикувайте и съобщете на поддръжката.');
}

/** Всички движения подред, за контрольора: дата, документ, фонд, място, сума. */
export function kasovaKniga(dnevnik) {
  const s = sastoyanie(dnevnik);
  const zapisi = new Map(dnevnik.map((z) => [z.n, z]));
  return [...s.dvizheniya].sort((a, b) => a.data.localeCompare(b.data) || a.n - b.n).map((d) => ({ ...d, zapis: zapisi.get(d.n) }));
}

/** CSV за Excel. Текст, който започва като формула, се обезврежда. */
export function csv(redove) {
  const kletka = (x) => {
    let t = String(x ?? '');
    if (/^[=+\-@\t\r]/.test(t) && !/^-\d+(,\d+)?$/.test(t)) t = `'${t}`;
    return /[";\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return '\ufeff' + redove.map((r) => r.map(kletka).join(';')).join('\r\n');
}
