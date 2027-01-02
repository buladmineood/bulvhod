// Действащите версии на правните текстове. Самите текстове, заедно с отменените, са на legal.buladmin.eu (хранилище legal). Нов номер тук значи, че всеки приема отново при следващото си влизане.
export const VERSII = {
  usloviya: { nomer: 2, ot: '2026-12-25' },
  poveritelnost: { nomer: 3, ot: '2026-12-26' },
  dogovor: { nomer: 2, ot: '2026-12-25' },
};
const DOKUMENTI = { usloviya: 'usloviya', poveritelnost: 'lichni-danni', dogovor: 'dogovor' };
/** С номер: постоянният адрес на точно тази версия, защото човек приема текст, който после не се променя. */
export const adresNa = (vid, versiya = VERSII[vid].nomer) => `https://legal.buladmin.eu/bulvhod/${DOKUMENTI[vid]}/${versiya ? `${versiya}/` : ''}`;
