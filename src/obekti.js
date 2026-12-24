// Всички Durable Objects се създават и пазят данните си само в ЕС. Мястото се избира при създаването
// и не може да се смени после, затова обект се взема само оттук.
function vEs(klas) {
  try { return klas.jurisdiction('eu'); } catch (g) {
    // Локалната среда няма места. В Cloudflare всяка друга грешка спира заявката, вместо да запише другаде.
    if (g?.message === 'Jurisdiction restrictions are not implemented in workerd.') return klas;
    throw g;
  }
}
export const obekt = (exports, klas, ime) => vEs(exports[klas]).getByName(ime);
