// Действащите версии на правните текстове. Самите текстове, заедно с отменените, са на legal.buladmin.eu (хранилище legal). Нов номер тук значи, че всеки приема отново при следващото си влизане.
export const VERSII = {
  usloviya: { nomer: 2, ot: '2026-12-25' },
  poveritelnost: { nomer: 2, ot: '2026-12-25' },
  dogovor: { nomer: 2, ot: '2026-12-25' },
};
const DOKUMENTI = { usloviya: 'usloviya', poveritelnost: 'lichni-danni', dogovor: 'dogovor' };
/** С номер: постоянният адрес на точно тази версия, защото човек приема текст, който после не се променя. Политиката не се приема, затова без номер е действащата. */
export const adresNa = (vid, versiya = vid === 'poveritelnost' ? null : VERSII[vid].nomer) => `https://legal.buladmin.eu/bulvhod/${DOKUMENTI[vid]}/${versiya ? `${versiya}/` : ''}`;
