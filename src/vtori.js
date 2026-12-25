// Кодът от телефона (TOTP, RFC 6238): шест цифри, които се сменят на 30 секунди.
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', STAPKA = 30_000;
const slucheyni = (n) => crypto.getRandomValues(new Uint8Array(n));
export const novaTayna = () => [...slucheyni(32)].map((b) => B32[b % 32]).join(''); // 160 бита
export const adres = (imeyl, tayna) => `otpauth://totp/${encodeURIComponent(`БулВход:${imeyl}`)}?secret=${tayna}&issuer=${encodeURIComponent('БулВход')}&digits=6&period=30`;
const AZBUKA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
/** Осем резервни кода, всеки за едно влизане. */
export const rezervni = () => Array.from({ length: 8 }, () => [...slucheyni(8)].map((b, i) => (i === 4 ? '-' : '') + AZBUKA[b % AZBUKA.length]).join(''));

function otB32(t) {
  const b = []; let bitove = 0, x = 0;
  for (const c of t) { x = (x << 5) | B32.indexOf(c); bitove += 5; if (bitove >= 8) { bitove -= 8; b.push((x >> bitove) & 255); } }
  return new Uint8Array(b);
}
export async function kod(tayna, broyach) {
  const k = await crypto.subtle.importKey('raw', otB32(tayna), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), d = new DataView(new ArrayBuffer(8));
  d.setUint32(0, Math.floor(broyach / 2 ** 32)); d.setUint32(4, broyach >>> 0);
  const h = new DataView(await crypto.subtle.sign('HMAC', k, d.buffer));
  return String((h.getUint32(h.getUint8(19) & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
/** Броячът на верния код или null. Приема и съседните 30 секунди, ако часът на телефона се разминава. */
export async function proveri(tayna, vaveden, sega) {
  const b = Math.floor(sega / STAPKA);
  for (const x of [b, b - 1, b + 1]) if (await kod(tayna, x) === vaveden) return x;
  return null;
}
