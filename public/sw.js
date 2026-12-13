/*
 * Piano Web service worker: lets the installed Home Screen app open and play its
 * sampled grand piano with no network.
 *
 * - Piano samples (public/audio/salamander/): cached at install, then cache-first.
 * - Built JS/CSS (/assets/, content-hashed): cache-first.
 * - The page itself: network-first (so every deploy shows up straight away), with
 *   the cached copy used offline or when the network is too slow.
 * - Other same-origin files (icons, manifest): stale-while-revalidate.
 *
 * Bump VERSION to drop every old cache.
 */
const VERSION = 'v1'
const SAMPLE_CACHE = `piano-samples-${VERSION}`
const APP_CACHE = `piano-app-${VERSION}`
const MAX_ASSETS = 80
const NAV_TIMEOUT_MS = 4000

const SCOPE = new URL(self.registration.scope)
const INDEX_URL = new URL('./', SCOPE).href
/* Same list as SAMPLE_FILES in src/audio/engine.ts: C2..C7 every minor third. */
const SAMPLE_FILES = [2, 3, 4, 5, 6]
  .flatMap((oct) => ['C', 'Ds', 'Fs', 'A'].map((n) => `${n}${oct}`))
  .concat('C7')
const SAMPLE_URLS = SAMPLE_FILES.map((f) => new URL(`audio/salamander/${f}.mp3`, SCOPE).href)

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await Promise.allSettled([precacheApp(), precacheSamples()])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SAMPLE_CACHE, APP_CACHE])
      const names = await caches.keys()
      await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.pathname.includes('/audio/salamander/') && url.pathname.endsWith('.mp3')) {
    event.respondWith(cacheFirst(event, SAMPLE_CACHE, request))
    return
  }
  if (url.origin !== SCOPE.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(event, request))
  } else if (url.pathname.startsWith(`${SCOPE.pathname}assets/`)) {
    event.respondWith(cacheFirst(event, APP_CACHE, request, true))
  } else {
    event.respondWith(staleWhileRevalidate(event, request))
  }
})

/** Cache the page and every same-origin file it links to (scripts, CSS, icons). */
async function precacheApp() {
  const cache = await caches.open(APP_CACHE)
  const res = await fetch(INDEX_URL, { cache: 'no-cache' })
  if (!res.ok) return
  const html = await res.clone().text()
  await cache.put(INDEX_URL, res)
  const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => new URL(m[1], INDEX_URL))
    .filter((u) => u.origin === SCOPE.origin)
    .map((u) => u.href)
  await Promise.allSettled([...new Set(urls)].map((u) => cache.add(u)))
}

async function precacheSamples() {
  const cache = await caches.open(SAMPLE_CACHE)
  await Promise.allSettled(
    SAMPLE_URLS.map(async (u) => {
      if (!(await cache.match(u, { ignoreVary: true }))) await cache.add(u)
    }),
  )
}

/*
 * Each strategy clones the network response synchronously (before the page reads
 * it) and registers its cache write with event.waitUntil straight away.
 */
function cacheFirst(event, cacheName, request, trim = false) {
  const result = (async () => {
    const cache = await caches.open(cacheName)
    const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true })
    if (hit) return { res: hit }
    const res = await fetch(request)
    if (!res.ok) return { res }
    const save = cache.put(request, res.clone()).then(() => (trim ? trimAssets(cache) : undefined))
    return { res, save }
  })()
  event.waitUntil(result.then((r) => r.save).catch(() => undefined))
  return result.then((r) => r.res)
}

/** Old builds' hashed files pile up across deploys: keep the newest MAX_ASSETS. */
async function trimAssets(cache) {
  const assets = (await cache.keys()).filter((r) =>
    new URL(r.url).pathname.startsWith(`${SCOPE.pathname}assets/`),
  )
  await Promise.all(assets.slice(0, -MAX_ASSETS).map((r) => cache.delete(r)))
}

function networkFirstPage(event, request) {
  const network = fetch(request).then((res) => {
    const isPage = res.ok && (res.headers.get('content-type') ?? '').includes('text/html')
    return { res, copy: isPage ? res.clone() : null }
  })
  event.waitUntil(
    network
      .then(async ({ copy }) => {
        if (copy) await (await caches.open(APP_CACHE)).put(INDEX_URL, copy)
      })
      .catch(() => undefined),
  )
  const timeout = new Promise((resolve) => setTimeout(resolve, NAV_TIMEOUT_MS, null))
  return (async () => {
    try {
      const won = await Promise.race([network, timeout])
      if (won) return won.res
    } catch {
      // Offline: fall through to the cached page.
    }
    const cached = await (await caches.open(APP_CACHE)).match(INDEX_URL)
    return cached ?? (await network).res
  })()
}

function staleWhileRevalidate(event, request) {
  const network = fetch(request).then((res) => ({ res, copy: res.ok ? res.clone() : null }))
  event.waitUntil(
    network
      .then(async ({ copy }) => {
        if (copy) await (await caches.open(APP_CACHE)).put(request, copy)
      })
      .catch(() => undefined),
  )
  return (async () => {
    const hit = await (await caches.open(APP_CACHE)).match(request, { ignoreVary: true })
    return hit ?? (await network).res
  })()
}
