// Профилите на БулВход в социалните мрежи. Показват се само тези с адрес; докато няма нито един, частта и колоната във футъра са скрити.
export const MREZHI = [
  { ime: 'Facebook', adres: '', znak: '<path fill="currentColor" d="M14 22v-8.5h3l.5-3.6H14V7.7c0-1 .4-1.7 1.9-1.7h1.8V2.9A24 24 0 0 0 15 2.7c-2.8 0-4.7 1.7-4.7 4.7v2.5H7.2v3.6h3.1V22z"/>' },
  { ime: 'Instagram', adres: '', znak: '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.3 6.7h.01" stroke-linecap="round" stroke-width="2.6"/></g>' },
  { ime: 'YouTube', adres: '', znak: '<rect x="2" y="5" width="20" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>' },
  { ime: 'LinkedIn', adres: '', znak: '<path fill="currentColor" d="M3.5 9h3.6v11.5H3.5zM5.3 3.3a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zM9.4 9h3.5v1.6c.5-.9 1.7-1.9 3.5-1.9 3.7 0 4.4 2.4 4.4 5.6v6.2h-3.6V15c0-1.3 0-3-1.9-3s-2.2 1.4-2.2 2.9v5.6H9.4z"/>' },
];

/** Връзките като HTML. Адресите са от този файл, не от потребители. */
export const vrazki = (l) => l.map((m) => `<a href="${m.adres}" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true">${m.znak}</svg>${m.ime}</a>`).join('');

export function pokazhiMrezhi() {
  const ima = MREZHI.filter((m) => m.adres), chast = document.getElementById('mrezhi');
  if (!ima.length || !chast) return;
  chast.querySelector('.lenti').innerHTML = vrazki(ima);
  chast.hidden = false;
  document.querySelector('footer .in').insertAdjacentHTML('beforeend', `<div class="vmrezhi"><b>Социални мрежи</b>${vrazki(ima)}</div>`);
}
