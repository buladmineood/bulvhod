// Внася сградите със самостоятелни обекти от отворените данни на АГКК (https://kais.cadastre.bg/bg/OpenData).
//   node kadastar/vnesi.js --kam https://www.bulvhod.eu --samo 03616,68134    само тези населени места, по ЕКАТТЕ
//   node kadastar/vnesi.js --kam https://www.bulvhod.eu                       всички градове, първо областните
//   node kadastar/vnesi.js --kam https://www.bulvhod.eu --vsichki             и селата
// Може да се спре и пусне пак: внесеното от същата дата се прескача. Ключът е ADMIN_KLYUCH в .dev.vars.
// Заявките към КАИС са една по една и с почивка, защото порталът спира бързите.
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { sgradi } from './obrabotka.js';

const KAIS = 'https://kais.cadastre.bg/bg/OpenData', TUK = new URL('./danni/', import.meta.url), POCHIVKA = 2500, PARTIDA = 900_000;
const arg = (ime) => { const i = process.argv.indexOf(`--${ime}`); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const kam = arg('kam')?.replace(/\/$/, ''), samo = arg('samo')?.split(','), vsichki = process.argv.includes('--vsichki');
if (!/^https?:\/\//.test(kam ?? '')) throw new Error('Посочете --kam, например https://www.bulvhod.eu');
const klyuch = /^ADMIN_KLYUCH="?([^"\r\n]+)/m.exec(fs.readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8'))?.[1];
if (!klyuch) throw new Error('Няма ADMIN_KLYUCH в .dev.vars.');
fs.mkdirSync(TUK, { recursive: true });
const pochini = (ms) => new Promise((r) => setTimeout(r, ms));
const chetiJson = (f, inache) => { try { return JSON.parse(fs.readFileSync(new URL(f, TUK), 'utf8')); } catch { return inache; } };
const pishiJson = (f, x) => fs.writeFileSync(new URL(f, TUK), JSON.stringify(x));

// ---- КАИС
let sesiya;
async function kais(pat, nastroyki = {}) {
  for (let opit = 0; ; opit++) {
    await pochini(POCHIVKA);
    try {
      if (!sesiya) {
        const r = await fetch(KAIS), t = await r.text(), token = /__RequestVerificationToken[^>]*value="([^"]*)"/.exec(t)?.[1];
        if (!r.ok || !token) throw new Error(`страницата отговори с ${r.status}`);
        sesiya = { cookie: r.headers.getSetCookie().map((x) => x.split(';')[0]).join('; '), 'x-csrf-token': token, 'x-requested-with': 'XMLHttpRequest' };
        await pochini(POCHIVKA);
      }
      const r = await fetch(`${KAIS}/${pat}`, { ...nastroyki, headers: sesiya });
      if (!r.ok) throw new Error(`отговор ${r.status}`);
      return r;
    } catch (g) {
      if (opit === 4) throw new Error(`КАИС, ${pat.slice(0, 60)}: ${g.message}`);
      sesiya = null;
      console.log(`  КАИС: ${g.message}. Изчаква ${opit + 1} мин.`);
      await pochini(60_000 * (opit + 1));
    }
  }
}
const papka = async (target) => (await kais('Read', { method: 'POST', body: new URLSearchParams({ target }) })).json();
/** Всички населени места: { ekatte, ime, obshtina, grad, papki }. София е разделена на папки по райони. */
async function spisak() {
  const star = chetiJson('spisak.json', null);
  if (star && Date.now() - star.ot < 30 * 86_400_000) return star.mesta;
  const mesta = {};
  for (const obl of await papka('')) for (const obsht of await papka(obl.Path)) {
    for (const n of await papka(obsht.Path)) {
      const m = /^(\S+)\s+(.+?)\s*\((\d{5})\)/.exec(n.Name);
      if (!m) continue;
      const x = (mesta[m[3]] ??= { ekatte: m[3], ime: `${m[1]} ${m[2]}`, obshtina: obsht.Name.replace(/^община /, ''), oblast: obl.Name, grad: m[1] === 'гр.', papki: [] });
      x.papki.push(n.Path);
    }
    process.stdout.write(`\rСписък: ${Object.keys(mesta).length} населени места`);
  }
  console.log();
  pishiJson('spisak.json', { ot: Date.now(), mesta: Object.values(mesta) });
  return Object.values(mesta);
}

// ---- БулВход
async function prati(telo) {
  for (let opit = 0; ; opit++) {
    const r = await fetch(`${kam}/api/admin/kadastar`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${klyuch}` }, body: JSON.stringify(telo) }).catch((g) => ({ status: 0, text: async () => g.message }));
    if (r.ok) return r.json();
    const t = (await r.text()).slice(0, 200);
    if (opit === 4 || (r.status >= 400 && r.status < 500 && r.status !== 429)) throw new Error(`БулВход: ${r.status} ${t}`);
    await pochini(3000 * (opit + 1));
  }
}
async function vnesi(x) {
  const faylove = [], imeVneseno = `vneseno-${new URL(kam).hostname}.json`;
  for (const p of x.papki) {
    const f = await papka(p), sos = f.find((y) => y.Name === 'самостоятелни обекти'), sgr = f.find((y) => y.Name === 'сгради');
    if (sos && sgr) faylove.push([sos, sgr]);
  }
  if (!faylove.length) return 'няма самостоятелни обекти';
  const data = faylove.flat().map((f) => f.Modified.slice(0, 10)).sort()[0], vneseno = chetiJson(imeVneseno, {});
  if (vneseno[x.ekatte] === data) return 'вече е внесено';
  const rez = new Map();
  for (const [i, dvoyka] of faylove.entries()) {
    const pat = [];
    for (const [j, f] of dvoyka.entries()) {
      const lok = new URL(`${x.ekatte}-${i}-${j}.zip`, TUK);
      await pipeline(Readable.fromWeb((await kais(`Download?path=${encodeURIComponent(f.Path)}`)).body), fs.createWriteStream(lok));
      pat.push(lok);
    }
    for (const [id, s] of await sgradi(...pat)) rez.set(id, s);
    for (const lok of pat) fs.rmSync(lok);
  }
  if (!rez.size) return 'няма сгради с поне два обекта';
  const seans = crypto.randomUUID(), red = [...rez.values()].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })), sreda = (k) => red.map((s) => s[k]).sort((a, b) => a - b)[red.length >> 1];
  let redove = [], golemina = 0, partida = 0;
  const izprati = async () => { if (redove.length) await prati({ ekatte: x.ekatte, seans, partida: partida++, redove }); redove = []; golemina = 0; };
  for (const s of red) {
    const n = JSON.stringify(s).length;
    if (golemina + n > PARTIDA) await izprati();
    redove.push(s); golemina += n;
  }
  await izprati();
  await prati({ ekatte: x.ekatte, seans, broy: red.length, ime: x.ime, obshtina: x.obshtina, kam: data, lat: sreda('lat'), lng: sreda('lng') });
  const { sgradi: proba } = await prati({ ekatte: x.ekatte, seans, q: red[0].id });
  if (proba[0]?.id !== red[0].id) throw new Error('внесено е, но търсенето не намира първата сграда');
  pishiJson(imeVneseno, { ...chetiJson(imeVneseno, {}), [x.ekatte]: data });
  return `${red.length} сгради, ${red.reduce((a, s) => a + s.obekti.length, 0)} обекта`;
}

const oblasten = (x) => (x.oblast.replace(/^област /, '').replace(' (столица)', '') === x.ime.replace(/^гр\. /, '') ? 0 : 1);
const mesta = (await spisak()).filter((x) => (samo ? samo.includes(x.ekatte) : vsichki || x.grad)).sort((a, b) => oblasten(a) - oblasten(b) || a.ime.localeCompare(b.ime, 'bg'));
let neuspeshni = 0;
for (const [i, x] of mesta.entries()) {
  try { console.log(`${i + 1}/${mesta.length} ${x.ime}: ${await vnesi(x)}`); }
  catch (g) { neuspeshni++; console.log(`${i + 1}/${mesta.length} ${x.ime}: НЕ Е ВНЕСЕНО. ${g.message}`); if (neuspeshni >= 5) throw new Error('Пет населени места не са внесени. Спира.'); }
}
console.log(neuspeshni ? `Готово, без ${neuspeshni}.` : 'Готово.');
process.exitCode = neuspeshni ? 1 : 0;
