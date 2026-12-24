// Писмата на платформата. Излизат през Exchange от кутията PODATEL; приложението може да праща само от нея.
import { Graph } from './sklad/graph.js';
import { pokazhiData } from '../public/kasa/src/dati.js';

export const ADRES = 'https://www.bulvhod.eu';
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const p = (t, stil = '') => `<p style="margin:0 0 16px;${stil}">${t}</p>`;

function list(redove, buton) {
  return `<!DOCTYPE html><html lang="bg"><body style="margin:0;padding:24px;background:#fbfaf6;color:#10294c;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${redove.map((r) => p(r)).join('')}${
    buton ? p(`<a href="${esc(ADRES + buton.pat)}" style="display:inline-block;background:#10294c;color:#ffffff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold">${esc(buton.tekst)}</a>`) : ''}${p('БулВход, платформа на БУЛАДМИН ЕООД<br>www.bulvhod.eu', 'color:#4a5a75;font-size:14px')}</body></html>`;
}

/** Копие в „Изпратени“ не остава. Грешката се записва без имейла и без съдържанието. */
export async function prati(env, do_, subject, redove, buton = null) {
  if (env.PRIMER) { console.log(`Писмо, което локално не се изпраща: ${subject}`); return true; }
  try {
    await new Graph(env).zayavka('POST', `/users/${env.PODATEL}/sendMail`, {
      message: { subject, body: { contentType: 'HTML', content: list(redove, buton) }, toRecipients: [].concat(do_).map((address) => ({ emailAddress: { address } })) },
      saveToSentItems: false,
    });
    return true;
  } catch (e) {
    console.error('Писмото не е изпратено:', e?.message ?? 'неизвестна грешка');
    return false;
  }
}

export function pratiKod(env, imeyl, kod) {
  const k = `${kod.slice(0, 3)} ${kod.slice(3)}`;
  return prati(env, imeyl, `${k} е Вашият код за БулВход`, ['Код за вход в БулВход:', `<span style="font-size:32px;font-weight:bold;letter-spacing:2px">${k}</span>`, 'Кодът важи 10 минути и може да се използва веднъж.', 'Не го давайте на никого. Ако не сте го поискали, не е нужно да правите нищо.']);
}
export const smenenaParola = (env, imeyl) => prati(env, imeyl, 'Паролата Ви за БулВход е сменена', ['Паролата за Вашия профил беше сменена. Другите устройства са извадени от профила.', 'Ако не сте Вие, влезте с код по имейл и веднага сложете нова парола.'], { tekst: 'Към БулВход', pat: '/vhod/' });
export const pokana = (env, imeyl, { ime, es, adres, obekt, rolya }) => prati(env, imeyl, `Достъп до ${es} в БулВход`, [`Здравейте, ${esc(ime)},`, `Домоуправителят Ви даде достъп до <b>${esc(obekt)}</b> като ${rolya === 'polzvatel' ? 'ползвател' : 'собственик'} в ${esc(es)}, ${esc(adres)}.`, 'В БулВход виждате задълженията си и кой управлява входа и подавате декларацията за книгата на етажната собственост.', `Влезте с този имейл: ${esc(imeyl)}. Може с код, с парола или с Google и Microsoft.`], { tekst: 'Влезте в БулВход', pat: '/vhod/' });
export const novaRegistratsiya = (env, do_, { ime, adres, podal }) => prati(env, do_, `Нова регистрация: ${ime}`, [`<b>${esc(ime)}</b><br>${esc(adres)}`, `Подадена от ${esc(podal)}. Входът вече работи в пробен период. Ако нещо не е наред, спрете достъпа от панела.`], { tekst: 'Отворете панела', pat: '/operator/' });
export const zapochnata = (env, imeyl, { ime, id, probenDo }) => prati(env, imeyl, `${ime} е в БулВход`, [`<b>${esc(ime)}</b> е регистрирана. Пробният период е до ${esc(pokazhiData(probenDo))}`, 'Следващата стъпка е да поканите собствениците от „Обекти и достъп“.'], { tekst: 'Отворете входа', pat: `/portal/?v=${id}#obekti` });
export const novaZayavka = (env, do_, { es, id, ime, obekt }) => prati(env, do_, `Заявка за достъп: ${obekt}, ${es}`, [`${esc(ime)} иска достъп до <b>${esc(obekt)}</b> в ${esc(es)}.`, 'Проверете документа за собственост, преди да дадете достъп.'], { tekst: 'Вижте заявката', pat: `/portal/?v=${id}#obekti` });
export const otkazanaZayavka = (env, imeyl, { es, obekt, prichina }) => prati(env, imeyl, `Заявката за ${obekt} не е приета`, [`Домоуправителят на ${esc(es)} не прие заявката за <b>${esc(obekt)}</b>. Причина:`, esc(prichina)], { tekst: 'Към профила', pat: '/profil/' });
export const zaAbonamenta = (env, do_, { zaglavie, redove, id }) => prati(env, do_, zaglavie, redove.map(esc), { tekst: 'Вижте абонамента', pat: `/abonament/?v=${id}` });
export const zaOperatorite = (env, do_, zaglavie, redove) => prati(env, do_, zaglavie, redove.map(esc), { tekst: 'Отворете панела', pat: '/operator/' });
