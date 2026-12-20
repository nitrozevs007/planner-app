const CACHE = 'my-planner-web-shell-v6';
const SHELL = ['./', './index.html', './styles.css', './app.js', './motion.js', './interaction.css', './model.js', './view.js',
  './manifest.webmanifest', './assets/icon-192.png', './assets/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('my-planner-web-shell-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
    return;
  }
  if (!SHELL.some(path => new URL(path, self.registration.scope).href === request.url)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return cache.match(request);
    }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL('./', self.registration.scope);
  if (event.notification.data?.date) url.searchParams.set('date', event.notification.data.date);
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(async windows => {
    const window = windows.find(client => client.url.startsWith(self.registration.scope));
    if (window) {
      if (event.notification.data?.date) await window.navigate(url.href);
      return window.focus();
    }
    return self.clients.openWindow(url.href);
  }));
});
