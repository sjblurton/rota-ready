const WORKER_URL = '/sw.js';
const STAFF_SCOPES = ['/s/', '/my-shifts/'];

function reloadWhenANewReleaseTakesOver() {
  let controller = navigator.serviceWorker.controller;
  let isOutdated = false;
  let typedInto: EventTarget | null = null;

  function isSomethingHalfTyped() {
    return typedInto instanceof Node && typedInto.isConnected;
  }

  function reloadIfNobodyIsLooking() {
    if (isOutdated && document.visibilityState === 'hidden' && !isSomethingHalfTyped()) {
      location.reload();
    }
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    isOutdated ||= controller !== null;
    controller = navigator.serviceWorker.controller;
    reloadIfNobodyIsLooking();
  });
  document.addEventListener('input', (event) => {
    typedInto = event.target;
  });
  document.addEventListener('visibilitychange', reloadIfNobodyIsLooking);
}

function lookForANewRelease(registrations: ServiceWorkerRegistration[]) {
  for (const registration of registrations) {
    void registration.update().catch(() => undefined);
  }
}

async function register() {
  const registrations = await Promise.all(
    STAFF_SCOPES.map((scope) => navigator.serviceWorker.register(WORKER_URL, { scope })),
  );
  lookForANewRelease(registrations);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      lookForANewRelease(registrations);
    }
  });
}

export function startStaffAppWorker(pathname: string) {
  const isStaffPage = STAFF_SCOPES.some((scope) => pathname.startsWith(scope));
  if (!isStaffPage || import.meta.env.DEV || !('serviceWorker' in navigator)) {
    return;
  }
  reloadWhenANewReleaseTakesOver();
  void register().catch(() => undefined);
}
