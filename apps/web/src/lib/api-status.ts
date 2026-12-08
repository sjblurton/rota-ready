import { healthResponseSchema } from '@rota-ready/shared';
import { useSyncExternalStore } from 'react';
import { apiBaseUrl } from './api-base-url';

export const apiOutage = {
  unreachable: 'unreachable',
  dbDown: 'dbDown',
} as const;

export type ApiOutage = (typeof apiOutage)[keyof typeof apiOutage];

type ApiStatus = {
  outage: ApiOutage | undefined;
  startingUp: boolean;
};

const LONGEST_HEALTH_CHECK_GAP_MS = 30_000;
const HEALTH_CHECK_GAPS_MS = [5_000, 10_000, 20_000, LONGEST_HEALTH_CHECK_GAP_MS] as const;
const dbOk = healthResponseSchema.shape.db.enum.ok;
const HEALTH_CHECK_TIMEOUT_MS = 10_000;
const STARTING_UP_AFTER_MS = 5_000;

let status: ApiStatus = { outage: undefined, startingUp: false };
const statusListeners = new Set<() => void>();
const recoveryListeners = new Set<() => void>();
let slowRequests = 0;
let apiCalled = false;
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

async function outageFromHealthCheck(): Promise<ApiOutage | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS);
  const response = await fetch(`${apiBaseUrl}/api/health`, { signal: controller.signal }).catch(() => undefined);
  const body: unknown = await response?.json().catch(() => undefined);
  clearTimeout(timer);
  const health = healthResponseSchema.safeParse(body);
  if (!response?.ok || !health.success) return apiOutage.unreachable;
  return health.data.db === dbOk ? undefined : apiOutage.dbDown;
}

function stopPolling() {
  clearTimeout(nextCheck);
  nextCheck = undefined;
}

function scheduleCheck() {
  stopPolling();
  if (!status.outage || document.visibilityState === 'hidden') return;
  const gap = HEALTH_CHECK_GAPS_MS[nextGap] ?? LONGEST_HEALTH_CHECK_GAP_MS;
  nextGap += 1;
  nextCheck = setTimeout(() => void checkHealth(), gap);
}

async function runCheck() {
  stopPolling();
  const outage = await outageFromHealthCheck();
  if (!status.outage) return;
  if (!outage) {
    setStatus({ outage: undefined });
    recoveryListeners.forEach((listener) => listener());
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
  const wasUp = !status.outage;
  setStatus({ outage });
  if (!wasUp) return;
  nextGap = 0;
  scheduleCheck();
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
  if (status.outage) void checkHealth();
}

function checkWhenBackOnline() {
  if (status.outage) void checkHealth();
}

function reportOffline() {
  if (apiCalled) reportApiOutage(apiOutage.unreachable);
}

export function watchBrowserConnection() {
  document.addEventListener('visibilitychange', checkWhenBackOnTab);
  window.addEventListener('online', checkWhenBackOnline);
  window.addEventListener('offline', reportOffline);
  return () => {
    document.removeEventListener('visibilitychange', checkWhenBackOnTab);
    window.removeEventListener('online', checkWhenBackOnline);
    window.removeEventListener('offline', reportOffline);
  };
}

export function whileTrackingSlowRequest<T>(request: Promise<T>): Promise<T> {
  apiCalled = true;
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    slowRequests += 1;
    setStatus({ startingUp: true });
  }, STARTING_UP_AFTER_MS);
  return request.finally(() => {
    clearTimeout(timer);
    if (!slow) return;
    slowRequests -= 1;
    setStatus({ startingUp: slowRequests > 0 });
  });
}
