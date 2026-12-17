const CACHE = 'spc-v2';   // เปลี่ยนเลขเวอร์ชันทุกครั้งที่แก้ไฟล์ แล้วอัปโหลดใหม่

const CORE = [
  './login.html', './home-menu.html', './splash.html', './home.html',
  './information.html', './account.html', './manifest.json',
  './screen.css', './Login.css', './Home.css', './fit.css', './flow.js',
  './img/wave3.png', './img/logo.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(CORE.map(u => c.add(u))))   // ไฟล์ไหนหาไม่เจอก็ข้าม
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// โหลดจากเน็ตก่อน ถ้าออฟไลน์ค่อยใช้ที่เก็บไว้
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin + '/')) return;

  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok && res.status === 200) {   // ไม่เก็บหน้า error
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)));
        }
        return res;
      })
      .catch(async () => {
        const page = req.mode === 'navigate';
        const hit = await caches.match(req, { ignoreSearch: page });   // รองรับ ?id=...
        return hit || (page && await caches.match('./login.html')) || Response.error();
      })
  );
});