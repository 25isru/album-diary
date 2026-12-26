// Rotation's service worker. It keeps the app and its album covers on the device, so they open without
// waiting for the network, and shows push notifications.
const APP = 'app-v1';
const COVERS = 'covers-v1';
/** Thirty seconds of a song, a megabyte each. */
const SONGS = 'songs-v1';
const ROOT = new URL('./', self.location.href);
/** The development server registers sw.js?dev: its files change all the time, so nothing is kept. */
const KEEP = !new URL(self.location.href).searchParams.has('dev');

self.addEventListener('install', (event) => {
  self.skipWaiting();
  if (KEEP) event.waitUntil(keepApp().catch(() => {}));
});
self.addEventListener('activate', (event) => event.waitUntil(Promise.all([self.clients.claim(), KEEP && trim(COVERS, 1500), KEEP && trim(SONGS, 60)])));

/** Save the page and the files it starts with. */
async function keepApp() {
  const res = await fetch(ROOT, { cache: 'no-cache' });
  if (!res.ok) return;
  const cache = await caches.open(APP);
  const html = await res.clone().text();
  await cache.addAll([...new Set(html.match(/assets\/[\w.-]+/g) || [])].map((f) => new URL(f, ROOT).href));
  await cache.put(ROOT, res);
}

/** Drop the oldest entries past a limit. */
async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!KEEP || request.method !== 'GET') return;
  const url = new URL(request.url);
  if ((url.hostname.endsWith('.mzstatic.com') || url.hostname === 'coverartarchive.org') && request.destination === 'image' && request.mode === 'cors') event.respondWith(kept(event, COVERS));
  // Fetched beforehand, whole (player.ts). The player itself asks for pieces, and those can't be kept.
  else if (url.hostname === 'audio-ssl.itunes.apple.com' && request.mode === 'cors' && !request.headers.has('range')) {
    event.respondWith(kept(event, SONGS));
    event.waitUntil(trim(SONGS, 60));
  }
  else if (url.origin !== ROOT.origin) return;
  // Built files have their contents in their name, so a kept one is never out of date.
  else if (url.pathname.startsWith(`${ROOT.pathname}assets/`)) event.respondWith(kept(event, APP));
  // Only the app's own page: Firebase's sign-in pages (/__/auth/...) go straight to the network.
  else if (request.mode === 'navigate' && (url.pathname === ROOT.pathname || url.pathname === `${ROOT.pathname}index.html`)) event.respondWith(page(event));
});

async function kept(event, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(event.request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(event.request);
  if (res.ok) event.waitUntil(cache.put(event.request, res.clone()).catch(() => {}));
  return res;
}

/** The kept page opens at once; the latest is fetched behind it, and the app told if it's different. */
async function page(event) {
  const cache = await caches.open(APP);
  const hit = await cache.match(ROOT);
  if (!hit) return fetch(event.request);
  const old = hit.clone();
  event.waitUntil((async () => {
    const res = await fetch(ROOT, { cache: 'no-cache' });
    if (!res.ok || (await res.text()) === (await old.text())) return;
    await keepApp();
    await trim(APP, 80);
    const id = event.resultingClientId || event.clientId;
    const client = id && (await self.clients.get(id));
    if (client) client.postMessage({ type: 'updated' });
  })().catch(() => {}));
  return hit;
}

// Every push must show a notification (iPhones stop delivering to apps whose pushes don't).
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: event.data ? event.data.text() : '' };
  }
  event.waitUntil(notify(data));
});
// A browser can be signed up twice for a while, and then gets each one twice. Showing the second would take the first one's banner away.
const showing = new Map();
function notify(data) {
  if (!data.id) return show(data);
  if (!showing.has(data.id)) showing.set(data.id, show(data));
  return showing.get(data.id);
}
async function show(data) {
  await self.registration.showNotification(data.title || 'Rotation', {
    body: data.body || '',
    icon: 'halves-192.png',
    badge: 'halves-192.png',
    tag: data.tag,
    // Without this a computer swaps the last one with this tag for the new one and says nothing: yesterday's reminder, the comment before.
    renotify: !!data.tag,
    data: { url: data.url || '#/today' }
  });
  // The number on the app's icon: what's new under the bell, counted by the server. The app itself keeps it right while it's open.
  if (typeof data.unread !== 'number' || !('setAppBadge' in self.navigator)) return;
  await (data.unread ? self.navigator.setAppBadge(data.unread) : self.navigator.clearAppBadge()).catch(() => {});
}

// Tapping one opens the app on that page. The page is left as a note as well: iPhones sometimes open the app without it.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = event.notification.data && event.notification.data.url ? event.notification.data.url : '#/today';
  event.waitUntil((async () => {
    await (await caches.open('notes-v1')).put(new URL('./note/open', ROOT).href, new Response(JSON.stringify({ hash, at: Date.now() })));
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = wins.find((w) => 'focus' in w);
    if (win) {
      await win.focus().catch(() => {});
      win.postMessage({ type: 'open' });
      return;
    }
    await self.clients.openWindow(new URL(`./${hash}`, self.registration.scope).href);
  })());
});
