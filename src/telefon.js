// Известия на телефона (Web Push). Праща се само почукване, без текст: съдържанието не минава през
// Google, Apple или Mozilla, а телефонът го взима оттук с влезлия профил.
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, b64 = (x) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function klyuchove() {
  const k = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  return { yaven: b64(await crypto.subtle.exportKey('raw', k.publicKey)), taen: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
/** Подписът важи за един доставчик и 12 часа. */
export async function podpis({ yaven, taen }, kade) {
  const k = await crypto.subtle.importKey('jwk', taen, ALG, false, ['sign']);
  const t = [{ typ: 'JWT', alg: 'ES256' }, { aud: kade, exp: Math.floor(Date.now() / 1000) + 43_200, sub: 'https://www.bulvhod.eu' }].map((x) => b64(JSON.stringify(x))).join('.');
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(t)))}, k=${yaven}`;
}
/** Само известните доставчици: адресът идва от браузъра и не бива да води другаде. */
export function verenKraj(x) {
  try {
    const u = new URL(x);
    return u.protocol === 'https:' && !u.port && x.length < 1000 && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}
