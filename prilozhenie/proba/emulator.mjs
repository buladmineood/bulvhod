// Отваря сглобения файл в емулатор и минава през примерния вход. Снимките остават в папката ekrani.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as chakay } from 'node:timers/promises';

const APP = 'eu.bulvhod.app', [apk] = process.argv.slice(2);
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 50_000_000 }), sh = (...a) => adb('shell', ...a).toString();
mkdirSync('ekrani', { recursive: true });
let n = 0, zle = 0;
const snimka = (ime) => writeFileSync(`ekrani/${String(++n).padStart(2, '0')}-${ime}.png`, adb('exec-out', 'screencap', '-p'));
const darvo = () => { try { sh('uiautomator', 'dump', '/sdcard/d.xml'); return sh('cat', '/sdcard/d.xml'); } catch { return ''; } };
const chisto = (t) => t.replaceAll('&quot;', '"').replaceAll('&#10;', '\n').replaceAll('&amp;', '&').replaceAll('&#160;', ' ').replaceAll('\u00a0', ' ');
/** Елементът с този текст или описание, последният отгоре надолу. */
function nameri(t) {
  const r = [...darvo().matchAll(/<node [^>]*>/g)].map(([x]) => ({ t: chisto(/ text="([^"]*)"/.exec(x)[1]), o: chisto(/content-desc="([^"]*)"/.exec(x)[1]), b: /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(x).slice(1).map(Number) }));
  return r.findLast((x) => x.t === t || x.o === t) ?? r.findLast((x) => x.t.startsWith(t) || x.o.startsWith(t));
}
/** Прозорец на самия Android върху приложението: „Wait“ го маха. Спряло наше приложение се хваща от дневника накрая. */
function sistemen() { const x = nameri('Wait'); if (x) sh('input', 'tap', String((x.b[0] + x.b[2]) >> 1), String((x.b[1] + x.b[3]) >> 1)); }
async function vizh(t, sek = 20) { for (const kray = Date.now() + sek * 1000; Date.now() < kray; await chakay(500)) { const x = nameri(t); if (x) return x; sistemen(); } throw new Error(`Няма „${t}“ на екрана`); }
async function natisni(t) { const { b } = await vizh(t); sh('input', 'tap', String((b[0] + b[2]) >> 1), String((b[1] + b[3]) >> 1)); await chakay(900); }
async function stapka(ime, f) { try { await f(); console.log('ok ', ime); } catch (g) { zle++; console.log('ZLE', ime, g.message); } snimka(ime); }
const nadolu = async () => { sh('input', 'swipe', '540', '1700', '540', '600', '300'); await chakay(700); };
const nazad = async () => { sh('input', 'keyevent', '4'); await chakay(800); };

sh('settings', 'put', 'global', 'hide_error_dialogs', '1'); // бавният емулатор показва „isn't responding“ за собствения си начален екран
adb('install', '-r', apk);
adb('logcat', '-c');
await stapka('vhod', async () => { sh('monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1'); await vizh('Влезте в БулВход', 60); });
await stapka('primer', async () => { await nadolu(); await natisni('Отворете примерния вход'); await vizh('Касиер'); });
await stapka('kasier', async () => { await natisni('Касиер'); await vizh('Чака Вас'); });
await stapka('kasa', async () => { await natisni('Пари'); await vizh('Приемете плащане'); });
await stapka('plashtane', async () => { await natisni('Приемете плащане'); await natisni('Ап. 3'); await vizh('Плащане от Ап. 3'); });
await stapka('kvitantsiya', async () => { await natisni('Приемете 2'); await vizh('Квитанция №'); });
await stapka('skaner', async () => { await nazad(); await nazad(); await natisni('Начало'); await nadolu(); await natisni('Сканирайте стикер'); await chakay(2500); });
await stapka('skaner-kamera', async () => { await natisni('While using the app'); await vizh('Насочете камерата'); });
await stapka('signal', async () => { await nazad(); await natisni('Сигнали'); await natisni('Подайте сигнал'); await natisni('Асансьор'); await natisni('Не тръгва'); await natisni('Изпратете сигнала'); await vizh('Сигналът е'); });
await stapka('kalendar', async () => { await natisni('Календар'); await vizh('Януари 2027 г.'); });
await stapka('tamen', async () => { sh('cmd', 'uimode', 'night', 'yes'); await chakay(2500); await natisni('Начало'); });
await stapka('izhod', async () => { await natisni('Още'); await natisni('Излезте от примера'); await vizh('Влезте в БулВход', 40); });
await stapka('nov-profil', async () => { await natisni('Нов профил или забравена парола'); await vizh('Вашият имейл'); });
await stapka('google', async () => { await nazad(); await natisni('Продължете с Google'); await chakay(9000); });
await stapka('ot-google', async () => { for (let i = 0; i < 4 && !nameri('Влезте в БулВход'); i++) await nazad(); await vizh('Влезте в БулВход'); });
// Истинският сървър: грешна парола за адрес, който не съществува. Показва, че мрежата и бисквитките работят.
await stapka('parola', async () => { await natisni('Имейл'); sh('input', 'text', 'proba@example.com'); await natisni('Парола'); sh('input', 'text', 'nevyarnaparola1'); sh('input', 'keyevent', '66'); await vizh('Имейлът или паролата', 30); });
const d = adb('logcat', '-d', '-s', 'AndroidRuntime:E', 'ReactNativeJS:V').toString();
writeFileSync('ekrani/dnevnik.txt', d);
console.log(d.split('\n').slice(-30).join('\n'));
if (/FATAL EXCEPTION/.test(d) || /ANR in eu\.bulvhod\.app/.test(adb('logcat', '-d', '-s', 'ActivityManager:E').toString())) { console.log('Приложението е спряло.'); zle++; }
process.exit(zle ? 1 : 0);
