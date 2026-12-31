// Shell cache only. There is no precache list on purpose: this app has no bundler and twenty
// unversioned modules, so a hand-written manifest would rot the first time one was renamed.
// Revalidate code and markup on each fetch, keeping usable assets through rollout failures.
const VER = new URL(self.location).searchParams.get('v') || 'dev';
const CACHE = `wd-shell-${VER}-public-assets`;

// The API surface. None of it is ever cached or intercepted: /events is an open SSE stream,
// /history streams CSV, /config carries the token, and a stale copy of any of them is a bug.
const API = /^\/(api|events|config|config-public|udp|history|history\.csv|diag|health|ingest|alerts|ha|discover|backup(?:\.db|\.wdbak)|restore|archive|environment|proxy|pair)(\/|$|\?)/;
const SHELL_DESTINATIONS = new Set(['document', 'script', 'style', 'image', 'font', 'manifest', 'worker']);

function isHtml(response) {
  return /^\s*text\/html\s*(?:;|$)/i.test(response.headers.get('Content-Type') || '');
}

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('wd-shell-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || API.test(url.pathname)
      || req.headers.has('Authorization') || !SHELL_DESTINATIONS.has(req.destination)) return;

  const dest = req.destination;
  // Icons and fonts never change under a given URL; anything that is code or markup must not be
  // pinned by a cache, or a fixed bug could stay fixed only on the machines that never went offline.
  const cacheFirst = dest === 'image' || dest === 'font';

  e.respondWith((async () => {
    // A full/disabled cache must not prevent a successful network load.
    const cache = await caches.open(CACHE).catch(() => null);
    const hit = await cache?.match(req).catch(() => undefined);
    if (cacheFirst && hit) return hit;
    try {
      // Revalidate the HTTP cache too: a fresh browser cache entry can otherwise
      // keep old modules alive even though this worker is network-first.
      const res = await fetch(req, { cache: 'no-cache' });
      if ((dest === 'script' || dest === 'style') &&
          (res.status === 404 || (res.status >= 500 && res.status < 600) || (res.ok && isHtml(res)))) {
        return hit?.ok && !isHtml(hit) ? hit : res;
      }
      if (cache && res.ok && !/\b(?:private|no-store)\b/i.test(res.headers.get('Cache-Control') || '')) {
        e.waitUntil(cache.put(req, res.clone()).catch(() => {}));
      }
      return res;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});
