const CACHE = 'charlie-shell-v38';
const SDK = ['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(file => 'https://www.gstatic.com/firebasejs/13.5.1/' + file);
const shell = ['./src/catalog-test.js?v=notebook32','./src/push-client.js?v=notebook27','./src/push-model.js?v=notebook27','./firebase-messaging-sw.js','./src/notification-view.js?v=notebook32','./src/notification-model.js?v=notebook32','./','./index.html','./src/styles.css?v=notebook32','./src/app.js?v=notebook32','./src/books.js?v=notebook28','./src/request-model.js?v=notebook28','./src/request-view.js?v=notebook32','./src/moderation-view.js?v=notebook32','./src/library-view.js?v=notebook28','./src/model.js?v=notebook28','./src/storage.js?v=notebook28','./src/dom.js?v=notebook11','./src/view.js?v=notebook28','./src/rewards.js?v=notebook28','./src/celebration-view.js?v=notebook25','./src/reward-art.js?v=notebook16','./src/dialogs.js?v=notebook28','./src/sync-model.js?v=notebook28','./src/cloud-session.js?v=notebook28','./src/firebase-config.js?v=notebook27','./src/firebase-client.js?v=notebook32','./src/account-view.js?v=notebook28','./manifest.webmanifest?v=4','./manifest-en.webmanifest?v=4','./src/i18n.js?v=notebook25','./src/catalog-labels.js?v=notebook28','./src/object-icons.js?v=notebook11','./assets/object-illustrations.webp','./icon-192.png','./icon-32.png','./icon-512.png','./icon-maskable-512.png',
  './assets/book-icons/original.svg',
  './assets/book-icons/original-1998.svg',
  './assets/book-icons/time-1988.svg',
  './assets/book-icons/time-1998.svg',
  './assets/book-icons/fantastic-1989.svg',
  './assets/book-icons/fantastic-1998.svg',
  './assets/book-icons/hollywood.svg',
  './assets/book-icons/hollywood-1998.svg',
  './assets/book-icons/magic.svg',
  './assets/book-icons/secret-2009.svg',
  './assets/book-icons/uk-fantastic-2007.svg',
  './assets/book-icons/uk-hollywood-2007.svg',
  './assets/book-icons/uk-original-2007.svg',
  './assets/book-icons/uk-paper-2010.svg',
  './assets/book-icons/uk-time-2007.svg',
  './assets/book-icons/uk-wonder-2007.svg',
  './assets/book-icons/us-fantastic-2019.svg',
  './assets/book-icons/us-hollywood-2020.svg',
  './assets/book-icons/us-original-2019.svg',
  './assets/book-icons/us-paper-2020.svg',
  './assets/book-icons/us-time-2019.svg',
  './assets/book-icons/us-wonder-2020.svg'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(async cache => { await cache.addAll(shell.map(url => url.includes('/book-icons/') ? new Request(url, {cache:'reload'}) : url)); await Promise.allSettled(SDK.map(url => cache.add(new Request(url, {mode:'cors'})))); })));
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
