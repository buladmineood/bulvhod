// Органите на етажната собственост: избор, мандат и вписване в общината.
// Източник: ЗУЕС (изм. ДВ, бр. 49 от 17 юни 2025 г.) от сайта на МРРБ, прочетен на 24 декември 2026 г.
import { iska, tekst, imeyl } from './greshka.js';
import { plyusDni, plyusMesetsi, dniMezhdu } from './srokove.js';
import { validnaData, pokazhiData } from '../../kasa/src/dati.js';

export const ORGANI = { upravlenie: 'Управление', kontrol: 'Контрол', kasier: 'Касиер' };
export const VIDOVE = {
  upravlenie: { savet: 'Управителен съвет', upravitel: 'Управител', profesionalen: 'Професионален управител' },
  kontrol: { savet: 'Контролен съвет', kontrolyor: 'Контрольор' },
  kasier: { kasier: 'Касиер' },
};
export const imeOrgan = (i) => VIDOVE[i.organ][i.vid];
export const dlazhnost = (i, ch) => (i.vid === 'savet' ? (ch.predsedatel ? 'Председател' : 'Член') : imeOrgan(i));

export const posledenIzbor = (s, organ) => s.izbori.filter((i) => i.organ === organ).at(-1) ?? null;
const MAKS_MESETSI = 24; // чл. 19, ал. 2 и 8; чл. 24, ал. 1
export const nayKasenKray = (ot) => plyusMesetsi(ot, MAKS_MESETSI);

const ednoLitse = (a, b) => (a.potrebitel && a.potrebitel === b.potrebitel) || a.ime.toLowerCase() === b.ime.toLowerCase();

function chlen(x, organ) {
  const imeylat = imeyl(x.imeyl, organ === 'upravlenie', `Въведете имейл на ${x.ime || 'всеки член'}. За управлението той се вписва в регистъра (чл. 47е, ал. 1).`);
  const telefon = tekst(x.telefon, `Въведете телефон на ${x.ime || 'всеки член'}.`);
  iska(/^\+?[\d\s()/-]{6,20}$/.test(telefon), 'Телефонът съдържа само цифри, интервали и „+“.');
  return {
    ime: tekst(x.ime, 'Въведете трите имена на всеки член.'), telefon, imeyl: imeylat, predsedatel: Boolean(x.predsedatel),
    // Имейлите на управлението са в публичния регистър. За контрол и касиер законът не го иска, затова решава човекът.
    pokazhiImeyl: organ === 'upravlenie' || Boolean(x.pokazhiImeyl), potrebitel: x.potrebitel || null,
  };
}

/** Проверява нов избор. Процентите са от всички идеални части. */
export function noviyatIzbor(s, k, dnes) {
  const { organ, vid } = k;
  iska(ORGANI[organ], 'Изберете орган.');
  iska(VIDOVE[organ][vid], 'Изберете вид на органа.');
  iska(validnaData(k.sabranie) && k.sabranie <= dnes, 'Въведете датата на общото събрание. Тя не може да е в бъдещето.');
  iska(validnaData(k.ot) && k.ot >= k.sabranie, 'Мандатът започва от деня на събранието или по-късно.');
  if (organ === 'kasier' && !k.do) k.do = null; // законът не определя мандат за касиера
  else {
    iska(validnaData(k.do) && k.do > k.ot, 'Въведете края на мандата.');
    iska(k.do <= nayKasenKray(k.ot), `Мандатът е най-много две години: до ${pokazhiData(nayKasenKray(k.ot))}`);
  }
  const predishen = posledenIzbor(s, organ);
  iska(!predishen || k.sabranie >= predishen.sabranie, 'Има записан по-нов избор за този орган.');

  const chlenove = k.chlenove.map((x) => chlen(x, organ));
  if (vid === 'savet') {
    iska(chlenove.length >= 3 && chlenove.length % 2 === 1, 'Съветът е от нечетен брой членове, поне трима (чл. 19, ал. 3 и чл. 24, ал. 2).');
    iska(chlenove.filter((x) => x.predsedatel).length === 1, 'Изберете един председател.');
  } else {
    iska(chlenove.length === 1, 'Тук се вписва един човек или една фирма.');
    chlenove[0].predsedatel = false;
  }
  iska(chlenove.every((x, i) => !chlenove.slice(0, i).some((y) => ednoLitse(x, y))), 'Един човек е въведен два пъти.');
  if (organ !== 'upravlenie') iska(k.nesvarzani, 'Потвърдете, че няма роднинска връзка с управлението и контрола (чл. 24, ал. 7).');
  for (const drug of Object.keys(ORGANI)) {
    if (drug === organ) continue;
    const zaet = posledenIzbor(s, drug)?.chlenove.find((y) => chlenove.some((x) => ednoLitse(x, y)));
    iska(!zaet, `${zaet?.ime} вече е в „${ORGANI[drug]}“. Един човек не може да е и на двете места (чл. 24, ал. 7).`);
  }

  const predstaveni = Number(k.predstaveni), za = Number(k.za);
  iska(predstaveni > 0 && predstaveni <= 100 && za >= 0 && za <= predstaveni, 'Проверете процентите: гласувалите „за“ не може да са повече от представените.');
  if (organ === 'upravlenie') iska(za > 50, 'За управлението трябват повече от 50% от всички идеални части (чл. 17, ал. 2, т. 7).');
  else iska(za > predstaveni / 2, 'Трябват повече от половината от представените идеални части (чл. 17, ал. 3).');

  return {
    id: `izbor-${s.izbori.length + 1}`, organ, vid, chlenove, sabranie: k.sabranie, ot: k.ot, do: k.do, predstaveni, za,
    protokol: tekst(k.protokol, 'Въведете номера на протокола. Копие от него се подава в общината.'),
    registar: vid === 'profesionalen' ? tekst(k.registar, 'Въведете номера от регистъра на професионалните управители (чл. 47а, ал. 1, т. 1).') : '',
  };
}

/** Докъде е мандатът и какво трябва да се направи. */
export function mandat(i, dnes) {
  if (!i.do) return { st: 'deystva', tekst: 'Без краен срок. Законът не определя мандат за касиера.' };
  const ostavat = dniMezhdu(dnes, i.do);
  if (ostavat < 0) {
    const kakvo = i.organ === 'upravlenie'
      ? 'Работи до избора на нов управителен съвет или управител (чл. 21, ал. 2). Свикайте общо събрание.'
      : 'Свикайте общо събрание за нов избор.';
    return { st: 'iztekal', ostavat, tekst: `Мандатът изтече на ${pokazhiData(i.do)} ${kakvo}` };
  }
  if (ostavat > 60) return { st: 'deystva', ostavat, tekst: `Мандат до ${pokazhiData(i.do)}` };
  if (i.organ === 'upravlenie') return { st: 'skoro', ostavat, srok: plyusDni(i.do, -7), tekst: `Мандатът изтича на ${pokazhiData(i.do)} Свикайте събрание за избор най-късно на ${pokazhiData(plyusDni(i.do, -7))} (чл. 23, ал. 1, т. 12а).` };
  if (i.organ === 'kontrol') return { st: 'skoro', ostavat, srok: plyusMesetsi(i.do, -1), tekst: `Мандатът изтича на ${pokazhiData(i.do)} Писменият доклад пред събранието е в месеца преди това, от ${pokazhiData(plyusMesetsi(i.do, -1))} (чл. 24, ал. 9).` };
  return { st: 'skoro', ostavat, tekst: `Мандатът изтича на ${pokazhiData(i.do)}` };
}

/** Точно това, което чл. 47е, ал. 1 иска за регистъра. Нищо повече. */
export function danniZaObshtinata(s, vnoska) {
  return {
    adres: s.es.adres, identifikator: s.es.identifikator, obekti: s.obekti.length, vnoska,
    organi: Object.keys(ORGANI).map((o) => posledenIzbor(s, o)).filter(Boolean).map((i) => ({
      organ: imeOrgan(i), protokol: i.protokol, sabranie: i.sabranie, ot: i.ot, do: i.do, registar: i.registar,
      chlenove: i.chlenove.map((ch) => ({ ime: ch.ime, dlazhnost: dlazhnost(i, ch), telefon: ch.telefon, ...(i.organ === 'upravlenie' && { imeyl: ch.imeyl }) })),
    })),
  };
}

export const STAPKI = { podadeno: 'Подадено уведомление', ukazanie: 'Указание за поправка', vpisano: 'Вписано', otkaz: 'Отказ' };
const SLED = { nyama: ['podadeno'], podadeno: ['ukazanie', 'vpisano', 'otkaz'], ukazanie: ['podadeno', 'otkaz'], vpisano: ['podadeno'], otkaz: ['podadeno'] };
export const vazmozhniStapki = (s) => SLED[s.obshtina.at(-1)?.stapka ?? 'nyama'];

export function novaStapka(s, k, dnes, vnoska) {
  const posledna = s.obshtina.at(-1);
  iska(vazmozhniStapki(s).includes(k.stapka), 'Тази стъпка не следва от предишната.');
  iska(validnaData(k.data) && k.data <= dnes && (!posledna || k.data >= posledna.data), 'Проверете датата. Тя не може да е в бъдещето или преди предишната стъпка.');
  const z = { stapka: k.stapka, data: k.data, nomer: String(k.nomer ?? '').trim(), belezhka: String(k.belezhka ?? '').trim() };
  if (k.stapka === 'podadeno') {
    iska(posledenIzbor(s, 'upravlenie'), 'Първо запишете избора на управителен съвет или управител.');
    iska(s.es.identifikator, 'Въведете идентификатора на сградата. Той се вписва в регистъра.');
    tekst(z.nomer, 'Въведете входящия номер от общината.');
    z.danni = danniZaObshtinata(s, vnoska);
  } else z.danni = posledna.danni;
  if (k.stapka === 'vpisano') tekst(z.nomer, 'Въведете идентификационния код на етажната собственост, определен от общината (чл. 47е, ал. 4).');
  if (['ukazanie', 'otkaz'].includes(k.stapka)) tekst(z.belezhka, 'Напишете какво пише в писмото на общината.');
  return z;
}

/** Състоянието на вписването и следващият срок. */
export function vpisvane(s, vnoska) {
  const p = s.obshtina.at(-1);
  const izbor = posledenIzbor(s, 'upravlenie');
  if (!p) return { st: 'nyama', tekst: izbor ? `Още не е подадено уведомление до общината. Подайте го до ${pokazhiData(plyusMesetsi(izbor.sabranie, 1))}` : 'Първо запишете избора на управление.' };
  if (JSON.stringify(p.danni) !== JSON.stringify(danniZaObshtinata(s, vnoska))) return { st: 'promyana', tekst: 'Данните са променени след последното уведомление. Подайте ново до общината (чл. 23, ал. 1, т. 7).' };
  if (p.stapka === 'podadeno') return { st: 'chaka', srok: plyusDni(p.data, 14), tekst: `Подадено с вх. № ${p.nomer} на ${pokazhiData(p.data)} Общината въвежда данните за 14 дни, до ${pokazhiData(plyusDni(p.data, 14))}` };
  if (p.stapka === 'ukazanie') return { st: 'ukazanie', srok: plyusDni(p.data, 14), tekst: `Общината иска поправка: ${p.belezhka} Срокът е 14 дни, до ${pokazhiData(plyusDni(p.data, 14))} (чл. 47е, ал. 3).` };
  if (p.stapka === 'otkaz') return { st: 'otkaz', tekst: `Отказано вписване на ${pokazhiData(p.data)} ${p.belezhka} Отказът може да се обжалва по АПК (чл. 47е, ал. 3).` };
  return { st: 'vpisano', tekst: `Вписано на ${pokazhiData(p.data)} Код на етажната собственост: ${p.nomer}.` };
}

/** След вписване на ново управление документите и парите се предават за 15 дни (чл. 23, ал. 7). */
export function predavane(s) {
  const p = s.obshtina.at(-1);
  if (p?.stapka !== 'vpisano') return null;
  const purvoVpisano = s.obshtina.filter((x) => x.stapka === 'vpisano');
  const hora = (x) => x.danni.organi[0].chlenove.map((c) => c.ime).join('|');
  if (purvoVpisano.length < 2 || hora(purvoVpisano.at(-2)) === hora(p)) return null;
  return plyusDni(p.data, 15);
}
