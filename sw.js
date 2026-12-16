/* JodNote service worker: ทำให้ติดตั้งเป็นแอพได้ และเปิดหน้าหลักได้เมื่อออฟไลน์บางส่วน
 * ข้อมูลทั้งหมดอยู่บนเซิร์ฟเวอร์ จึงไม่แคชคำขอ API ของ Neon */
const CACHE = 'jodnote-shell-v2.00.00';
const SHELL = ['./', 'index.html', 'app.js', 'styles.css', 'app.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
