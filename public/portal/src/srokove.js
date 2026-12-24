// Срокове в дни, месеци и години. Датите са „ГГГГ-ММ-ДД“, както в касата.

const kato = (x) => x.toISOString().slice(0, 10);
export function plyusDni(data, n) {
  const x = new Date(`${data}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return kato(x);
}
/** Срок в месеци изтича на същото число; ако го няма, на последния ден от месеца. */
export function plyusMesetsi(data, n) {
  const [g, m, d] = data.split('-').map(Number);
  const posleden = new Date(Date.UTC(g, m - 1 + n + 1, 0)).getUTCDate();
  return kato(new Date(Date.UTC(g, m - 1 + n, Math.min(d, posleden))));
}
export const dniMezhdu = (ot, kam) => Math.round((Date.parse(kam) - Date.parse(ot)) / 86_400_000);
