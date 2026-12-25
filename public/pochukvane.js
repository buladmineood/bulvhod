// Работи и при затворен браузър: при почукване взима новите известия и ги показва. Нищо не пази на телефона.
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let novi = [];
  try {
    const r = await fetch('/api/izvestiya');
    if (r.ok) novi = (await r.json()).spisak.filter((x) => !x.vidyano && Date.now() - x.koga < 600_000).slice(0, 3);
  } catch { /* без връзка излиза общото известие */ }
  const obshto = { icon: '/brand/logos/bulvhod-app-icon-192.png', lang: 'bg' };
  if (!novi.length) return self.registration.showNotification('Ново известие в БулВход', { ...obshto, body: 'Отворете, за да го прочетете.', tag: 'obshto', data: '/profil/#izvestiya' });
  return Promise.all(novi.map((x) => self.registration.showNotification(x.zaglavie, { ...obshto, body: x.tekst, tag: `n${x.n}`, data: `/portal/?v=${encodeURIComponent(x.vhod)}#${x.kam}` })));
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data));
});
