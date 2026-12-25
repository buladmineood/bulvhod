// Какво може всеки от екипа на БУЛАДМИН. Панелът скрива излишното, а сървърът проверява по същия списък.
export const ROLI = { admin: 'Администратор', schetovodstvo: 'Счетоводство', poddrazhka: 'Поддръжка' };
const A = 'admin', S = 'schetovodstvo', P = 'poddrazhka';

export const MOZHE = {
  vizh: ['Вижда входовете и абонаментите', [A, S, P]],
  poddrazhka: ['Удължава пробен период, праща нови връзки и съобщения', [A, P]],
  fakturi: ['Издава фактури, отбелязва плащания', [A, S]],
  otstapki: ['Дава безплатни месеци и отстъпки, сменя план', [A]],
  vliza: ['Влиза във вход като поддръжка, с разрешение от домоуправителя', [A, P]],
  spira: ['Спира и пуска достъпа на вход', [A]],
  firma: ['Сменя фирма, банка, цени и оператори', [A]],
};
export const mozhe = (rolya, kakvo) => MOZHE[kakvo][1].includes(rolya);

/** Кое право иска всяка промяна в абонамента. */
export const ZA_KOMANDA = {
  proben: 'poddrazhka', kupuvach: 'fakturi', obekti: 'fakturi', iskane: 'fakturi', plateno: 'fakturi', storno: 'fakturi', kreditno: 'fakturi',
  podarak: 'otstapki', uslovie: 'otstapki', plan: 'otstapki', nivo: 'otstapki', prekrati: 'otstapki', vazobnovi: 'otstapki', nastroyki: 'firma', firma: 'firma',
};
