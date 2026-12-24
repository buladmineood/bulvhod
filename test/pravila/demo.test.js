// Демонстрацията върви в браузъра. Тук минават трите показвания, все едно човекът само натиска „Напред“.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const zapazeno = new Map();
let demo;
before(async () => {
  globalThis.sessionStorage = { getItem: (k) => zapazeno.get(k) ?? null, setItem: (k, v) => zapazeno.set(k, v) };
  globalThis.location = { search: '?demo=domoupravitel' };
  demo = await import('../../public/obshto/demo.js');
});

test('Трите показвания минават докрай и всяка стъпка оставя записа си', () => {
  for (const [ime, p] of Object.entries(demo.POKAZVANIYA)) {
    demo.zapochni(ime);
    for (const st of p.stapki) {
      assert.ok(Object.hasOwn(demo.ROLI, st.r) && /^(portal|kasa)#/.test(st.e) && st.t().length > 20, `${ime}: ${st.e}`);
      st.ako?.();
    }
    if (ime === 'taksi') assert.ok(demo.dnevnik().some((z) => JSON.stringify(z).includes('2027-01')), 'януари не е начислен');
  }
});

test('Ролята вижда само своето и сървър няма', async () => {
  const az = await demo.otgovori('az');
  assert.equal(az.vhodove[0].kasa, 'domoupravitel');
  await assert.rejects(demo.otgovori('kadastar/sgradi'), (g) => g.status === 404);
  const prazen = await demo.otgovori('v/primer/otnachalo', {});
  assert.deepEqual(prazen, { ok: true });
  assert.equal((await demo.otgovori('v/primer/zayavki')).zayavki.length, 1);
});
