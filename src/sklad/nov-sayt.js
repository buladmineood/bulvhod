// Нов сайт в SharePoint за нова етажна собственост. Приложението има правото Sites.Create.All:
// може да създава сайтове и получава достъп само до създадените от него.
import opis from '../../sharepoint/spisatsi.json';
import { GreshkaGraph } from './graph.js';

const PAK_SLED = 30 * 60_000; // ако дотогава сайтът не се е появил, се иска наново

const kolona = ({ name, ime, vid, unikalna }) => ({
  name, displayName: ime,
  [vid === 'note' ? 'text' : vid]: vid === 'note' ? { allowMultipleLines: true, textType: 'plain', linesForEditing: 6 } : {},
  ...(unikalna && { indexed: true, enforceUniqueValues: true, required: true }),
});
export const koloni = (spisak) => [
  ...opis.obshti.map(kolona),
  ...spisak.koloni.map(([name, ime, vid, indeks]) => ({ ...kolona({ name, ime, vid }), ...(indeks && { indexed: true }) })),
];

/** Докато сайтът се създава, Microsoft отговаря, че го няма или че няма достъп. */
async function nameri(graph, url) {
  const u = new URL(url);
  try { return (await graph.zayavka('GET', `/sites/${u.host}:${u.pathname}?$select=id`)).id; } catch (g) {
    if (g instanceof GreshkaGraph && (g.status === 404 || g.status === 403)) return null;
    throw g;
  }
}
/** Добавя списъците, които липсват. Старите сайтове така получават и новите списъци. */
export async function spisatsi(graph, sayt) {
  const ima = new Set((await graph.vsichki(`/sites/${sayt}/lists?$select=id,displayName`)).map((x) => x.displayName));
  for (const s of opis.spisatsi) {
    if (!ima.has(s.ime)) await graph.zayavka('POST', `/sites/${sayt}/lists`, { displayName: s.ime, list: { template: 'genericList' }, columns: koloni(s) });
  }
}

/**
 * Една стъпка. Повтаря се, докато върне `sayt`; готовото се прескача.
 * `pred` е върнатото от предишната стъпка: кога е поискан сайтът и къде се следи създаването.
 */
export async function stapka(graph, { url, ime, sobstvenik }, pred, sega = Date.now()) {
  const sayt = await nameri(graph, url);
  if (sayt) { await spisatsi(graph, sayt); return { sayt }; }
  if (pred?.poiskan && sega - pred.poiskan < PAK_SLED) {
    const o = pred.operatsiya && (await graph.zayavka('GET', pred.operatsiya));
    if (o?.status === 'failed') throw Object.assign(new GreshkaGraph(0, o.error?.code ?? 'failed', 'създаване на сайт'), { otnachalo: true });
    return pred;
  }
  const operatsiya = await graph.zayavka('POST', 'https://graph.microsoft.com/beta/sites', {
    name: ime, webUrl: url, locale: 'bg-BG', template: 'sts', shareByEmailEnabled: false,
    description: 'Данни на етажната собственост. Води се от БулВход.', ownerIdentityToResolve: { email: sobstvenik },
  });
  return { poiskan: sega, operatsiya: typeof operatsiya === 'string' && operatsiya.startsWith('https://graph.microsoft.com/') ? operatsiya : null };
}
