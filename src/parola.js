// Паролите се пазят само като отпечатък от scrypt. Смятането е тежко нарочно, затова е в отделни обекти
// и не бави входа на останалите.
import { DurableObject } from 'cloudflare:workers';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

const N = 2 ** 15, R = 8, P = 3, DALZHINA = 32; // 32 МБ памет, препоръка на OWASP
const smetni = (parola, sol) => scryptSync(parola.normalize('NFKC'), sol, DALZHINA, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
const NIKOY = `scrypt$${N}$${R}$${P}$${'00'.repeat(16)}$${'00'.repeat(DALZHINA)}`;

export class Parolnik extends DurableObject {
  otpechatak(parola) {
    const sol = randomBytes(16);
    return ['scrypt', N, R, P, sol.toString('hex'), smetni(parola, sol).toString('hex')].join('$');
  }
  /** Без записана парола смята също толкова, за да не личи по времето кой има профил. */
  proveri(parola, zapisana) {
    const [, , , , sol, h] = (zapisana ?? NIKOY).split('$');
    return timingSafeEqual(smetni(parola, Buffer.from(sol, 'hex')), Buffer.from(h, 'hex')) && Boolean(zapisana);
  }
}
