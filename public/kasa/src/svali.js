// ---- сваляне на файлове; и двете хвърлят грешка, ако браузърът откаже
export async function zapaziFayl(filename, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const pdfNa = async (el, ime) => {
  const { pdfOt } = await import('../../obshto/pdf/dokument.js');
  const adres = el.querySelector('header p')?.firstChild?.textContent; // само името, без адреса
  return pdfOt(el, [el.querySelector('h2')?.textContent ?? ime, adres].filter(Boolean).join(', '));
};
/** Същият файл като текст за писмо. */
export async function pdfZaPismo(el, ime) {
  let t = '';
  for (const b of await pdfNa(el, ime)) t += String.fromCharCode(b);
  return btoa(t);
}
/** Листът като PDF, заключен за редакция и с БУЛАДМИН в свойствата на файла. Всеки документ на платформата минава оттук. */
export async function svaliList(el, ime) {
  await zapaziFayl(`${ime}.pdf`, await pdfNa(el, ime), 'application/pdf');
}
