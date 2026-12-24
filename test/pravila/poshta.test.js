import { test } from 'node:test';
import assert from 'node:assert/strict';
import { primer as primerKasa } from '../../public/kasa/src/primer.js';
import { sastoyanie, sazday, dalzhi } from '../../public/kasa/src/dnevnik.js';
import { primer as primerPortal } from '../../public/portal/src/primer.js';
import { broyPoshta, pismaZaDalg, pismoKvitantsiya } from '../../public/portal/src/poshta.js';
import { sbor } from '../../public/kasa/src/pari.js';

const DNES = '2026-12-24', s = primerPortal(), dnevnik = primerKasa(), k = sastoyanie(dnevnik);

test('Писмото е едно на човек, само с неговите обекти и с верните суми', () => {
  const r = pismaZaDalg(s, k, {}, DNES), maria = r.hora.find((x) => x.imeyl === 'maria@example.com');
  assert.equal(new Set(r.hora.map((x) => x.imeyl)).size, r.hora.length);
  assert.ok(maria.obekti.every((o) => ['3', '10'].includes(o.id)));
  for (const c of r.hora) for (const o of c.obekti) assert.equal(o.suma, sbor(dalzhi(k, o.id), (x) => x.ostatak));
  assert.match(r.kasier.ime, /Георги/);
  assert.ok(r.bezImeyl.length > 0, 'обектите без достъп се казват');
});

test('Платен обект, спрян достъп и минал достъп не получават писмо', () => {
  const platen = s.obekti.find((o) => !dalzhi(k, o.id).length);
  assert.deepEqual(pismaZaDalg(s, k, { obekt: platen.id }, DNES).hora, []);
  const spryan = { ...s, vrazki: s.vrazki.map((x) => (x.obekt === '3' ? { ...x, spryan: true } : x.obekt === '10' ? { ...x, do: '2026-12-20' } : x)) };
  assert.ok(!pismaZaDalg(spryan, k, {}, DNES).hora.some((x) => x.imeyl === 'maria@example.com'));
  assert.equal(broyPoshta(spryan, DNES)['3'], 0);
  assert.equal(broyPoshta(s, DNES)['3'], 1);
});

test('Дневното напомняне е само за скорошен минал падеж', () => {
  const na = (den, ot) => pismaZaDalg(s, k, { prosrocheni: true, ot }, den).hora.length;
  assert.equal(na('2026-12-15', '2026-12-08'), 0); // в самия ден на падежа още не е просрочено
  assert.ok(na('2026-12-16', '2026-12-09') > 0);
  assert.equal(na('2026-12-30', '2026-12-23'), 0);
});

test('Квитанцията отива до хората с достъп до обекта', () => {
  const p = k.plashtaniya.find((x) => ['3', '10', '7', '9'].includes(x.obekt)), r = pismoKvitantsiya(s, k, p.nomer, DNES);
  assert.equal(sbor(r.redove, (x) => x.suma), r.suma);
  assert.ok(r.hora.length > 0);
  assert.equal(pismoKvitantsiya(s, k, 9999, DNES), null);
});

test('Само домоуправителят включва напомнянията', () => {
  const sega = new Date('2026-12-24T10:00:00Z');
  assert.throws(() => sazday(dnevnik, { tip: 'napomnyaniya', vkl: true }, { rolya: 'kasier', koy: 'К', sega }), /само/);
  const z = sazday(dnevnik, { tip: 'napomnyaniya', vkl: true }, { rolya: 'domoupravitel', koy: 'Д', sega });
  assert.equal(sastoyanie([...dnevnik, z]).napomnyaniya, true);
  assert.throws(() => sazday([...dnevnik, z], { tip: 'napomnyaniya', vkl: true }, { rolya: 'domoupravitel', koy: 'Д', sega }), /вече/);
});
