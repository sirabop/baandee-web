/*
 * Service worker: ทำให้เปิดแอปได้แม้ออฟไลน์
 * ทุกครั้งที่อัปโหลดเวอร์ชันใหม่ ให้เพิ่มเลข VERSION เพื่อให้เครื่องผู้ใช้โหลดไฟล์ใหม่
 */
const VERSION = 'baandee-v2.0.0';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;

const SHELL = [
  './',
  'index.html',
  'manage-home.html',
  'meter.html',
  'vehicle.html',
  'items.html',
  'settings.html',
  'manifest.json',
  'assets/css/app.css',
  'assets/js/config.js',
  'assets/js/core.js',
  'assets/js/pages/home.js',
  'assets/js/pages/manage-home.js',
  'assets/js/pages/meter.js',
  'assets/js/pages/vehicle.js',
  'assets/js/pages/items.js',
  'assets/js/pages/settings.js',
  'assets/vendor/html5-qrcode.min.js',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ข้อมูลจาก Google Sheets: ไม่แคชที่นี่ (หน้าเว็บมีแคชของตัวเองใน localStorage)
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) return;

  // ฟอนต์ Google: เก็บไว้ครั้งแรกแล้วใช้ซ้ำ
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // ไฟล์ของแอปเอง: เอาจากเน็ตก่อนเสมอ (HTML กับ JS จะเป็นเวอร์ชันเดียวกัน) ถ้าออฟไลน์ใช้ที่เก็บไว้
  event.respondWith(networkFirst(req, req.mode === 'navigate'));
});

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') {
    const cache = await caches.open(RUNTIME_CACHE);
    cache.put(req, res.clone());
  }
  return res;
}

async function networkFirst(req, isPage) {
  try {
    const res = await fetch(req);
    if (res.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(req, res.clone());
    }
    return res;
  } catch (e) {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    if (isPage) return (await caches.match('index.html')) || Response.error();
    return Response.error();
  }
}
