// Вход с Google и Microsoft (OpenID Connect, код с PKCE). Отговорът с данните идва направо от техния сървър.
import { podpis } from './sklad/graph.js';

const LICHNI_MICROSOFT = '9188040d-6c67-4c5b-b112-36a304b66dad'; // outlook.com, hotmail.com и подобни
const b64url = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const DOSTAVCHITSI = {
  google: {
    otidi: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
    klient: (env) => env.GOOGLE_TAYNA && env.GOOGLE_KLIENT,
    dokazhi: (env) => ({ client_secret: env.GOOGLE_TAYNA }),
    lice: (c) => ({ veren: ['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) && Boolean(c.sub), klyuch: `google|${c.sub}`, dokazan: c.email_verified === true }),
  },
  microsoft: {
    otidi: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    klient: (env) => env.MS_KLYUCH && env.MS_SERTIFIKAT && env.MS_KLIENT,
    dokazhi: async (env, kade) => ({ client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer', client_assertion: await podpis({ klient: env.MS_KLIENT, klyuch: env.MS_KLYUCH, sertifikat: env.MS_SERTIFIKAT }, kade) }),
    // Чужда организация може да впише всякакъв имейл на свой човек. Без доказателство се потвърждава с връзка по имейл.
    lice: (c) => ({ veren: /^[0-9a-f-]{36}$/.test(c.tid ?? '') && c.iss === `https://login.microsoftonline.com/${c.tid}/v2.0` && Boolean(c.oid ?? c.sub), klyuch: `microsoft|${c.tid}|${c.oid ?? c.sub}`, dokazan: c.tid === LICHNI_MICROSOFT || [true, 1, '1', 'true'].includes(c.xms_edov) }),
  },
};
export const vklyucheni = (env) => Object.fromEntries(Object.entries(DOSTAVCHITSI).map(([k, d]) => [k, Boolean(d.klient(env))]));
const obratno = (url, d) => `${url.origin}/api/oauth/${d}/obratno`;

/** `zapomni` пази каквото трябва за връщането и връща `state`. */
export async function nachalo(env, url, dostavchik, zapomni) {
  const d = Object.hasOwn(DOSTAVCHITSI, dostavchik) && DOSTAVCHITSI[dostavchik], klient = d && d.klient(env);
  if (!klient) return null;
  const nonce = crypto.randomUUID(), tayna = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = await zapomni({ dostavchik, nonce, tayna });
  const x = new URL(d.otidi);
  x.search = new URLSearchParams({
    client_id: klient, redirect_uri: obratno(url, dostavchik), response_type: 'code', scope: 'openid email profile', state, nonce, prompt: 'select_account',
    code_challenge_method: 'S256', code_challenge: b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tayna))),
  });
  return { kam: x.href, state };
}

/** Кой е влязъл: { klyuch, imeyl, ime, dokazan } или null. */
export async function kray(env, url, dostavchik, zapomneno) {
  const d = Object.hasOwn(DOSTAVCHITSI, dostavchik) && DOSTAVCHITSI[dostavchik], klient = d && d.klient(env), code = url.searchParams.get('code');
  if (!klient || !code || zapomneno?.dostavchik !== dostavchik) return null;
  const r = await fetch(d.token, { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: klient, redirect_uri: obratno(url, dostavchik), code_verifier: zapomneno.tayna, ...(await d.dokazhi(env, d.token)) }) });
  const x = await r.json().catch(() => ({}));
  if (!r.ok || !x.id_token) { console.error(`Влизане с ${dostavchik}: ${r.status} ${x.error ?? ''}`); return null; }
  const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (z) => z.charCodeAt(0))));
  const { veren, klyuch, dokazan } = d.lice(c), imeyl = String(c.email ?? '').trim().toLowerCase();
  if (!veren || c.aud !== klient || c.nonce !== zapomneno.nonce || !(c.exp * 1000 > Date.now()) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(imeyl)) { console.error(`Влизане с ${dostavchik}: отговорът не е приет`); return null; }
  return { klyuch, imeyl, ime: String(c.name ?? '').slice(0, 120), dokazan };
}
