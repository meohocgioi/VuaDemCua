// Giữ app mở được khi mất mạng và nhận thông báo đáo hạn.
const CACHE = 'heo-__VERSION__';
const ASSETS = __ASSETS__;
const SHELL = '/';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([SHELL, ...ASSETS])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('.ics')) return;
  if (e.request.mode === 'navigate') {
    // Trang luôn lấy bản mới nhất; mạng chậm quá 3 giây hoặc mất mạng thì dùng bản đã lưu.
    e.respondWith((async () => {
      const saved = await caches.match(SHELL);
      try {
        return await Promise.race([fetch(e.request), ...(saved ? [new Promise((_, no) => setTimeout(no, 3000))] : [])]);
      } catch { return saved || Response.error(); }
    })());
  } else if (url.pathname.startsWith('/a/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
  }
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* vẫn phải hiện một thông báo */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Sổ tiết kiệm', {
    body: m.body || 'Có sổ sắp đáo hạn, bạn mở app xem nhé.', tag: m.tag, icon: '/icons/icon-192.png', data: { path: m.path || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (open[0]) return open[0].focus();
    return self.clients.openWindow(e.notification.data?.path || '/');
  })());
});
