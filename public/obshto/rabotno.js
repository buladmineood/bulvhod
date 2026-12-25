// Работното време на екипа: делнични дни от 8 до 18 ч. по българско време, без официалните празници.
import { pochiven, tochno, mig, denOtSedmitsata } from '../portal/src/moduli/obshto.js';
import { plyusDni } from '../portal/src/srokove.js';

export const OT = 8, DO = 18, CHASOVE_ZA_OTGOVOR = 8;
const chas = (h) => `T${String(h).padStart(2, '0')}:00`, CHAS = 3_600_000;
export const rabotim = (ms) => { const t = tochno(ms), h = Number(t.slice(11, 13)); return !pochiven(t.slice(0, 10)) && h >= OT && h < DO; };
/** Първият работен миг в този момент или след него. */
export function sledvashtRaboten(ms) {
  if (rabotim(ms)) return ms;
  const t = tochno(ms);
  let d = t.slice(0, 10);
  if (pochiven(d) || Number(t.slice(11, 13)) >= OT) do d = plyusDni(d, 1); while (pochiven(d));
  return mig(`${d}${chas(OT)}`);
}
/** Кога изтичат `chasove` работни часа след `ms`. */
export function srok(ms, chasove = CHASOVE_ZA_OTGOVOR) {
  let ostava = chasove * CHAS, x = sledvashtRaboten(ms);
  for (;;) {
    const kray = mig(`${tochno(x).slice(0, 10)}${chas(DO)}`);
    if (x + ostava <= kray) return x + ostava;
    ostava -= kray - x;
    x = sledvashtRaboten(kray);
  }
}
/** Работните милисекунди между два мига. */
export function rabotni(ot, do_) {
  let s = 0;
  for (let x = sledvashtRaboten(ot); x < do_;) { const kray = Math.min(do_, mig(`${tochno(x).slice(0, 10)}${chas(DO)}`)); s += kray - x; x = sledvashtRaboten(mig(`${tochno(x).slice(0, 10)}${chas(DO)}`)); }
  return s;
}
const DNI = ['понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота', 'неделя'];
export const imeDen = (d) => DNI[denOtSedmitsata(d)];
