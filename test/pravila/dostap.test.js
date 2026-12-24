import test from 'node:test';
import assert from 'node:assert/strict';
import { spisak, pokritie, sastoyanieNaDostapa } from '../../public/portal/src/dostap.js';

const DNES = '2027-01-10', SEGA = Date.parse('2027-01-10T10:00:00Z'), DEN = 86_400_000;
const v = (id, potrebitel, rolya, obekt, ot, do_ = null, oshte = {}) => ({ id, potrebitel, rolya, obekt, ot, do: do_, ...oshte });
const S = {
  obekti: [{ id: 'a1', ime: 'Ап. 1' }, { id: 'a2', ime: 'Ап. 2' }, { id: 'a3', ime: 'Ап. 3' }],
  hora: [{ id: 'u1', ime: 'Борис', imeyl: '1' }, { id: 'u2', ime: 'Анна', imeyl: '2' }, { id: 'u3', ime: 'Вяра', imeyl: '3' }, { id: 'u4', ime: 'Гого', imeyl: '4' }],
  vrazki: [v('v1', 'u1', 'sobstvenik', 'a1', '2026-01-01'), v('v2', 'u2', 'sobstvenik', 'a2', '2026-01-01'), v('v3', 'u3', 'polzvatel', 'a2', '2026-01-01', '2026-12-01'), v('v4', 'u4', 'sobstvenik', 'a3', '2027-02-01'), v('v5', 'u2', 'pomoshtnik', null, '2027-01-01', '2027-03-31', { prava: ['kasa'] })],
  izbori: [{ organ: 'upravlenie', vid: 'upravitel', ot: '2026-01-01', do: '2028-01-01', chlenove: [{ potrebitel: 'u1', predsedatel: true }] }],
};
const P = { u1: { profil: true, posledno: SEGA }, u2: { profil: false, pokana: SEGA + DEN }, u3: { profil: true }, u4: { profil: true } };

test('списъкът подрежда управлението първо и спрените последни, с истинските роли', () => {
  const r = spisak(S, P, DNES, SEGA);
  assert.deepEqual(r.map((x) => [x.ime, x.roli.join('+'), x.obekti.join(), x.dostap.st]), [
    ['Борис', 'Домоуправител+Собственик', 'Ап. 1', 'aktiven'], ['Анна', 'Помощник+Собственик', 'Ап. 2', 'pokanen'],
    ['Гого', 'Собственик', 'Ап. 3', 'predstoi'], ['Вяра', 'Бивш ползвател', 'Ап. 2', 'spryan']]);
  assert.deepEqual(r[1].grupi, ['vsichki', 'upravlenie', 'sobstvenitsi', 'chakat']);
  assert.equal(r[1].vrazka, 'v2'); // поканата е за обекта, не за помощта
});

test('обект има достъп само чрез активен профил с връзка, която е в сила днес', () => {
  assert.deepEqual(pokritie(S, P, DNES), { s: 1, ot: 3 });
  assert.deepEqual(pokritie(S, P, '2027-02-01'), { s: 2, ot: 3 });
});

test('поканата е действаща, изтекла или я няма', () => {
  const st = (p) => sastoyanieNaDostapa(S, 'u2', p, DNES, SEGA).st;
  assert.deepEqual([st({ pokana: SEGA + 1 }), st({ pokana: SEGA - 1 }), st({ pokana: null }), st(undefined)], ['pokanen', 'iztekla', 'nepokanen', 'nyama']);
});
