import type { QueryClient } from '@tanstack/react-query';

const WORKER_URL = '/sw.js';
const STAFF_SCOPES = ['/s/', '/my-shifts/'];

async function letAWaitingReleaseTakeOver() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  for (const { waiting } of registrations) {
    waiting?.postMessage('take-over');
  }
}

function reloadWhenANewReleaseTakesOver(queryClient: QueryClient) {
  let controller = navigator.serviceWorker.controller;
  let isOutdated = false;
  let typedInto: EventTarget | null = null;
  let hasUnseenFailure = false;

  function isSomethingHalfTyped() {
    return typedInto instanceof Node && typedInto.isConnected;
  }

  function reloadIfNobodyIsLooking() {
    const isUnnoticed = document.visibilityState === 'hidden' && !isSomethingHalfTyped() && !hasUnseenFailure;
    if (!isUnnoticed || queryClient.isMutating() > 0) {
      return;
    }
    if (isOutdated) {
      location.reload();
      return;
    }
    void letAWaitingReleaseTakeOver().catch(() => undefined);
  }

  queryClient.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'error') {
      hasUnseenFailure ||= document.visibilityState === 'hidden';
    }
    reloadIfNobodyIsLooking();
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    isOutdated ||= controller !== null;
    controller = navigator.serviceWorker.controller;
    reloadIfNobodyIsLooking();
  });
  document.addEventListener('input', (event) => {
    typedInto = event.target;
  });
  document.addEventListener('visibilitychange', () => {
    hasUnseenFailure &&= document.visibilityState === 'hidden';
    reloadIfNobodyIsLooking();
  });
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

type StartStaffAppWorkerArguments = { pathname: string; queryClient: QueryClient };

export function startStaffAppWorker({ pathname, queryClient }: StartStaffAppWorkerArguments) {
  const isStaffPage = STAFF_SCOPES.some((scope) => pathname.startsWith(scope));
  if (!isStaffPage || import.meta.env.DEV || !('serviceWorker' in navigator)) {
    return;
  }
  reloadWhenANewReleaseTakesOver(queryClient);
  void register().catch(() => undefined);
}
