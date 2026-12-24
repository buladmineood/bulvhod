import { esc } from './html.js';

// ---- сваляне на файлове; и двете хвърлят грешка, ако браузърът откаже
export async function zapaziFayl(filename, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Листът като самостоятелен HTML файл за печат. */
export async function svaliList(el, ime) {
  const [css, logo] = await Promise.all(['../list.css', '../../brand/logos/bulvhod-logo-color.svg'].map((u) => fetch(new URL(u, import.meta.url)).then((r) => r.text())));
  const k = el.cloneNode(true);
  k.querySelectorAll('img').forEach((i) => { i.src = `data:image/svg+xml,${encodeURIComponent(logo)}`; });
  await zapaziFayl(`${ime}.html`, `<!DOCTYPE html><html lang="bg"><head><meta charset="utf-8"><title>${esc(ime)}</title><style>body{margin:24px auto;max-width:860px}${css}</style></head><body>${k.outerHTML}</body></html>`, 'text/html');
}
