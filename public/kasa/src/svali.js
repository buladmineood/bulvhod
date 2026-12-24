// ---- сваляне на файлове; и двете хвърлят грешка, ако браузърът откаже
export async function zapaziFayl(filename, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Листът като PDF, заключен за редакция и с БУЛАДМИН в свойствата на файла. Всеки документ на платформата минава оттук. */
export async function svaliList(el, ime) {
  const { pdfOt } = await import('../../obshto/pdf/dokument.js');
  const adres = el.querySelector('header p')?.innerText.split('\n')[0];
  await zapaziFayl(`${ime}.pdf`, await pdfOt(el, [el.querySelector('h2')?.textContent ?? ime, adres].filter(Boolean).join(', ')), 'application/pdf');
}
