// Писмото с кода за вход. Праща се от поддомейн, за да не засяга пощата на bulvhod.eu.
export const PODATEL = 'vhod@poshta.bulvhod.eu'; // същият адрес е в cloudflare.config.ts

export function pismoSKod(kod) {
  const k = `${kod.slice(0, 3)} ${kod.slice(3)}`;
  const vazhi = 'Кодът важи 10 минути и може да се използва веднъж.';
  const pazete = 'Не го давайте на никого. Ако не сте го поискали, не е нужно да правите нищо.';
  return {
    subject: `${k} е Вашият код за БулВход`,
    text: `Код за вход в БулВход: ${k}\n\n${vazhi}\n${pazete}\n\nwww.bulvhod.eu`,
    html: `<!DOCTYPE html><html lang="bg"><body style="margin:0;padding:24px;background:#fbfaf6;color:#10294c;font-family:Arial,sans-serif;font-size:16px;line-height:1.5"><p style="margin:0 0 8px">Код за вход в БулВход:</p><p style="margin:0 0 16px;font-size:32px;font-weight:bold;letter-spacing:2px">${k}</p><p style="margin:0 0 8px">${vazhi}</p><p style="margin:0 0 24px">${pazete}</p><p style="margin:0;color:#4a5a75">www.bulvhod.eu</p></body></html>`,
  };
}

/** Грешката се записва без имейла и без кода. */
export async function pratiKod(env, imeyl, kod) {
  try {
    await env.POSHTA.send({ to: imeyl, from: { email: PODATEL, name: 'БулВход' }, ...pismoSKod(kod) });
    return true;
  } catch (e) {
    console.error('Писмото с код не е изпратено:', e?.code ?? e?.name ?? 'неизвестна грешка');
    return false;
  }
}
