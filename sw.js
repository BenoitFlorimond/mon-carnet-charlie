const CACHE = 'charlie-shell-v4';
const SDK = ['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(file => 'https://www.gstatic.com/firebasejs/13.5.1/' + file);
const shell = ['./','./index.html','./src/styles.css?v=library1','./src/app.js?v=library1','./src/books.js','./src/library-view.js','./src/model.js','./src/storage.js','./src/dom.js','./src/view.js','./src/dialogs.js','./src/sync-model.js','./src/cloud-session.js','./src/firebase-config.js','./src/firebase-client.js','./src/account-view.js','./manifest.webmanifest','./icon-192.png','./icon-32.png','./icon-512.png','./icon-maskable-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(async cache => { await cache.addAll(shell); await Promise.allSettled(SDK.map(url => cache.add(new Request(url, {mode:'cors'})))); })));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('charlie-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const own = url.origin === self.location.origin && url.href.startsWith(self.registration.scope);
  const sdk = url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/13.5.1/');
  if (!own && !sdk) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy=response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request,copy)));
    }
    return response;
  }).catch(async () => {
    const cached = await caches.match(event.request,{ignoreSearch:own});
    if(cached) return cached;
    if(own && event.request.mode === 'navigate') return caches.match('./index.html');
    return Response.error();
  }));
});
