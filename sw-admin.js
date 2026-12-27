/**
 * ============================================================================
 * TIENDAS YOLO® ADMINISTRADOR — SERVICE WORKER INDEPENDIENTE (PWA v38.2)
 * ============================================================================
 */

const CACHE_NAME = 'tiendas-yolo-admin-cache-v38.2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './admin.js',
  './manifest-admin.webmanifest',
  './logo-yolo.png',
  './favicon.png',
  './icon-192.png',
  './icon-192-maskable.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      const cachePromises = STATIC_ASSETS.map(url =>
        cache.add(url).catch(err => {
          console.warn(`[SW Admin] Opcional no precacheado: ${url}`, err);
        })
      );
      await Promise.allSettled(cachePromises);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(k => k.startsWith('tiendas-yolo-admin-cache-') && k !== CACHE_NAME).map(k => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  const reqPath = new URL(event.request.url).pathname.toLowerCase();
  const isCodeOrHtml = event.request.mode === 'navigate' ||
    reqPath.endsWith('/') ||
    reqPath.endsWith('.html') ||
    reqPath.endsWith('.js') ||
    reqPath.endsWith('.css') ||
    reqPath.endsWith('.webmanifest') ||
    reqPath.endsWith('manifest.json');

  if (isCodeOrHtml) {
    event.respondWith(
      fetch(event.request).then(networkResponse => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return networkResponse;
      }).catch(() => {
        return caches.match(event.request).then(r => r || (event.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        fetch(event.request).then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, networkResponse));
          }
        }).catch(() => {});
        return cachedResponse;
      }
      return fetch(event.request).then(networkResponse => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseToCache));
        return networkResponse;
      });
    }).catch(() => {
      if (event.request.mode === 'navigate') {
        return caches.match('./index.html');
      }
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const targetUrl = data.url || './index.html';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ('focus' in client) {
          try {
            client.postMessage({ type: 'OPEN_PENDING_ORDERS', orderId: data.orderId || '' });
          } catch (e) {}
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
