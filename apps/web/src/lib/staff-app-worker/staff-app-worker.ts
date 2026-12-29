const WORKER_URL = '/sw.js';
const STAFF_SCOPES = ['/s/', '/my-shifts/'];

async function registerAndLookForANewRelease(scope: string) {
  const registration = await navigator.serviceWorker.register(WORKER_URL, { scope });
  await registration.update();
}

export function startStaffAppWorker(pathname: string) {
  const isStaffPage = STAFF_SCOPES.some((scope) => pathname.startsWith(scope));
  if (!isStaffPage || import.meta.env.DEV || !('serviceWorker' in navigator)) {
    return;
  }
  for (const scope of STAFF_SCOPES) {
    void registerAndLookForANewRelease(scope).catch(() => undefined);
  }
}
