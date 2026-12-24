// Примерен вход, същият като в касата. Хората, телефоните и номерата са измислени.
import { OBEKTI } from '../../kasa/src/primer.js';
import { danniZaObshtinata } from './organi.js';

const VNOSKA = 20000; // месечно за фонд „Ремонт и обновяване“ в примера на касата
const PLOSHT = { m1: 92.4, 1: 66.7, 2: 53.2, 3: 34.6, 4: 66.7, 5: 53.2, 6: 61.9, 7: 66.7, 8: 53.2, 9: 61.9, 10: 66.7, 11: 74.2, 12: 69.8 };

export function primer() {
  const chovek = (id, ime, poshta) => ({ id, ime, imeyl: `${poshta}@example.com` });
  const hora = [
    chovek('u1', 'Мария Примерова Тестова', 'maria'), chovek('u2', 'Иван Образцов Пробен', 'ivan'),
    chovek('u3', 'Елена Скицова Пробна', 'elena'), chovek('u4', 'Петър Чернов Опитен', 'petar'),
    chovek('u5', 'Анна Макетова Образна', 'anna'), chovek('u6', 'Георги Шаблонов Примерен', 'georgi'),
  ];
  const v = (id, potrebitel, obekt, ot, rolya = 'sobstvenik') => ({ id, potrebitel, rolya, obekt, ot, do: null });
  const ch = (u, telefon, oshte = {}) => ({ ime: hora[u - 1].ime, telefon, imeyl: hora[u - 1].imeyl, predsedatel: false, pokazhiImeyl: true, potrebitel: `u${u}`, ...oshte });
  const izbor = { sabranie: '2025-02-10', ot: '2025-02-10', do: '2027-02-10', predstaveni: 71.5, za: 64.2, protokol: 'Протокол 1 от 10.02.2025 г.', registar: '' };
  const danni = (oshte) => ({
    povod: 'pridobivane', rolya: 'sobstvenik', prednaznachenie: 'жилище', ot: '2019-05-20', zhivee: true, sasobstvenitsi: [],
    domakinstvo: [], otsastvie: [], prava: '', obitateli: [], zhivotni: [], deca: 0, ...oshte,
  });
  const s = {
    es: { ime: 'Примерен вход', adres: 'гр. Примерград, ул. „Примерна“ 1, вх. А', identifikator: '00000.1234.567.1' },
    obekti: OBEKTI.map(({ id, ime, etazh, idealni }, i) => ({ id, ime, etazh, idealni, plosht: PLOSHT[id], prednaznachenie: id === 'm1' ? 'магазин' : 'жилище', identifikator: i < 9 ? `00000.1234.567.1.${i + 1}` : '', iztochnik: '' })),
    hora,
    vrazki: [
      v('v1', 'u1', '3', '2019-05-20'), v('v2', 'u1', '10', '2026-12-15'), v('v3', 'u2', '7', '2012-03-01'),
      v('v4', 'u3', '1', '2015-09-10'), v('v5', 'u4', '8', '2026-12-12', 'polzvatel'), v('v6', 'u5', '4', '2016-04-04'), v('v7', 'u6', '9', '2018-11-02'),
    ],
    izbori: [
      { id: 'izbor-1', organ: 'upravlenie', vid: 'savet', ...izbor, chlenove: [ch(2, '+359 00 000 0001', { predsedatel: true }), ch(5, '+359 00 000 0002'), { ime: 'Стоян Примеров Макетов', telefon: '+359 00 000 0003', imeyl: 'stoyan@example.com', predsedatel: false, pokazhiImeyl: true, potrebitel: null }] },
      { id: 'izbor-2', organ: 'kontrol', vid: 'kontrolyor', ...izbor, chlenove: [ch(3, '+359 00 000 0004', { pokazhiImeyl: false })] },
      { id: 'izbor-3', organ: 'kasier', vid: 'kasier', ...izbor, do: null, chlenove: [ch(6, '+359 00 000 0005')] },
    ],
    obshtina: [],
    deklaratsii: [
      { id: 1, vrazka: 'v1', obekt: '3', podal: 'u1', data: '2026-03-02', st: 'vpisana', vpisanaNa: '2026-03-04', vpisal: 'u2', danni: danni({ plosht: 34.6, idealni: 4215, podatel: { vid: 'chovek', ime: hora[0].ime, eik: '' }, imeyl: hora[0].imeyl, domakinstvo: [{ ime: 'Никола Примеров Тестов' }, { ime: 'Ива Примерова Тестова' }], deca: 1 }) },
      { id: 2, vrazka: 'v5', obekt: '8', podal: 'u4', data: '2026-12-22', st: 'podadena', danni: danni({ rolya: 'polzvatel', plosht: 53.2, idealni: 6480, ot: '2026-12-12', podatel: { vid: 'chovek', ime: hora[3].ime, eik: '' }, imeyl: hora[3].imeyl, domakinstvo: [{ ime: 'Лили Чернова Опитна' }], prava: 'Плаща таксите за поддържане.', zhivotni: [{ vid: 'куче', broy: 1, pasport: 'ПРИМЕР-001' }] }) },
    ],
    dnevnik: [],
  };
  const d = danniZaObshtinata(s, VNOSKA);
  s.obshtina = [
    { stapka: 'podadeno', data: '2025-02-24', nomer: 'ПРИМЕР-15', belezhka: '', danni: d },
    { stapka: 'vpisano', data: '2025-03-06', nomer: 'ПРИМЕР-00001', belezhka: '', danni: d },
  ];
  return s;
}
