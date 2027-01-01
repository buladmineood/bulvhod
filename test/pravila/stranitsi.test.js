// Публичните страници: вътрешните връзки водят някъде, файловете ги има и нищо не се тегли от чужд сървър.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { MREZHI, vrazki } from '../../public/obshto/mrezhi.js';

const P = new URL('../../public/', import.meta.url), cheti = (f) => readFileSync(new URL(f, P), 'utf8');
const STRANITSI = ['index.html', 'demo/index.html', 'usloviya/index.html', 'poveritelnost/index.html', 'dogovor/index.html', '404.html'];

test('котвите към началната страница съществуват', () => {
  const nachalna = cheti('index.html');
  for (const s of STRANITSI) for (const [, id] of cheti(s).matchAll(/href="\/#([^"]+)"/g)) assert.ok(nachalna.includes(`id="${id}"`), `${s} сочи /#${id}`);
});
test('стиловете, скриптовете и снимките са в проекта', () => {
  for (const s of STRANITSI) for (const [, a] of cheti(s).matchAll(/<(?:script|img|link rel="stylesheet")[^>]*?(?:src|href)="([^"]+)"/g)) {
    assert.ok(a.startsWith('/'), `${s} тегли ${a}`);
    assert.ok(existsSync(new URL(a.slice(1), P)), `${s}: няма ${a}`);
  }
});
test('социална мрежа без адрес не става връзка', () => {
  for (const m of MREZHI) assert.ok(m.adres === '' || m.adres.startsWith('https://'), m.ime);
  assert.match(vrazki([{ ...MREZHI[0], adres: 'https://primer.bg/' }]), /^<a href="https:\/\/primer\.bg\/" rel="noopener">.*Facebook<\/a>$/);
});
