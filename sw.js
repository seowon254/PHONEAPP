// 화면 파일만 저장한다. 학생 자료·로그인·OneDrive 응답은 여기에 저장하지 않는다.
const 판 = 'phone-v14', 파일 = ['./', 'index.html', 'app.js', 'core.js', 'config.js', 'manifest.webmanifest', 'icon-180.png', 'oswald.woff2', 'search.svg', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(판).then(c => c.addAll(파일.map(x => new Request(x, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('phone-') && x !== 판).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), 뿌리 = new URL('./', self.location).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(뿌리)) return;
  const 이름 = u.pathname.slice(뿌리.length) || './'; if (!파일.includes(이름)) return;
  e.respondWith(caches.open(판).then(c => c.match(new URL(이름, self.registration.scope).href)).then(r => r || fetch(e.request)));
});
