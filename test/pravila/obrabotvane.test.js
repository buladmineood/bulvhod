import test from 'node:test';
import assert from 'node:assert/strict';
import { primer } from '../../public/portal/src/primer.js';
import { primer as primerKasa } from '../../public/kasa/src/primer.js';
import { primer as primerModuli } from '../../public/portal/src/moduli/primer.js';
import { vavVhoda } from '../../src/obrabotvane.js';

test('в справката влиза само каквото засяга човека, без отговорите му в анкети', () => {
  const portal = primer(), kasa = primerKasa(), { moduli } = primerModuli(portal, kasa), r = vavVhoda({ portal, kasa, moduli }, 'maria@example.com');
  assert.equal(vavVhoda({ portal, kasa, moduli }, 'nyama@example.com'), null);
  assert.ok(r.danni.redove.some(([k]) => k === 'Квитанции'));
  assert.ok(r.zapisi.some((z) => z.kakvo.startsWith('Плащане')), 'плащанията за обекта ѝ');
  assert.ok(r.zapisi.some((z) => z.kakvo.startsWith('Сигнал: Не свети')));
  const obekti = new Set(portal.vrazki.filter((v) => v.potrebitel === 'u1').map((v) => portal.obekti.find((o) => o.id === v.obekt).ime));
  for (const z of r.zapisi) for (const o of portal.obekti) if (z.kakvo.endsWith(`, ${o.ime}`)) assert.ok(obekti.has(o.ime), z.kakvo);
  assert.ok(r.zapisi.every((z) => z.koga && z.koy && z.kakvo && !/undefined|null/.test(z.kakvo)));
});
