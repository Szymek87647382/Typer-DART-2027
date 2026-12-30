self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Network-first dla samej aplikacji (żeby zmiany z GitHub Pages były zawsze aktualne)
// oraz całkowite omijanie zapytań do Supabase.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'Typer MŚ PDC 2027',
    body: 'Sprawdź nadchodzące mecze do wytypowania.',
    tag: 'typer-default',
    url: self.registration.scope || './'
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      try {
        data.body = event.data.text();
      } catch {
        // zostaw domyślną treść
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: data.tag || 'typer-default',
      renotify: true,
      data: { url: data.url || self.registration.scope || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawTarget = event.notification.data?.url || self.registration.scope || './';
  const targetUrl = new URL(rawTarget, self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
