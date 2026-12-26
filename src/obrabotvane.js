// Справка за длъжностното лице по защита на данните в id.buladmin.eu: какво пази БулВход за един имейл
// и кой какво е правил с данните му. Само чете. Входната точка е LichniDanni в index.js, без адрес в интернет.
import { sastoyanie } from '../public/kasa/src/dnevnik.js';
import { ROLI } from '../public/portal/src/prava.js';
import { imeOrgan } from '../public/portal/src/organi.js';
import { ROLI as ROLI_OPERATOR } from '../public/operator/src/prava.js';
import { VIDOVE as VIDOVE_ZAPITVANE, nomer } from '../public/obshto/zapitvaniya.js';
import { KASA } from './redove.js';
import { obekt } from './obekti.js';

const PORTAL = {
  izbor: 'Записан избор', kontakt: 'Сменен контакт на избран човек', obshtina: 'Вписване в общината', sgrada: 'Сменен идентификатор на сградата', obekt: 'Променени данни на обект', dostap: 'Даден достъп до обект', kraydostap: 'Спрян достъп до обект',
  pomoshtnik: 'Сменени права на помощник', deklaratsiya: 'Подадена декларация', deklaratsiya_za: 'Декларация, въведена от името на човека', vpishi: 'Вписана декларация', varni: 'Върната декларация',
};
const MODULI = {
  signal: 'Сигнал', myasto: 'Място със стикер', sabranie: 'Събрание', anketa: 'Анкета', dok: 'Деловодство', dekl: 'Напомняне за декларация', lipsa: 'Документ за задължения', naem: 'Наем', zala: 'Общо помещение', zaemane: 'Заемане на помещение',
  kontragent: 'Контрагент', dogovor: 'Договор', povtaryasht: 'Повтарящ се разход', sravnenie: 'Сравнение на оферти', oferta: 'Оферта', sabitie: 'Събитие', saorazhenie: 'Съоръжение', proverka: 'Проверка',
};
// Тези записи в журнала на платформата ги прави самият домоуправител.
const OT_VHODA = ['Регистрация', 'Спря достъпа на екипа'], otVhoda = (kakvo) => OT_VHODA.includes(kakvo) || kakvo.startsWith('Разреши достъп на екипа');
const PRAVILA = {
  zashto: 'За профила отговаря БУЛАДМИН. За обектите, декларациите, таксите и плащанията отговаря етажната собственост, а БУЛАДМИН ги обработва от нейно име.',
  koy: 'Управлението на входа според ролята си и поддръжката на БУЛАДМИН с разрешение или при неотложен проблем. Съхранява се в Microsoft 365 и Cloudflare, в ЕС.',
  srok: 'Профилът, докато се ползва. Данните на входа, докато трае договорът и 90 дни след него. Запитванията, 3 години след решаването.',
};
const den = (ms) => (ms ? new Date(ms).toISOString() : '');

/** Данните на човека в един вход. `x` е състоянието от склада. */
export function vavVhoda({ portal: s, kasa, moduli = [] }, imeyl) {
  const p = s.hora.find((x) => x.imeyl === imeyl);
  if (!p) return null;
  const ime = (id) => (id?.startsWith('op:') ? `БУЛАДМИН, ${id.slice(3)}` : s.hora.find((x) => x.id === id)?.ime ?? 'БулВход'), otEkipa = (koy) => /^(op:|БУЛАДМИН, )/.test(koy ?? '');
  const obektIme = (id) => s.obekti.find((o) => o.id === id)?.ime ?? id;
  const moi = s.vrazki.filter((v) => v.potrebitel === p.id), idMoi = new Set(moi.map((v) => v.id));
  /** Обектът е негов на тази дата: предишният и следващият собственик не са негова работа. */
  const negov = (o, data) => o != null && moi.some((v) => v.obekt === o && (!v.ot || v.ot <= data) && (v.do == null || v.do >= data));
  const deklaratsii = s.deklaratsii.filter((d) => idMoi.has(d.vrazka) || d.podal === p.id), izbran = s.izbori.flatMap((i) => i.chlenove.filter((c) => c.potrebitel === p.id).map((c) => ({ i, c })));
  const k = sastoyanie(kasa), plashtaniya = k.plashtaniya.filter((x) => negov(x.obekt, x.data)), nomera = new Set(plashtaniya.map((x) => x.nomer)), nachisleniya = new Set(k.nachisleniya.filter((x) => negov(x.obekt, x.data)).map((x) => x.id));
  const zapisi = [], dobavi = (koga, koy, kakvo, ekip) => zapisi.push({ koga, kade: s.es.ime, koy, kakvo, ekip });

  for (const z of s.dnevnik) if (z.koy === p.id || negov(z.obekt, z.data)) dobavi(z.data, ime(z.koy), [PORTAL[z.tip] ?? z.tip, z.obekt != null && obektIme(z.obekt)].filter(Boolean).join(', '), otEkipa(z.koy));
  for (const d of deklaratsii) if (d.vpisanaNa) dobavi(d.vpisanaNa, d.vpisal ? ime(d.vpisal) : 'Управлението', `Вписана декларация ${d.id}`, otEkipa(d.vpisal));
  for (const z of kasa) {
    const zaNego = z.tip === 'plashtane' ? nomera.has(z.nomer) : z.tip === 'storno' ? nomera.has(z.kam) : z.tip === 'korektsiya' ? nachisleniya.has(z.nachislenie) : z.tip === 'nachislyavane' ? z.redove.some((r) => negov(r.obekt, z.data)) : z.tip === 'obitateli' && negov(z.obekt, z.data);
    if (zaNego || z.koy === p.ime) dobavi(z.koga ?? z.data, z.koy, [KASA[z.tip], z.nomer && `№ ${z.nomer}`, z.obekt != null && obektIme(z.obekt)].filter(Boolean).join(', '), otEkipa(z.koy));
  }
  // Отговорът в анкета и гласът не се показват, а само че ги има.
  for (const z of moduli) if (z.koy === p.id || JSON.stringify(z.d).includes(`"${p.id}"`)) dobavi(z.koga, z.ime, [MODULI[z.tip.split('_')[0]] ?? z.tip, z.d.zaglavie ?? z.dok?.otnosno].filter(Boolean).join(': '), otEkipa(z.koy));

  return {
    ot: moi.map((v) => v.ot).filter(Boolean).sort()[0] ?? null,
    danni: {
      ime: `Вход ${s.es.ime}`,
      redove: [
        ['Име', p.ime], ['Адрес', s.es.adres],
        ...moi.map((v) => [v.obekt === null ? 'Права' : obektIme(v.obekt), [ROLI[v.rolya] ?? v.rolya, v.ot && `от ${v.ot}`, v.do && `до ${v.do}`].filter(Boolean).join(', ')]),
        ...izbran.map(({ i, c }) => [imeOrgan(i), [`избран на ${i.sabranie}`, c.telefon].filter(Boolean).join(', ')]),
        ['Декларации за книгата', String(deklaratsii.length)], ['Квитанции', String(plashtaniya.length)],
      ].filter(([, y]) => y),
    },
    zapisi,
  };
}

/** Цялата справка: профилът, запитванията, журналът на екипа и всеки вход поотделно. */
export async function obrabotvane(exports, { imeyl }) {
  const m = String(imeyl ?? '').trim().toLowerCase(), registar = obekt(exports, 'Registar', 'registar');
  const [profil, vhodove] = await Promise.all([registar.lichniDanni(m), registar.vhodove(m)]);
  const danni = [], zapisi = [], nepalno = [], ot = {};
  if (profil) danni.push({ ime: 'Профил в БулВход', redove: [
    ['Имейл', m], ['Име', profil.ime], ['Активиран', den(profil.aktiviran)], ['Последно ползване', den(profil.posledno)], ['Влиза с', [...profil.svarzani.map((x) => ({ google: 'Google', microsoft: 'Microsoft' })[x] ?? x), profil.parolaOt && 'парола', profil.vtori && 'код от телефона'].filter(Boolean).join(', ') || 'връзка по имейл'],
    ['Отворени устройства', profil.sesii.map((x) => x.ustroystvo || 'Браузър').join(', ')], ['Известия на телефон', profil.telefoni.map((x) => x.ustroystvo).join(', ')], ['Приети условия', profil.prieti.map((x) => `версия ${x.versiya} на ${den(x.koga).slice(0, 10)}`).join(', ')], ['Роля в екипа', profil.rolya && ROLI_OPERATOR[profil.rolya]],
  ].filter(([, y]) => y) });
  for (const id of vhodove) {
    const r = await obekt(exports, 'Vhod', id).lichniDanni(m);
    if (r?.greshka) { nepalno.push(`вход ${id}`); ot[id] = null; } else if (r) { danni.push(r.danni); zapisi.push(...r.zapisi); ot[id] = r.ot; }
  }
  const p = await obekt(exports, 'Platforma', 'platforma').lichniDanni(m, ot);
  if (p.zayavki.length || p.zapitvaniya.length) danni.push({ ime: 'Заявки и запитвания', redove: [
    ...p.zayavki.map((z) => [`Заявка за достъп, ${z.vhod}`, [z.ime, z.obekt, { chaka: 'чака', prieta: 'приета', otkazana: 'отказана' }[z.st], z.data].filter(Boolean).join(', ')]), ...p.zapitvaniya.map((z) => [`Запитване ${nomer(z.n)}`, `${VIDOVE_ZAPITVANE[z.vid] ?? 'до екипа'}, ${den(z.koga).slice(0, 10)}`]),
  ] });
  for (const z of p.zhurnal) zapisi.push({ koga: z.koga, kade: z.vhod ?? 'Платформата', koy: z.koy, kakvo: z.kakvo, ekip: !otVhoda(z.kakvo) });
  for (const z of p.otgovori) zapisi.push({ koga: den(z.koga), kade: `Запитване ${nomer(z.zapitvane)}`, koy: z.koy, kakvo: z.ekip ? 'Отговор на екипа' : 'Съобщение до екипа', ekip: z.ekip === 1 });
  return {
    nameren: danni.length > 0, danni, zapisi, nepalno, pravila: PRAVILA,
    belezhki: danni.length ? [
      'БулВход има отделен вход, затова човекът е намерен по доказания си имейл. Ако там е с друг имейл или е вписан само на хартия, данните му не са тук.',
      'Всяко отваряне на вход от служител се записва. Кой от управлението на входа само е гледал данни, не се записва.',
      'По искане за данните на входа решава етажната собственост. Изпратете го на домоуправителя.',
    ] : [],
  };
}
