declare const VERSION: string;
declare const ENTRY: string;
declare const FILES: string[];
declare const worker: ServiceWorkerGlobalScope;

const CACHE_PREFIX = `rota-ready-staff:${worker.registration.scope}:`;
const CACHE = `${CACHE_PREFIX}${VERSION}`;
const PAGE = '/';
const PAGE_WAIT_MS = 3000;

async function keep(cache: Cache, path: string) {
  const response = await fetch(path, { cache: 'no-cache' });
  const isHtml = response.headers.get('content-type')?.includes('text/html') ?? false;
  const isPageWanted = path === PAGE;
  if (isHtml !== isPageWanted || !response.ok) {
    throw new Error(`Could not keep ${path}`);
  }
  if (isPageWanted) {
    const html = await response.clone().text();
    if (!html.includes(ENTRY)) {
      throw new Error('The page is from another release');
    }
  }
  await cache.put(path, response);
}

async function keepEverything() {
  const cache = await caches.open(CACHE);
  await Promise.all([PAGE, ...FILES].map((path) => keep(cache, path)));
  await worker.skipWaiting();
}

async function dropEarlierReleases() {
  const names = await caches.keys();
  const earlier = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE);
  await Promise.all(earlier.map((name) => caches.delete(name)));
  await worker.clients.claim();
}

async function pageFor(request: Request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(PAGE);
  if (!kept) {
    return fetch(request);
  }
  const fetched = fetch(request)
    .then((response) => (response.status < 500 ? response : kept))
    .catch(() => kept);
  const waitedLongEnough = new Promise<Response>((resolve) => setTimeout(() => resolve(kept), PAGE_WAIT_MS));
  return Promise.race([fetched, waitedLongEnough]);
}

async function fileFor(request: Request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreVary: true })) ?? fetch(request);
}

worker.addEventListener('install', (event) => event.waitUntil(keepEverything()));

worker.addEventListener('activate', (event) => event.waitUntil(dropEarlierReleases()));

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== worker.location.origin) {
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(pageFor(request));
    return;
  }
  if (FILES.includes(pathname)) {
    event.respondWith(fileFor(request));
  }
});
