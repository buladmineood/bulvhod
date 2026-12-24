// Писмата на платформата. Излизат през Exchange от кутията PODATEL; приложението може да праща само от нея.
import { Graph } from './sklad/graph.js';
import { pokazhiData, pokazhiChas } from '../public/kasa/src/dati.js';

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
export async function prati(env, do_, subject, redove, buton = null, sled = []) {
  if (env.PRIMER) { console.log(`Писмо, което локално не се изпраща: ${subject}`); return true; }
  try {
    await new Graph(env).zayavka('POST', `/users/${env.PODATEL}/sendMail`, {
      message: { subject, body: { contentType: 'HTML', content: list(redove, buton, subject, sled) }, toRecipients: [].concat(do_).map((address) => ({ emailAddress: { address } })) },
      saveToSentItems: false,
    });
    return true;
  } catch (e) {
    console.error('Писмото не е изпратено:', e?.message ?? 'неизвестна грешка');
    return false;
  }
}

/** Жетонът е след #: не стига до дневници и не се подава на други сайтове. */
export const pat = (t) => `/vhod/#t=${t}`;
const vazhi = (v) => `<b>Връзката важи ${v.vid === 'aktivirane' ? '24 часа' : 'един час'}</b>, до ${pokazhiChas(v.do)}, и работи веднъж.`;
export function pratiVrazka(env, imeyl, v) {
  return v.vid === 'aktivirane'
    ? prati(env, imeyl, 'Активирайте профила си в БулВход', ['Някой, вероятно Вие, направи профил в БулВход с този имейл. Натиснете бутона, за да го потвърдите и да изберете парола.'], { tekst: 'Активирайте профила', pat: pat(v.t) }, [vazhi(v), 'Ако не сте Вие, не правете нищо. Без потвърждение профилът не се създава.'])
    : prati(env, imeyl, 'Връзка за вход в БулВход', ['С бутона влизате в профила си. Там може и да сложите нова парола.'], { tekst: 'Влезте в БулВход', pat: pat(v.t) }, [vazhi(v), 'Не препращайте това писмо: който отвори връзката, влиза вместо Вас. Ако не сте я поискали, не е нужно да правите нищо.']);
}
export const smenenaParola = (env, imeyl) => prati(env, imeyl, 'Паролата Ви за БулВход е сменена', ['Паролата за Вашия профил беше сменена. Другите устройства са извадени от профила.', 'Ако не сте Вие, поискайте връзка от „Забравена парола“ и веднага сложете нова.'], { tekst: 'Към БулВход', pat: '/vhod/' });
export const pokana = (env, imeyl, { ime, es, adres, obekt, rolya, vrazka = null }) => prati(env, imeyl, `Достъп до ${es} в БулВход`, [`Здравейте, ${esc(ime)},`, `Домоуправителят Ви даде достъп до <b>${esc(obekt)}</b> като ${rolya === 'polzvatel' ? 'ползвател' : 'собственик'} в ${esc(es)}, ${esc(adres)}.`, 'В БулВход виждате задълженията си, разходите и отчетите на входа и подавате декларацията за книгата на етажната собственост.', vrazka ? 'Натиснете бутона, за да активирате профила си и да изберете парола. Може да влизате и с Google или Microsoft със същия имейл.' : `Влезте с този имейл: ${esc(imeyl)}.`], vrazka ? { tekst: 'Активирайте профила', pat: pat(vrazka.t) } : { tekst: 'Влезте в БулВход', pat: '/vhod/' }, vrazka ? [`${vazhi(vrazka)} Ако изтече, отворете я и поискайте нова.`] : []);
export const novaRegistratsiya = (env, do_, { ime, adres, podal }) => prati(env, do_, `Нова регистрация: ${ime}`, [`<b>${esc(ime)}</b><br>${esc(adres)}`, `Подадена от ${esc(podal)}. Входът вече работи в пробен период. Ако нещо не е наред, спрете достъпа от панела.`], { tekst: 'Отворете панела', pat: '/operator/' });
export const zapochnata = (env, imeyl, { ime, id, probenDo }) => prati(env, imeyl, `${ime} е в БулВход`, [`<b>${esc(ime)}</b> е регистрирана. Пробният период е до ${esc(pokazhiData(probenDo))}`, 'Следващата стъпка е да поканите собствениците от „Обекти и достъп“.'], { tekst: 'Отворете входа', pat: `/portal/?v=${id}#obekti` });
export const novaZayavka = (env, do_, { es, id, ime, obekt }) => prati(env, do_, `Заявка за достъп: ${obekt}, ${es}`, [`${esc(ime)} иска достъп до <b>${esc(obekt)}</b> в ${esc(es)}.`, 'Проверете документа за собственост, преди да дадете достъп.'], { tekst: 'Вижте заявката', pat: `/portal/?v=${id}#obekti` });
export const otkazanaZayavka = (env, imeyl, { es, obekt, prichina }) => prati(env, imeyl, `Заявката за ${obekt} не е приета`, [`Домоуправителят на ${esc(es)} не прие заявката за <b>${esc(obekt)}</b>. Причина:`, esc(prichina)], { tekst: 'Към профила', pat: '/profil/' });
export const zaAbonamenta = (env, do_, { zaglavie, redove, id }) => prati(env, do_, zaglavie, redove.map(esc), { tekst: 'Вижте абонамента', pat: `/abonament/?v=${id}` });
export const zaOperatorite = (env, do_, zaglavie, redove) => prati(env, do_, zaglavie, redove.map(esc), { tekst: 'Отворете панела', pat: '/operator/' });
