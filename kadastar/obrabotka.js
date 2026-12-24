// Отворените данни на АГКК (shapefile в zip) се превръщат в сгради със самостоятелни обекти.
// Файловете за собствеността не се ползват. Големите градове са няколко гигабайта, затова всичко се чете на части.
import fs from 'node:fs';
import { createInflateRaw } from 'node:zlib';

// ---- zip: само това, което дава КАИС
export function vZip(pat) {
  const fd = fs.openSync(pat, 'r');
  try {
    const { size } = fs.fstatSync(fd), kray = Buffer.alloc(Math.min(size, 66_000));
    fs.readSync(fd, kray, 0, kray.length, size - kray.length);
    const k = kray.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
    if (k < 0) throw new Error(`${pat}: не е цял zip.`);
    const dir = Buffer.alloc(kray.readUInt32LE(k + 12));
    fs.readSync(fd, dir, 0, dir.length, kray.readUInt32LE(k + 16));
    const rez = {};
    for (let o = 0; o + 46 <= dir.length && dir.readUInt32LE(o) === 0x02014b50;) {
      const ime = dir.readUInt16LE(o + 28), oshte = dir.readUInt16LE(o + 30), kom = dir.readUInt16LE(o + 32);
      const vid = /\.(\w+)$/.exec(dir.toString('latin1', o + 46, o + 46 + ime))?.[1].toLowerCase(), glava = Buffer.alloc(30), ot = dir.readUInt32LE(o + 42);
      fs.readSync(fd, glava, 0, 30, ot);
      if (vid) rez[vid] = { nachin: dir.readUInt16LE(o + 10), ot: ot + 30 + glava.readUInt16LE(26) + glava.readUInt16LE(28) };
      o += 46 + ime + oshte + kom;
    }
    return rez;
  } finally { fs.closeSync(fd); }
}
async function* chasti(pat, vid) {
  const f = vZip(pat)[vid];
  if (!f || f.nachin !== 8) throw new Error(`${pat}: няма ${vid} файл в очаквания вид.`);
  const vhod = fs.createReadStream(pat, { start: f.ot, highWaterMark: 1 << 20 }), izhod = createInflateRaw({ chunkSize: 1 << 20 });
  vhod.on('error', (g) => izhod.destroy(g));
  vhod.pipe(izhod);
  try { yield* izhod; } finally { vhod.destroy(); }
}
/** Чете точно по n байта от поредица парчета. */
function chetets(potok) {
  let b = Buffer.alloc(0), o = 0;
  return async (n, mozheKray = false) => {
    if (b.length - o < n) {
      const parcheta = [b.subarray(o)];
      let ima = b.length - o;
      while (ima < n) {
        const { value, done } = await potok.next();
        if (done) { if (mozheKray) return null; throw new Error('Файлът свършва по-рано.'); }
        parcheta.push(value); ima += value.length;
      }
      b = Buffer.concat(parcheta); o = 0;
    }
    return b.subarray(o, (o += n));
  };
}
/** Редовете от таблицата, само с исканите полета. */
export async function* dbf(pat, iskani) {
  const vzemi = chetets(chasti(pat, 'dbf')), g = Buffer.from(await vzemi(32));
  const n = g.readUInt32LE(4), red = g.readUInt16LE(10), opis = Buffer.from(await vzemi(g.readUInt16LE(8) - 32)), poleta = [];
  for (let o = 0, m = 1; opis[o] !== 13; o += 32) {
    const ime = opis.toString('latin1', o, o + 11).replace(/\0.*/s, '');
    if (iskani.includes(ime)) poleta.push([ime, m, m + opis[o + 16]]);
    m += opis[o + 16];
  }
  const lipsva = iskani.filter((x) => !poleta.some(([p]) => p === x));
  if (lipsva.length) throw new Error(`${pat}: липсват полета ${lipsva.join(', ')}. АГКК може да е сменила формата.`);
  for (let i = 0; i < n; i++) {
    const r = await vzemi(red), x = {};
    for (const [ime, a, b] of poleta) x[ime] = r.toString('utf8', a, b).trim();
    yield x;
  }
}
/** Контурите по реда на записите в таблицата. */
export async function* shp(pat) {
  const vzemi = chetets(chasti(pat, 'shp'));
  await vzemi(100);
  for (;;) {
    const g = await vzemi(8, true);
    if (!g) return;
    const b = await vzemi(g.readInt32BE(4) * 2);
    if (b.readInt32LE(0) !== 5) { yield []; continue; }
    const chastiBroy = b.readInt32LE(36), tochki = b.readInt32LE(40), nachalo = 44 + 4 * chastiBroy, rez = [];
    for (let i = 0; i < chastiBroy; i++) {
      const ot = b.readInt32LE(44 + 4 * i), do_ = i + 1 < chastiBroy ? b.readInt32LE(48 + 4 * i) : tochki, prasten = [];
      for (let j = ot; j < do_ - 1; j++) prasten.push([b.readDoubleLE(nachalo + 16 * j), b.readDoubleLE(nachalo + 16 * j + 8)]); // последната точка повтаря първата
      rez.push(prasten);
    }
    yield rez;
  }
}

// ---- от БГС2005 (Ламбертова конусна проекция, GRS80) към ширина и дължина
const R = Math.PI / 180, A = 6378137, F = 1 / 298.257222101, E = Math.sqrt(F * (2 - F));
const mm = (f) => Math.cos(f) / Math.sqrt(1 - (E * Math.sin(f)) ** 2);
const tt = (f) => Math.tan(Math.PI / 4 - f / 2) / ((1 - E * Math.sin(f)) / (1 + E * Math.sin(f))) ** (E / 2);
const F1 = 42 * R, F2 = (43 + 1 / 3) * R, N = Math.log(mm(F1) / mm(F2)) / Math.log(tt(F1) / tt(F2)), FF = mm(F1) / (N * tt(F1) ** N), R0 = A * FF * tt(42.6678756833 * R) ** N;
export function kamGradusi([x, y]) {
  const dx = x - 500000, dy = R0 - (y - 4725824.3591), t = (Math.hypot(dx, dy) / (A * FF)) ** (1 / N);
  let f = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 6; i++) f = Math.PI / 2 - 2 * Math.atan(t * ((1 - E * Math.sin(f)) / (1 + E * Math.sin(f))) ** (E / 2));
  return [f / R, 25.5 + Math.atan2(dx, dy) / N / R].map((v) => Math.round(v * 1e6) / 1e6);
}

// ---- думите
const chista = (t) => t.replace(/\s+/g, ' ').trim();
/** „ул. ВАСИЛ САВЧЕВ“ става „ул. Васил Савчев“. Римските числа остават. */
export const chetimo = (t) => chista(t).replace(/[А-ЯЁ]{2,}/g, (d) => d[0] + d.slice(1).toLowerCase());
const LATINSKI = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', X: 'Х' };
export const buvka = (t) => chista(t).toUpperCase().replace(/[ABEKMHOPCTX]/g, (x) => LATINSKI[x]);
export const zaTarsene = (t) => ` ${t.toLowerCase().replace(/№/g, ' ').replace(/[„“"'.,()]/g, ' ').replace(/\s+/g, ' ').trim()} `;
const VIDOVE = { 500: ['Ап.', 'жилище'], 510: ['Ателие', 'ателие'], 530: ['Гараж', 'гараж'], 550: ['Магазин', 'търговски обект'], 650: ['Офис', 'офис'], 660: ['Офис', 'офис'], 670: ['Склад', 'склад'] };

/**
 * Един обект: [номер в сградата, име, етаж, площ, предназначение, вход, площта по контура ли е].
 * Когато в регистъра няма площ по документ, е дадена площта на контура и това е отбелязано.
 */
export function obektOt(x) {
  const [duma, vid] = VIDOVE[x.appcode] ?? ['Обект', x.apptype.toLowerCase()];
  const nomer = chista(x.appnum), poDokument = Number(x.apparea) > 0, etazh = /^-?\d+/.exec(x.flrnum)?.[0] ?? '';
  // Без номер на апартамент има само пореден номер в кадастъра. Той не е номерът на вратата.
  return [Number(x.cadapp), nomer ? `${duma} ${nomer}` : `${duma === 'Ап.' ? 'Обект' : duma} ${x.cadapp}`, etazh === '' ? '' : Number(etazh), Math.round((poDokument ? Number(x.apparea) : Number(x.AREA)) * 100) / 100, vid, buvka(x.entrance), poDokument ? 0 : 1];
}

const ZA_OBEKT = ['AREA', 'apparea', 'appcode', 'appnum', 'apptype', 'blocknum', 'cadapp', 'cadnum', 'entrance', 'flrnum', 'quarname', 'strename', 'strnum'];
/** Сградите с поне два самостоятелни обекта. Връща Map по идентификатор. */
export async function sgradi(sos, sgr) {
  const vsichki = new Map();
  for await (const x of dbf(sos, ZA_OBEKT)) {
    const id = x.cadnum.slice(0, x.cadnum.lastIndexOf('.'));
    let s = vsichki.get(id);
    if (!s) vsichki.set(id, (s = { id, obekti: [], adresi: new Set() }));
    s.obekti.push(obektOt(x));
    if (s.adresi.size < 8) s.adresi.add(chista(`${x.quarname} ${x.blocknum && `бл. ${x.blocknum}`} ${x.strename} ${x.strnum}`));
  }
  for (const [id, s] of vsichki) if (s.obekti.length < 2) vsichki.delete(id);
  const redove = new Map();
  let i = 0;
  for await (const x of dbf(sgr, ['cadnum', 'flrcount', 'functype', 'immaddr'])) {
    const s = vsichki.get(x.cadnum);
    if (s) { redove.set(i, s); Object.assign(s, { adres: chetimo(x.immaddr).replace(/№\s*/g, '№ '), etazhi: Number(x.flrcount) || 0, vid: x.functype }); }
    i++;
  }
  i = 0;
  for await (const prasteni of shp(sgr)) {
    const s = redove.get(i++);
    if (!s || !prasteni.length) continue;
    s.kontur = prasteni.map((p) => p.map(kamGradusi));
    const [p] = s.kontur;
    s.lat = p.reduce((a, t) => a + t[0], 0) / p.length;
    s.lng = p.reduce((a, t) => a + t[1], 0) / p.length;
  }
  for (const [id, s] of vsichki) {
    if (!s.kontur) { vsichki.delete(id); continue; } // обекти в сграда, която я няма в картата
    s.obekti.sort((a, b) => a[0] - b[0]);
    const imena = new Map();
    for (const o of s.obekti) { const k = `${o[5]}|${o[1]}`; if (imena.has(k)) o[1] += ` (об. ${o[0]})`; imena.set(k, 1); }
    s.vhodove = [...new Set(s.obekti.map((o) => o[5]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bg', { numeric: true }));
    s.tarsene = zaTarsene(`${[...s.adresi].join(' ')} ${s.adres} ${id}`);
    delete s.adresi;
  }
  return vsichki;
}
