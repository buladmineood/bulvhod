// Примерните модули: измислени хора, фирми и суми, към същия вход като в касата и портала.
import { sazday, okolo } from './dnevnik.js';
import { mig } from './obshto.js';
import { sastoyanie } from '../../../kasa/src/dnevnik.js';

export function primer(portal, kasaDnevnik) {
  const kasa = sastoyanie(kasaDnevnik), d = [], tayni = {};
  const ime = (id) => portal.hora.find((x) => x.id === id)?.ime ?? 'БулВход';
  const pravi = (koga, koy, tip, k = {}, oshte = {}) => {
    const sega = new Date(mig(koga)), c = okolo({ portal, kasa, p: { id: koy, ime: ime(koy) }, dnes: koga.slice(0, 10), sega, tayni });
    const { zapis, taen } = sazday(d, { tip, ...k }, { ...c, ...oshte }, sega);
    d.push(zapis);
    if (taen) (tayni[taen.anketa] ??= [])[taen.otgovor] = (tayni[taen.anketa][taen.otgovor] ?? 0) + 1;
    return zapis;
  };
  const D = (koga, tip, k) => pravi(koga, 'u2', tip, k);

  // ---- контрагенти, договори, поддръжка
  D('2026-10-05T10:00', 'kontragent_nov', { ime: 'Лифт Пример ООД', deynost: 'Асансьор', litse: 'Дежурен техник', telefon: '+359 00 000 0101', imeyl: 'lift@example.com', iban: '' });
  D('2026-10-05T10:05', 'kontragent_nov', { ime: 'Чист вход Пример ЕООД', deynost: 'Почистване', telefon: '+359 00 000 0102', imeyl: 'chist@example.com' });
  D('2026-10-05T10:10', 'kontragent_nov', { ime: 'Енергоснабдяване Пример', deynost: 'Електричество' });
  D('2026-10-05T10:15', 'kontragent_nov', { ime: 'Покриви Пример ЕООД', deynost: 'Ремонт на покриви', telefon: '+359 00 000 0103', imeyl: 'pokrivi@example.com' });
  D('2026-10-05T10:20', 'dogovor_nov', { kontragent: 1, predmet: 'Абонаментна поддръжка на асансьора', nomer: '12/2025', ot: '2025-02-01', do: '2027-02-01', mesechno: 5200, reshenie: 'Протокол 1 от 10.02.2025 г., т. 4' });
  D('2026-10-05T10:25', 'dogovor_nov', { kontragent: 2, predmet: 'Почистване на стълбището', nomer: '8/2025', ot: '2025-03-01', mesechno: 9000, reshenie: 'Протокол 1 от 10.02.2025 г., т. 5' });
  D('2026-10-05T10:30', 'povtaryasht_nov', { kontragent: 2, vid: 'II.1', den: 20, suma: 9000 });
  D('2026-10-05T10:31', 'povtaryasht_nov', { kontragent: 1, vid: 'II.2', den: 20, suma: 5200 });
  D('2026-10-05T10:32', 'povtaryasht_nov', { kontragent: 3, vid: 'II.3', den: 16 });
  D('2026-10-06T09:00', 'saorazhenie_novo', { ime: 'Асансьор, годишен технически преглед', kontragent: 1, naMesetsi: 12, sledvashta: '2027-01-20' });
  D('2026-10-06T09:05', 'saorazhenie_novo', { ime: 'Пожарогасители', izpalnitel: 'Пожарна безопасност Пример', naMesetsi: 12, sledvashta: '2026-12-10' });
  D('2026-10-06T09:10', 'saorazhenie_novo', { ime: 'Покрив и улуци, оглед', kontragent: 4, naMesetsi: 6, sledvashta: '2026-11-15' });
  D('2026-11-14T12:00', 'proverka_zapishi', { id: 3, data: '2026-11-14', protokol: '21', belezhka: 'Почистени улуци, сменени 6 керемиди.' });

  // ---- наеми и общо помещение
  D('2026-10-30T11:00', 'naem_nov', { vid: 'reklama', predmet: 'Рекламно пано на калкана', koy: 'firma', naematel: 'Реклама Пример АД', eik: '000000000', naem: 6000, den: 25, ot: '2026-11-01', do: '2027-10-31', fond: 'poddrazhka', reshenie: 'Протокол 2 от 05.11.2025 г., т. 2', prenaem: 'zabranen' });
  D('2026-10-30T11:20', 'naem_nov', { vid: 'pomeshtenie', predmet: 'Помещение в сутерена', plosht: '24 кв. м', koy: 'chovek', naematel: 'Калин Примеров Наемов', telefon: '+359 00 000 0104', naem: 12000, den: 5, ot: '2026-06-01', do: '2028-05-31', fond: 'remont', reshenie: 'Протокол 1 от 10.02.2025 г., т. 7', garantsiya: 24000, prenaem: 'saglasie', platenDo: '2026-12' });
  D('2026-11-20T10:00', 'naem_preotdaden', { id: 2, koy: 'Ателие Пример ЕООД', chast: 'Предната стая, 10 кв. м', ot: '2026-12-01', do: '2027-11-30', saglasie: '2026-11-19' });
  D('2026-11-02T10:00', 'zala_nova', { ime: 'Общо помещение, партер', tsenaVhod: 300, otvoreno: '09:00', zatvoreno: '22:00', pravila: 'Помещението се оставя почистено. След 22:00 ч. се пази тишина.', reshenie: 'Протокол 2 от 05.11.2025 г., т. 3', fond: 'poddrazhka' });

  // ---- сигнали и места със стикер
  D('2026-10-06T10:00', 'myasto_novo', { ime: 'Асансьор', kontragent: 1, chesti: ['Не тръгва', 'Спира между етажите', 'Не свети'] });
  D('2026-10-06T10:01', 'myasto_novo', { ime: 'Входна врата', chesti: ['Не се заключва', 'Домофонът не работи'] });
  D('2026-10-06T10:02', 'myasto_novo', { ime: 'Мазе', chesti: ['Теч', 'Не свети'] });
  pravi('2026-12-08T19:20', 'u1', 'signal_nov', { vid: 'povreda', kade: 'Стълбище, етаж 2', zaglavie: 'Не свети лампата на етаж 2', opisanie: 'Лампата на площадката на втория етаж не свети от вчера.', vidim: true });
  D('2026-12-09T09:00', 'signal_vazlozhi', { id: 1, srok: '2026-12-11' });
  D('2026-12-10T18:00', 'signal_reshen', { id: 1, tekst: 'Лампата е сменена.' });
  pravi('2026-12-20T20:10', 'u3', 'signal_nov', { myasto: 1, zaglavie: 'Асансьорът спира между етажите', opisanie: 'Два пъти днес спря между третия и четвъртия етаж.', vidim: true });
  pravi('2026-12-20T20:40', 'u1', 'signal_iaz', { id: 2 });
  D('2026-12-21T09:15', 'signal_vazlozhi', { id: 2, kontragent: 1, srok: '2026-12-30', pismo: true });
  pravi('2026-12-22T21:05', 'u1', 'signal_nov', { vid: 'oplakvane', kade: 'Етаж 4', zaglavie: 'Шум след 23:00 ч.', opisanie: 'Няколко вечери поред има силна музика след 23:00 ч.' });

  // ---- анкети
  D('2026-12-01T10:00', 'anketa_nova', { vapros: 'Кога да е почистването на мазето?', otgovori: ['Събота сутрин', 'Неделя сутрин', 'Делничен ден след 18:00 ч.'], pravo: 'obekt', data: '2026-12-10', chas: '20:00', vizhda: 'kray', otkrivane: true });
  for (const [u, za, otgovor] of [['u1', '3', 0], ['u3', '1', 0], ['u5', '4', 1], ['u6', '9', 0], ['u2', '7', 2]]) pravi('2026-12-03T18:00', u, 'anketa_glas', { id: 1, za, otgovor });
  pravi('2026-12-10T21:00', 'sistema', 'anketa_rezultat', { id: 1 }, { sistema: true });
  D('2026-12-21T10:00', 'anketa_nova', { vapros: 'Какъв цвят да е боята за стълбището?', podrobno: 'Цената е една и съща. Боядисването е през март.', otgovori: ['Светлосиво', 'Крем', 'Бяло'], pravo: 'obekt', data: '2027-01-12', chas: '20:00', vizhda: 'glas', otkrivane: true, den: true, kray: true });
  pravi('2026-12-21T19:00', 'u3', 'anketa_glas', { id: 2, za: '1', otgovor: 1 });
  pravi('2026-12-22T19:00', 'u6', 'anketa_glas', { id: 2, za: '9', otgovor: 0 });

  // ---- оферти, събития, общо събрание
  D('2026-12-10T10:00', 'sravnenie_novo', { zaglavie: 'Ремонт на покрива', deynosti: ['Сваляне на старата изолация', 'Два пласта нова мушама', 'Нови обшивки и улуци', 'Извозване на отпадъците'] });
  for (const [ot, suma, garantsiya, srok, avans, ima] of [['Покриви Пример ЕООД', 684000, 10, 14, 30, [1, 1, 1, 1]], ['Изолации Образец ООД', 612000, 5, 10, 50, [1, 1, 0, 0]], ['Строй Макет ЕООД', 731000, 12, 21, 20, [1, 1, 1, 1]]]) D('2026-12-18T10:00', 'oferta_nova', { sravnenie: 1, ot, suma, garantsiya, srok, avans, ima });
  D('2026-12-19T10:00', 'sravnenie_pokazhi', { id: 1, vidimo: true });
  D('2026-12-22T09:00', 'sabitie_novo', { vid: 'spirane', zaglavie: 'Спиране на топлата вода', data: '2027-01-08', ot: '09:00', do: '16:00', podrobno: 'Ремонт на щранга в мазето.', vednaga: true, predi_den: true });
  D('2026-12-22T09:10', 'sabitie_novo', { vid: 'pochistvane', zaglavie: 'Почистване на мазето', data: '2027-01-16', ot: '10:00', do: '12:00' });
  D('2026-12-22T12:00', 'sabranie_novo', { data: '2027-01-19', chas: '19:00', myasto: 'Партерът на входа', imeyl: 'upravlenie@example.com', tochki: [
    { vid: 'remont', zaglavie: 'Ремонт на покрива', reshenie: 'Приема офертата за ремонт на покрива и плащане от фонда за ремонт и обновяване.' },
    { vid: 'obiknoveno', zaglavie: 'Бюджет за 2027 г.', reshenie: 'Приема месечен бюджет за поддържане от 240,00 €.' },
    { vid: 'izbor', zaglavie: 'Избор на управителен съвет', reshenie: 'Избира управителен съвет с мандат две години.' },
  ] });

  // ---- писма и молби
  D('2026-12-14T10:00', 'dok_nov', { posoka: 'vh', otnosno: 'Писмо от общината за снегопочистването', ot: 'Община Примерград', chuzhd: 'ПРИМЕР-204', srok: '2027-01-10', tekst: 'Искат данни кой почиства тротоара пред входа.' });
  pravi('2026-12-22T09:30', 'u1', 'dok_iskane', { obekt: '10' });
  return { moduli: d, tayni };
}
