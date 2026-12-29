declare const removal: ServiceWorkerGlobalScope;

async function removeEverything() {
  const names = await caches.keys();
  const ours = names.filter((name) => name.startsWith('rota-ready-staff:'));
  await Promise.all(ours.map((name) => caches.delete(name)));
  await removal.registration.unregister();
}

removal.addEventListener('install', (event) => event.waitUntil(removal.skipWaiting()));

removal.addEventListener('activate', (event) => event.waitUntil(removeEverything()));
