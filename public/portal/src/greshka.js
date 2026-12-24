export class Greshka extends Error {}
export const iska = (uslovie, tekst) => { if (!uslovie) throw new Greshka(tekst); };
export const tekst = (x, kakvo) => { const t = String(x ?? '').trim().replace(/\s+/g, ' '); iska(t !== '', kakvo); return t; };
export const imeyl = (x, zadalzhitelen, kakvo = 'Въведете имейл като ime@primer.bg.') => {
  const t = String(x ?? '').trim().toLowerCase();
  iska(t === '' ? !zadalzhitelen : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t), kakvo);
  return t;
};
