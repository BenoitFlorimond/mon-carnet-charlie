const CACHE = 'charlie-shell-v10';
const SDK = ['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(file => 'https://www.gstatic.com/firebasejs/13.5.1/' + file);
const shell = ['./','./index.html','./src/styles.css?v=catalog5','./src/app.js?v=catalog5','./src/books.js?v=catalog5','./src/library-view.js?v=catalog5','./src/model.js?v=catalog5','./src/storage.js?v=catalog5','./src/dom.js?v=catalog5','./src/view.js?v=catalog5','./src/dialogs.js?v=catalog5','./src/sync-model.js?v=catalog5','./src/cloud-session.js?v=catalog5','./src/firebase-config.js?v=catalog5','./src/firebase-client.js?v=catalog5','./src/account-view.js?v=catalog5','./manifest.webmanifest','./icon-192.png','./icon-32.png','./icon-512.png','./icon-maskable-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(async cache => { await cache.addAll(shell); await Promise.allSettled(SDK.map(url => cache.add(new Request(url, {mode:'cors'})))); })));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('charlie-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const own = url.origin === self.location.origin && url.href.startsWith(self.registration.scope);
  const sdk = url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/13.5.1/');
  if (!own && !sdk) return;
  event.respondWith(fetch(event.request, own ? { cache: 'no-cache' } : undefined).then(response => {
    if (response.ok) {
      const copy=response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request,copy)));
    }
    return response;
  }).catch(async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request);
    if(cached) return cached;
    if(own && event.request.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
    // Never serve a different version of a script or stylesheet on an offline miss.
    if(own && !/\.(?:js|css)$/.test(url.pathname)) {
      const asset = await cache.match(event.request,{ignoreSearch:true});
      if(asset) return asset;
    }
    return Response.error();
  }));
});
