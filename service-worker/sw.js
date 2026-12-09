/*
 * MegaTrust service worker. The build (see vite.config.ts) puts two constants in
 * front of this file: VERSION and PRECACHE (the list of built files).
 *
 * What works offline: the app shell, the Panduan Evakuasi, the emergency bag poster,
 * the alarm sound, the loaded evacuation points, and the last known login.
 * What does not: map tiles, quake feeds, SOS timers and anything else under /api.
 */

const SHELL_CACHE = `megat-shell-${VERSION}`;
const SESSION_CACHE = 'megat-session';
const SESSION_PATH = '/api/auth/get-session';
const NAVIGATION_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('megat-shell-') && name !== SHELL_CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Audio elements ask for byte ranges; the cache only holds whole files, so slice one out. */
async function rangeResponse(request, cached) {
  const buffer = await cached.arrayBuffer();
  const match = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  if (!match) return cached;
  const start = match[1] === '' ? Math.max(buffer.byteLength - Number(match[2]), 0) : Number(match[1]);
  const end = match[1] !== '' && match[2] !== '' ? Math.min(Number(match[2]), buffer.byteLength - 1) : buffer.byteLength - 1;
  if (start > end || start >= buffer.byteLength) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buffer.byteLength}` } });
  }
  return new Response(buffer.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${buffer.byteLength}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

async function fromShell(request) {
  const cached = await caches.match(request.url, { cacheName: SHELL_CACHE });
  if (cached) return request.headers.has('range') ? rangeResponse(request, cached) : cached;
  return fetch(request);
}

async function navigate(request) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NAVIGATION_TIMEOUT_MS));
  try {
    return await Promise.race([fetch(request), timeout]);
  } catch {
    const shell = await caches.match('/index.html', { cacheName: SHELL_CACHE });
    if (shell) return shell;
    throw new Error('offline and no cached shell');
  }
}

/** Keeps the last login answer so the app opens offline. Cleared on sign-out. */
async function session(request) {
  const cache = await caches.open(SESSION_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request.url, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request.url);
    if (cached) return cached;
    throw new Error('offline and no cached session');
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === SESSION_PATH) return void event.respondWith(session(request));
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') return void event.respondWith(navigate(request));
  event.respondWith(fromShell(request));
});
