// Писмото с кода за вход. Излиза през Exchange от споделената кутия, която прави sharepoint/poshta.ps1.
// Приложението може да праща само от нея.
import { Graph } from './sklad/graph.js';

export const PODATEL = 'vhod@bulvhod.eu';

export function pismoSKod(kod) {
  const k = `${kod.slice(0, 3)} ${kod.slice(3)}`;
  const vazhi = 'Кодът важи 10 минути и може да се използва веднъж.';
  const pazete = 'Не го давайте на никого. Ако не сте го поискали, не е нужно да правите нищо.';
  return {
    subject: `${k} е Вашият код за БулВход`,
    html: `<!DOCTYPE html><html lang="bg"><body style="margin:0;padding:24px;background:#fbfaf6;color:#10294c;font-family:Arial,sans-serif;font-size:16px;line-height:1.5"><p style="margin:0 0 8px">Код за вход в БулВход:</p><p style="margin:0 0 16px;font-size:32px;font-weight:bold;letter-spacing:2px">${k}</p><p style="margin:0 0 8px">${vazhi}</p><p style="margin:0 0 24px">${pazete}</p><p style="margin:0;color:#4a5a75">www.bulvhod.eu</p></body></html>`,
  };
}

/** Копие в „Изпратени“ не остава. Грешката се записва без имейла и без кода. */
export async function pratiKod(env, imeyl, kod) {
  try {
    const { subject, html } = pismoSKod(kod);
    await new Graph(env).zayavka('POST', `/users/${PODATEL}/sendMail`, {
      message: { subject, body: { contentType: 'HTML', content: html }, toRecipients: [{ emailAddress: { address: imeyl } }] },
      saveToSentItems: false,
    });
    return true;
  } catch (e) {
    console.error('Писмото с код не е изпратено:', e?.message ?? 'неизвестна грешка');
    return false;
  }
}
