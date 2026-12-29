declare const VERSION: string;
declare const ENTRY: string;
declare const FILES: string[];
declare const worker: ServiceWorkerGlobalScope;

const CACHE_PREFIX = `rota-ready-staff:${worker.registration.scope}:`;
const CACHE = `${CACHE_PREFIX}${VERSION}`;
const PAGE = '/';
const PAGE_WAIT_MS = 3000;

async function fetched(path: string) {
  const response = await fetch(path, { cache: 'no-cache' });
  const isHtml = response.headers.get('content-type')?.includes('text/html') ?? false;
  const isPageWanted = path === PAGE;
  if (isHtml !== isPageWanted || !response.ok) {
    throw new Error(`Could not fetch ${path}`);
  }
  if (isPageWanted) {
    const html = await response.clone().text();
    if (!html.includes(ENTRY)) {
      throw new Error('The page is from another release');
    }
  }
  return response;
}

async function keep(cache: Cache, path: string) {
  await cache.put(path, await fetched(path));
}

async function keepEverything() {
  const cache = await caches.open(CACHE);
  await Promise.all([PAGE, ...FILES].map((path) => keep(cache, path))).catch(async (error: unknown) => {
    await caches.delete(CACHE);
    throw error;
  });
}

async function dropEarlierReleases() {
  const names = await caches.keys();
  const earlier = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE);
  await Promise.all(earlier.map((name) => caches.delete(name)));
  await worker.clients.claim();
}

async function bringWhatStartsThePage(cache: Cache, path: string) {
  if (await cache.match(path, { ignoreVary: true })) {
    return;
  }
  const response = await fetched(path);
  await cache.put(path, response).catch(() => undefined);
}

function filesThatStart(html: string) {
  const listed = /<script type="application\/json" id="staff-app-files">(.*?)<\/script>/.exec(html)?.[1];
  const paths: unknown = JSON.parse(listed ?? '[]');
  return Array.isArray(paths) ? paths.filter((path) => typeof path === 'string') : [];
}

async function newPageWithItsFiles(request: Request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    const html = await response.clone().text();
    await Promise.all(filesThatStart(html).map((path) => bringWhatStartsThePage(cache, path)));
  }
  return response;
}

async function shownPage(newPage: Promise<Response>) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(PAGE);
  if (!kept) {
    return newPage;
  }
  const usable = newPage.then((response) => (response.status < 500 ? response : kept)).catch(() => kept);
  const waitedLongEnough = new Promise<Response>((resolve) => setTimeout(() => resolve(kept), PAGE_WAIT_MS));
  return Promise.race([usable, waitedLongEnough]);
}

async function fileFor(request: Request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreVary: true })) ?? fetch(request);
}

worker.addEventListener('install', (event) => event.waitUntil(keepEverything()));

worker.addEventListener('activate', (event) => event.waitUntil(dropEarlierReleases()));

worker.addEventListener('message', (event) => {
  if (event.data === 'take-over') {
    event.waitUntil(worker.skipWaiting());
  }
});

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== worker.location.origin) {
    return;
  }
  if (request.mode === 'navigate') {
    const newPage = newPageWithItsFiles(request);
    event.waitUntil(newPage.catch(() => undefined));
    event.respondWith(shownPage(newPage));
    return;
  }
  if (pathname.startsWith('/assets/')) {
    event.respondWith(fileFor(request));
  }
});
