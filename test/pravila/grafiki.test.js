import test from 'node:test';
import assert from 'node:assert/strict';
import { sazday, sastoyanie } from '../../public/kasa/src/dnevnik.js';
import { primer } from '../../public/kasa/src/primer.js';
import { pokazhiChas } from '../../public/kasa/src/dati.js';

globalThis.document ??= { addEventListener() {} };
globalThis.addEventListener ??= () => {};
const { vrah, poVid, koloni } = await import('../../public/obshto/grafiki.js');

test('целта на фонда я пише само домоуправителят и тя не движи пари', () => {
  const d = primer(), k = { tip: 'tsel', ime: ' Смяна на вратата ', suma: 300000 };
  assert.throws(() => sazday(d, k, { rolya: 'kasier', koy: 'К' }), /само: домоуправител/);
  assert.throws(() => sazday(d, { ...k, ime: '' }, { rolya: 'domoupravitel', koy: 'Д' }), /за какво/);
  const sled = [...d, sazday(d, k, { rolya: 'domoupravitel', koy: 'Д' })];
  assert.deepEqual(sastoyanie(sled).tsel, { ime: 'Смяна на вратата', suma: 300000 });
  assert.deepEqual(sastoyanie(sled).dvizheniya, sastoyanie(d).dvizheniya);
  assert.equal(sastoyanie([...sled, sazday(sled, { tip: 'tsel', suma: 0 }, { rolya: 'domoupravitel', koy: 'Д' })]).tsel, null);
});

test('скалата винаги побира най-високата колона', () => {
  for (const x of [1, 99, 43000, 50000, 50001, 1234567]) assert.ok(vrah(x) >= x && vrah(x) <= x * 2.5, String(x));
  assert.equal(vrah(0), 10000);
  const t = koloni([{ period: '2026-12', a: 0, b: 0 }], ['Начислено', 'Събрано']).t;
  assert.ok(!/NaN|Infinity|undefined/.test(t));
});

test('разходите по вид се събират, а след петия остават накуп', () => {
  const r = 'абвгдежз'.split('').map((vid, i) => ({ vid, suma: (i + 1) * 100 })), imena = Object.fromEntries(r.map((x) => [x.vid, `Разходи за ${x.vid}`]));
  const p = poVid([...r, { vid: 'а', suma: 5000 }], imena);
  assert.deepEqual(p[0], ['А', 5100]);
  assert.equal(p.length, 6);
  assert.equal(p.reduce((s, [, x]) => s + x, 0), 3600 + 5000);
});

test('часът на връзката е по българско време', () => {
  assert.equal(pokazhiChas(Date.parse('2026-12-25T17:40:00Z')), '25.12.2026 г., 19:40 ч.');
  assert.equal(pokazhiChas(Date.parse('2026-07-01T21:05:00Z')), '02.07.2026 г., 00:05 ч.');
});
