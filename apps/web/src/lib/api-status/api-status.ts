import { healthResponseSchema } from '@rota-ready/shared';
import { useSyncExternalStore } from 'react';
import { apiBaseUrl } from '@/lib/api-base-url/api-base-url';

export const apiOutage = {
  unreachable: 'unreachable',
  dbDown: 'dbDown',
  offline: 'offline',
} as const;

export type ApiOutage = (typeof apiOutage)[keyof typeof apiOutage];

type ApiStatus = {
  outage: ApiOutage | undefined;
  slow: boolean;
  loadingPageShown: boolean;
};

export const API_GIVE_UP_AFTER_MS = 90_000;
const SLOW_AFTER_MS = 5000;
const SLOW_HIDES_AFTER_QUIET_MS = 2000;
const LONGEST_HEALTH_CHECK_GAP_MS = 30_000;
const HEALTH_CHECK_GAPS_MS = [5000, 10_000, 20_000, LONGEST_HEALTH_CHECK_GAP_MS] as const;
const dbOk = healthResponseSchema.shape.db.enum.ok;

let status: ApiStatus = { outage: undefined, slow: false, loadingPageShown: false };
const statusListeners = new Set<() => void>();
const recoveryListeners = new Set<() => void>();
let requestsInFlight = 0;
let loadingPages = 0;
let slowHides: ReturnType<typeof setTimeout> | undefined;
let wasApiCalled = false;
let nextGap = 0;
let nextCheck: ReturnType<typeof setTimeout> | undefined;
let checkInFlight: Promise<void> | undefined;

function setStatus(changes: Partial<ApiStatus>) {
  status = { ...status, ...changes };
  statusListeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

export function useApiStatus() {
  return useSyncExternalStore(subscribe, () => status);
}

export function onApiRecovered(listener: () => void) {
  recoveryListeners.add(listener);
  return () => {
    recoveryListeners.delete(listener);
  };
}

export function noteApiCalled() {
  wasApiCalled = true;
}

export function unreachableOutage(): ApiOutage {
  return navigator.onLine ? apiOutage.unreachable : apiOutage.offline;
}

function recover() {
  stopPolling();
  setStatus({ outage: undefined });
  recoveryListeners.forEach((listener) => listener());
}

export function noteApiAnswered() {
  if (status.outage && navigator.onLine) {
    recover();
  }
}

async function outageFromHealthCheck(): Promise<ApiOutage | undefined> {
  if (!navigator.onLine) {
    return apiOutage.offline;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_GIVE_UP_AFTER_MS);
  const response = await fetch(`${apiBaseUrl}/api/health`, { cache: 'no-store', signal: controller.signal }).catch(
    () => undefined,
  );
  const body: unknown = await response?.json().catch(() => undefined);
  clearTimeout(timer);
  const health = healthResponseSchema.safeParse(body);
  if (!response?.ok || !health.success) {
    return unreachableOutage();
  }
  return health.data.db === dbOk ? undefined : apiOutage.dbDown;
}

function stopPolling() {
  clearTimeout(nextCheck);
  nextCheck = undefined;
}

function scheduleCheck() {
  stopPolling();
  if (!status.outage || status.outage === apiOutage.offline || document.visibilityState === 'hidden') {
    return;
  }
  const gap = HEALTH_CHECK_GAPS_MS[nextGap] ?? LONGEST_HEALTH_CHECK_GAP_MS;
  nextGap += 1;
  nextCheck = setTimeout(() => void checkHealth(), gap);
}

async function runCheck() {
  stopPolling();
  const outage = await outageFromHealthCheck();
  if (!status.outage) {
    return;
  }
  if (!outage) {
    recover();
    return;
  }
  setStatus({ outage });
  scheduleCheck();
}

function checkHealth() {
  checkInFlight ??= runCheck().finally(() => {
    checkInFlight = undefined;
  });
  return checkInFlight;
}

export function reportApiOutage(outage: ApiOutage) {
  if (!status.outage) {
    nextGap = 0;
  }
  setStatus({ outage });
  if (!nextCheck && !checkInFlight) {
    scheduleCheck();
  }
}

export function outageBehindServerError() {
  return outageFromHealthCheck();
}

export function checkApiNow() {
  nextGap = 0;
  return checkHealth();
}

function checkWhenBackOnTab() {
  if (document.visibilityState === 'hidden') {
    stopPolling();
    return;
  }
  if (status.outage) {
    void checkHealth();
  }
}

function checkWhenBackOnline() {
  if (status.outage) {
    void checkApiNow();
  }
}

function reportOffline() {
  if (wasApiCalled) {
    reportApiOutage(apiOutage.offline);
  }
}

export function watchBrowserConnection() {
  document.addEventListener('visibilitychange', checkWhenBackOnTab);
  addEventListener('online', checkWhenBackOnline);
  addEventListener('offline', reportOffline);
  return () => {
    document.removeEventListener('visibilitychange', checkWhenBackOnTab);
    removeEventListener('online', checkWhenBackOnline);
    removeEventListener('offline', reportOffline);
  };
}

export function showLoadingPage() {
  loadingPages += 1;
  setStatus({ loadingPageShown: true });
  return () => {
    loadingPages -= 1;
    if (loadingPages > 0) {
      return;
    }
    if (requestsInFlight === 0) {
      clearTimeout(slowHides);
    }
    setStatus({ loadingPageShown: false, slow: status.slow && requestsInFlight > 0 });
  };
}

function hideSlowOnceQuiet() {
  if (requestsInFlight > 0 || !status.slow) {
    return;
  }
  slowHides = setTimeout(() => setStatus({ slow: false }), SLOW_HIDES_AFTER_QUIET_MS);
}

export function whileTrackingSlowRequest<T>(request: Promise<T>): Promise<T> {
  requestsInFlight += 1;
  clearTimeout(slowHides);
  const timer = setTimeout(() => setStatus({ slow: true }), SLOW_AFTER_MS);
  return request.finally(() => {
    clearTimeout(timer);
    requestsInFlight -= 1;
    hideSlowOnceQuiet();
  });
}
