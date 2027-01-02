// Писмата на платформата. Излизат през Exchange от кутията PODATEL; приложението може да праща само от нея.
import { Graph } from './sklad/graph.js';
import { pokazhiData, pokazhiChas, pokazhiPeriod } from '../public/kasa/src/dati.js';
import { format } from '../public/kasa/src/pari.js';
import { VERSII, adresNa } from '../public/obshto/versii.js';
import { nomer } from '../public/obshto/zapitvaniya.js';

// Един вход в Microsoft стига за всички писма от една среда.
const grafi = new WeakMap();
const graf = (env) => { if (!grafi.has(env)) grafi.set(env, new Graph(env)); return grafi.get(env); };

export const ADRES = 'https://www.bulvhod.eu';
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const p = (t, stil = '') => `<p style="margin:0 0 16px;${stil}">${t}</p>`;

/** Лентата горе е от таблици и цветове, без картинки: пощите ги крият, докато човек не ги разреши. */
const LENTA = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#10294c"><tr><td style="padding:26px 32px;font-size:22px;font-weight:bold;letter-spacing:1px;color:#ffffff">БУЛ<span style="color:#e3b04b">ВХОД</span></td><td width="14" style="background:#e3b04b"></td><td width="6"></td><td width="70" style="padding:0"><div style="height:30px;background:#25426d;border-radius:3px 15px 15px 3px"></div><div style="height:6px"></div><div style="height:30px;background:#25426d;border-radius:3px 15px 15px 3px"></div></td><td width="24"></td></tr></table>`;
function list(redove, buton, zaglavie, sled = []) {
  return `<!DOCTYPE html><html lang="bg"><body style="margin:0;padding:24px 12px;background:#fbfaf6;color:#10294c;font-family:Onest,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:1.5"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #ddd8cb"><tr><td>${LENTA}</td></tr><tr><td style="padding:32px 32px 16px;text-align:left">${zaglavie ? `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${esc(zaglavie)}</h1>` : ''}${redove.map((r) => p(r)).join('')}${
    buton ? p(`<a href="${esc(ADRES + buton.pat)}" style="display:inline-block;background:#10294c;color:#ffffff;padding:13px 26px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(buton.tekst)}</a>`) : ''}${sled.map((r) => p(r)).join('')}${p('БулВход, платформа на БУЛАДМИН ЕООД<br>www.bulvhod.eu', 'color:#4a5a75;font-size:14px;border-top:1px solid #ddd8cb;padding-top:16px')}</td></tr></table></td></tr></table></body></html>`;
}

/** Копие в „Изпратени“ не остава. Грешката се записва без имейла и без съдържанието. */
export async function prati(env, do_, subject, redove, buton = null, sled = [], fayl = null, skrito = false) {
  if (env.PRIMER) { console.log(`Писмо, което локално не се изпраща: ${subject}`); return true; }
  try {
    await graf(env).zayavka('POST', `/users/${env.PODATEL}/sendMail`, {
      message: { subject, body: { contentType: 'HTML', content: list(redove, buton, subject, sled) }, [skrito ? 'bccRecipients' : 'toRecipients']: [].concat(do_).map((address) => ({ emailAddress: { address } })), ...(fayl && { attachments: [{ '@odata.type': '#microsoft.graph.fileAttachment', name: fayl.ime, contentType: 'application/pdf', contentBytes: fayl.pdf }] }) },
      saveToSentItems: false,
    });
    return true;
  } catch (e) {
    console.error('Писмото не е изпратено:', e?.message ?? 'неизвестна грешка');
    return false;
  }
}

/** Жетонът е след #: не стига до дневници и не се подава на други сайтове. */
export const pat = (t, prilozhenie = null) => `/vhod/${prilozhenie ? `?prilozhenie=${prilozhenie}` : ''}#t=${t}`;
const vazhi = (v) => `<b>Връзката важи ${v.vid === 'aktivirane' ? '24 часа' : 'един час'}</b>, до ${pokazhiChas(v.do)}, и работи веднъж.`;
export function pratiVrazka(env, imeyl, v) {
  return v.vid === 'aktivirane'
    ? prati(env, imeyl, 'Активирайте профила си в БулВход', ['Някой, вероятно Вие, направи профил в БулВход с този имейл. Натиснете бутона, за да го потвърдите и да изберете парола.'], { tekst: 'Активирайте профила', pat: pat(v.t, v.prilozhenie) }, [vazhi(v), 'Ако не сте Вие, не правете нищо. Без потвърждение профилът не се създава.'])
    : prati(env, imeyl, 'Връзка за вход в БулВход', ['С бутона влизате в профила си. Там може и да сложите нова парола.'], { tekst: 'Влезте в БулВход', pat: pat(v.t, v.prilozhenie) }, [vazhi(v), 'Не препращайте това писмо: който отвори връзката, влиза вместо Вас. Ако не сте я поискали, не е нужно да правите нищо.']);
}
export const smenenaParola = (env, imeyl) => prati(env, imeyl, 'Паролата Ви за БулВход е сменена', ['Паролата за Вашия профил беше сменена. Другите устройства са извадени от профила.', 'Ако не сте Вие, поискайте връзка от „Забравена парола“ и веднага сложете нова.'], { tekst: 'Към БулВход', pat: '/vhod/' });
export const pokana = (env, imeyl, { ime, es, adres, obekt, rolya, vrazka = null }) => prati(env, imeyl, `Достъп до ${es} в БулВход`, [`Здравейте, ${esc(ime)},`, `Домоуправителят Ви даде достъп до <b>${esc(obekt)}</b> като ${rolya === 'polzvatel' ? 'ползвател' : 'собственик'} в ${esc(es)}, ${esc(adres)}.`, 'В БулВход виждате задълженията си, разходите и отчетите на входа и подавате декларацията за книгата на етажната собственост.', vrazka ? 'Натиснете бутона, за да активирате профила си и да изберете парола. Може да влизате и с Google или Microsoft със същия имейл.' : `Влезте с този имейл: ${esc(imeyl)}.`], vrazka ? { tekst: 'Активирайте профила', pat: pat(vrazka.t) } : { tekst: 'Влезте в БулВход', pat: '/vhod/' }, vrazka ? [`${vazhi(vrazka)} Ако изтече, отворете я и поискайте нова.`] : []);
export const novaRegistratsiya = (env, do_, { ime, adres, podal }) => prati(env, do_, `Нова регистрация: ${ime}`, [`<b>${esc(ime)}</b><br>${esc(adres)}`, `Подадена от ${esc(podal)}. Входът вече работи в пробен период. Ако нещо не е наред, спрете достъпа от панела.`], { tekst: 'Отворете панела', pat: '/operator/' });
export const zapochnata = (env, imeyl, { ime, id, probenDo }) => prati(env, imeyl, `${ime} е в БулВход`, [`<b>${esc(ime)}</b> е регистрирана. Пробният период е до ${esc(pokazhiData(probenDo))}`, 'Следващата стъпка е да поканите собствениците от „Хора и достъп“.', `От името на етажната собственост са приети <a href="${adresNa('usloviya')}">условията за ползване</a>, версия ${VERSII.usloviya.nomer}, и <a href="${adresNa('dogovor')}">договорът за личните данни</a>, версия ${VERSII.dogovor.nomer}. На двете страници може да ги свалите като PDF.`], { tekst: 'Отворете входа', pat: `/portal/?v=${id}#hora` });
export const novaZayavka = (env, do_, { es, id, ime, obekt }) => prati(env, do_, `Заявка за достъп: ${obekt}, ${es}`, [`${esc(ime)} иска достъп до <b>${esc(obekt)}</b> в ${esc(es)}.`, 'Проверете документа за собственост, преди да дадете достъп.'], { tekst: 'Вижте заявката', pat: `/portal/?v=${id}#hora` });
export const otkazanaZayavka = (env, imeyl, { es, obekt, prichina }) => prati(env, imeyl, `Заявката за ${obekt} не е приета`, [`Домоуправителят на ${esc(es)} не прие заявката за <b>${esc(obekt)}</b>. Причина:`, esc(prichina)], { tekst: 'Към профила', pat: '/profil/' });
export const zaAbonamenta = (env, do_, { zaglavie, redove, id }) => prati(env, do_, zaglavie, redove.map(esc), { tekst: 'Вижте абонамента', pat: `/abonament/?v=${id}` });
export const zaOperatorite = (env, do_, zaglavie, redove) => prati(env, do_, zaglavie, redove.map(esc), { tekst: 'Отворете панела', pat: '/operator/' });
export const prietiUsloviya = (env, imeyl) => prati(env, imeyl, 'Приехте условията на БулВход', [`Приехте условията за ползване, версия ${VERSII.usloviya.nomer} от ${pokazhiData(VERSII.usloviya.ot)}`, `Четат се и се свалят като PDF от <a href="${adresNa('usloviya')}">страницата с условията</a>. Какви лични данни пазим, пише в <a href="https://legal.buladmin.eu/bulvhod/lichni-danni/">„Лични данни“</a>.`], { tekst: 'Към профила', pat: '/profil/' });
export const novoUstroystvo = (env, imeyl, ustroystvo) => prati(env, imeyl, 'Влизане от ново устройство', [`Профилът Ви в БулВход беше отворен от <b>${esc(ustroystvo)}</b> на ${pokazhiChas(Date.now())}`, 'Ако сте Вие, не правете нищо. Ако не сте, излезте от това устройство и сменете паролата си.'], { tekst: 'Вижте устройствата', pat: '/profil/#ustroystva' }, ['Това писмо се изключва от профила, екран „Вход и устройства“.']);
export const dokument = (env, do_, d, pdf) => prati(env, do_, `${d.kam ? 'Кредитно известие' : 'Фактура'} ${d.nomer} за БулВход`, d.kam ? [`<b>${esc(d.ime)}</b>`, `Фактура ${d.kam} за ${format(d.suma)} е сторнирана. Кредитното известие е в приложения файл.`] : [`<b>${esc(d.ime)}</b>`, `Фактурата е за ${format(d.suma)}. Платете по банков път до ${pokazhiData(d.padezh)} За основание напишете „Фактура ${d.nomer}“.`, 'Сметката е във файла. От „Абонамент“ може да запишете фактурата като разход в касата.'], { tekst: 'Вижте абонамента', pat: `/abonament/?v=${d.vhod}` }, [], { ime: `${d.kam ? 'kreditno-izvestie' : 'faktura'}-${d.nomer}.pdf`, pdf });
export const napomnyane = (env, do_, d) => prati(env, do_, `Неплатена фактура ${d.nomer} за БулВход`, [`<b>${esc(d.ime)}</b>`, `Фактура ${d.nomer} за ${format(d.suma)} още не е платена. Срокът е ${pokazhiData(d.padezh)}`, 'Ако вече сте превели сумата, не правете нищо.'], { tekst: 'Вижте абонамента', pat: `/abonament/?v=${d.vhod}` });
/** До един човек, за всичките му обекти. Сумата не е в заглавието: то се вижда и на заключен телефон. */
export const zaDalg = (env, c, { es, id, kasier, period = null }) => prati(env, c.imeyl, period ? `Начислени такси за ${pokazhiPeriod(period)}, ${es}` : `Неплатени вноски, ${es}`, [`Здравейте, ${esc(c.ime)},`,
  ...c.obekti.map((o) => `<b>${esc(o.ime)}: ${format(o.suma)}</b>${o.redove.map((r) => `<br>${esc(r.t)}: ${format(r.suma)}${r.prosrocheno ? ', просрочено' : r.padezh ? `, срок ${pokazhiData(r.padezh)}` : ''}`).join('')}`),
  `Плаща се в брой при касиера срещу квитанция или по сметките на входа. За основание напишете обекта и месеца.${kasier ? ` Касиер: ${esc(kasier.ime)}, ${esc(kasier.telefon)}.` : ''}`], { tekst: 'Вижте задълженията', pat: `/portal/?v=${id}#moite` }, ['Ако вече сте платили, не правете нищо. Плащането се вижда, щом касиерът го запише.']);
export const kvitantsiya = (env, c, k, id, pdf) => prati(env, c.imeyl, `${k.storno ? 'Сторнирана квитанция' : 'Квитанция'} № ${k.nomer}, ${k.es}`, [`Здравейте, ${esc(c.ime)},`,
  k.storno ? `Квитанция № ${k.nomer} за <b>${esc(k.obekt)}</b> е сторнирана на ${pokazhiData(k.storno.data)} Причина: ${esc(k.storno.prichina)}. Сумата ${format(k.suma)} отново се дължи.` : `Получено е плащане за <b>${esc(k.obekt)}</b>: <b>${format(k.suma)}</b> на ${pokazhiData(k.data)} ${esc(k.nachin)}.`,
  k.redove.map((r) => `${esc(r.t)}: ${format(r.suma)}`).join('<br>'), 'Квитанцията е в приложения файл.'], { tekst: 'Отворете входа', pat: `/portal/?v=${id}#moite` }, [], { ime: `kvitantsiya-${k.nomer}.pdf`, pdf });
export const udalzhen = (env, do_, { ime, id, do: d }) => prati(env, do_, 'Пробният период е удължен', [`<b>${esc(ime)}</b>`, `Пробният период в БулВход вече е до ${pokazhiData(d)} Не е нужно да правите нищо.`], { tekst: 'Отворете входа', pat: `/portal/?v=${id}` });
export const saobshtenie = (env, do_, { zaglavie, tekst }) => prati(env, do_, zaglavie, tekst.split(/\n+/).filter(Boolean).map(esc), { tekst: 'Отворете БулВход', pat: '/vhod/' });
export const novOperator = (env, imeyl, { rolya, vrazka }) => prati(env, imeyl, 'Достъп до операторския панел на БулВход', [`Добавени сте като „${esc(rolya)}“ в екипа на БУЛАДМИН.`, vrazka ? 'Натиснете бутона, за да активирате профила си.' : 'За панела се влиза с връзка по имейл, Google или Microsoft.'], vrazka ? { tekst: 'Активирайте профила', pat: pat(vrazka.t) } : { tekst: 'Отворете панела', pat: '/operator/' }, vrazka ? [vazhi(vrazka)] : []);
/** Известие до един или много хора. Адресите са в скрито копие: съседите не си виждат имейлите. */
export const izvestie = (env, do_, { zaglavie, redove, kam, id, es }) => prati(env, do_, zaglavie, [...redove.map((r) => esc(r).replace(/\n/g, '<br>')), esc(es)], { tekst: 'Отворете входа', pat: `/portal/?v=${id}#${kam}` }, [`Кои писма получавате, избирате от <a href="${ADRES}/profil/#izvestiya">профила си</a>.`], null, true);
/** До фирма извън платформата. */
export const vanshno = (env, do_, { zaglavie, redove }) => prati(env, do_, zaglavie, [...redove.map((r) => esc(r).replace(/\n/g, '<br>')), 'На това писмо не се отговаря. Обадете се на домоуправителя.']);
export const vtoriKod = (env, imeyl, vklyuchen, otEkipa = false) => prati(env, imeyl, vklyuchen ? 'Кодът от телефона е включен' : 'Кодът от телефона е изключен', [vklyuchen ? 'При вход в БулВход вече се иска и код от приложението на телефона Ви. Пазете резервните кодове.' : `${otEkipa ? 'Екипът на БУЛАДМИН изключи кода по Ваша молба и затвори всички сесии.' : 'При вход в БулВход вече не се иска код от телефона.'}`, 'Ако не сте Вие, сменете паролата си и ни пишете.'], { tekst: 'Към профила', pat: '/profil/#ustroystva' });
export const otgovorZapitvane = (env, do_, { n, zaglavie, tekst, resheno }) => prati(env, do_, `${nomer(n)}: ${zaglavie}`, [...(tekst ? [esc(tekst).replace(/\n/g, '<br>')] : []), ...(resheno ? ['Запитването е отбелязано като решено. Ако не е така, допълнете го от профила си.'] : [])], { tekst: 'Отговорете', pat: '/profil/#pomosht' });
