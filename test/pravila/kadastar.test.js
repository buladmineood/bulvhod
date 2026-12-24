import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { buvka, chetimo, kamGradusi, obektOt, sgradi } from '../../kadastar/obrabotka.js';

// Малки файлове в същия вид като на КАИС, с измислени адреси.
function dbf(redove) {
  const poleta = Object.keys(redove[0]), W = 60, n = 1 + W * poleta.length, g = Buffer.alloc(32 + 32 * poleta.length + 1);
  g.writeUInt32LE(redove.length, 4); g.writeUInt16LE(g.length, 8); g.writeUInt16LE(n, 10);
  poleta.forEach((p, i) => { g.write(p, 32 + 32 * i, 'latin1'); g[32 + 32 * i + 16] = W; });
  g[g.length - 1] = 13;
  return Buffer.concat([g, ...redove.map((r) => { const b = Buffer.alloc(n, 32); poleta.forEach((p, i) => b.write(String(r[p]), 1 + W * i, 'utf8')); return b; })]);
}
function shp(konturi) {
  return Buffer.concat([Buffer.alloc(100), ...konturi.map((k, i) => {
    const t = [...k, k[0]], b = Buffer.alloc(8 + 48 + 16 * t.length);
    b.writeInt32BE(i + 1, 0); b.writeInt32BE((b.length - 8) / 2, 4); b.writeInt32LE(5, 8); b.writeInt32LE(1, 44); b.writeInt32LE(t.length, 48);
    t.forEach(([x, y], j) => { b.writeDoubleLE(x, 56 + 16 * j); b.writeDoubleLE(y, 64 + 16 * j); });
    return b;
  })]);
}
function zip(pat, faylove) {
  const chasti = [], dir = []; let ot = 0;
  for (const [ime, sadarzhanie] of Object.entries(faylove)) {
    const d = deflateRawSync(sadarzhanie), i = Buffer.from(ime), g = Buffer.alloc(30), c = Buffer.alloc(46);
    g.writeUInt32LE(0x04034b50, 0); g.writeUInt16LE(8, 8); g.writeUInt16LE(i.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(i.length, 28); c.writeUInt32LE(ot, 42);
    chasti.push(g, i, d); dir.push(c, i); ot += 30 + i.length + d.length;
  }
  const d = Buffer.concat(dir), k = Buffer.alloc(22);
  k.writeUInt32LE(0x06054b50, 0); k.writeUInt32LE(d.length, 12); k.writeUInt32LE(ot, 16);
  fs.writeFileSync(pat, Buffer.concat([...chasti, d, k]));
  return pat;
}
const ob = (cadnum, x = {}) => ({ AREA: '61.237', apparea: '0.000', appcode: '500', appnum: '', apptype: 'Жилище, апартамент', blocknum: '', cadapp: cadnum.split('.').at(-1), cadnum, entrance: '', flrnum: '2', quarname: '', strename: 'ул. ПРИМЕРНА', strnum: '5', ...x });

test('от файловете на КАИС излизат сгради с входове, обекти и контур', async () => {
  const papka = fs.mkdtempSync(path.join(os.tmpdir(), 'kad-')), S = '00000.1.2.';
  const kv = (x) => [[x, 4725824.3591], [x, 4725844.3591], [x + 10, 4725844.3591], [x + 10, 4725824.3591]];
  try {
    const sos = zip(path.join(papka, 'a.zip'), { 'обекти.dbf': dbf([
      ob(`${S}1.2`, { appnum: '2', entrance: 'A', apparea: '58.40' }), ob(`${S}1.1`, { appnum: '1', entrance: 'А' }), ob(`${S}1.3`, { appnum: '1', entrance: 'Б' }), ob(`${S}1.4`, { appcode: '530', flrnum: '-1' }), ob(`${S}1.5`, { appnum: '1', entrance: 'Б' }),
      ob(`${S}2.1`), // един обект: не е етажна собственост
    ]) });
    const sgr = zip(path.join(papka, 'b.zip'), {
      'сгради.dbf': dbf([`${S}2`, `${S}1`].map((cadnum) => ({ cadnum, flrcount: '3', functype: 'Жилищна сграда', immaddr: 'гр. Примерград, ул. ПРИМЕРНА №5' }))),
      'сгради.shp': shp([kv(500100), kv(500000)]),
    });
    const rez = await sgradi(sos, sgr);
    assert.deepEqual([...rez.keys()], [`${S}1`]);
    const s = rez.get(`${S}1`);
    assert.equal(s.adres, 'гр. Примерград, ул. Примерна № 5');
    assert.deepEqual(s.vhodove, ['А', 'Б']); // латинското A е същият вход
    assert.deepEqual(s.obekti, [[1, 'Ап. 1', 2, 61.24, 'жилище', 'А', 1], [2, 'Ап. 2', 2, 58.4, 'жилище', 'А', 0], [3, 'Ап. 1', 2, 61.24, 'жилище', 'Б', 1], [4, 'Гараж 4', -1, 61.24, 'гараж', '', 1], [5, 'Ап. 1 (об. 5)', 2, 61.24, 'жилище', 'Б', 1]]);
    assert.equal(s.kontur[0].length, 4);
    assert.ok(Math.abs(s.lat - 42.667966) < 1e-5 && Math.abs(s.lng - 25.500061) < 1e-5);
    assert.match(s.tarsene, / ул примерна 5 /);
  } finally { fs.rmSync(papka, { recursive: true }); }
});

test('координати, думи и номера', () => {
  assert.deepEqual(kamGradusi([500000, 4725824.3591]), [42.667876, 25.5]);
  assert.equal(chetimo('бул. СЪЕДИНЕНИЕ  №24'), 'бул. Съединение №24');
  assert.equal(buvka(' b '), 'В');
  assert.equal(obektOt(ob('00000.1.2.1.7'))[1], 'Обект 7'); // номерът в кадастъра не е номер на апартамент
});
