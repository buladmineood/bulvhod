// Прави PDF за приложението на телефона, със същия код като на сайта. Съдържанието идва от приложението и се връща в него.
window.napraviPdf = async ({ html, ime }) => {
  const kazhi = (x) => window.ReactNativeWebView.postMessage(JSON.stringify(x));
  try {
    const { pdfZaPismo } = await import('/kasa/src/svali.js'), el = document.createElement('article');
    el.className = 'list';
    el.append(...new DOMParser().parseFromString(html, 'text/html').body.childNodes); // така скрипт в текста не се изпълнява
    kazhi({ pdf: await pdfZaPismo(el, ime) });
  } catch (g) { console.error(g); kazhi({ greshka: true }); }
};
