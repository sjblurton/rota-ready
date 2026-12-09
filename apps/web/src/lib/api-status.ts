import { healthResponseSchema } from '@rota-ready/shared';
import { useSyncExternalStore } from 'react';
import { apiBaseUrl } from './api-base-url';
import { apiSleeps } from './api-sleeps';
import { keepAwakePingDelayMs, waitRulesFor, type WaitRules } from './api-wait-rules';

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

let status: ApiStatus = { outage: undefined, startingUp: false };
const statusListeners = new Set<() => void>();
const recoveryListeners = new Set<() => void>();
let slowRequests = 0;
let apiCalled = false;
let nextGap = 0;
let nextCheck: ReturnType<typeof setTimeout> | undefined;
let checkInFlight: Promise<void> | undefined;
let lastCalledAt: number | undefined;
let lastAnsweredAt: number | undefined;
let keepAwakePing: ReturnType<typeof setTimeout> | undefined;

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

function stopKeepingAwake() {
  clearTimeout(keepAwakePing);
  keepAwakePing = undefined;
}

function keepAwake() {
  stopKeepingAwake();
  if (status.outage || document.visibilityState === 'hidden') return;
  const delay = keepAwakePingDelayMs({ apiSleeps, lastCalledAt, now: Date.now() });
  if (delay === undefined) return;
  keepAwakePing = setTimeout(() => void outageFromHealthCheck(), delay);
}

function noteApiCalled() {
  apiCalled = true;
  lastCalledAt = Date.now();
  keepAwake();
}

export function noteApiAnswered() {
  lastAnsweredAt = Date.now();
}

export function startApiCall(): WaitRules {
  const rules = waitRulesFor({ apiSleeps, lastAnsweredAt, now: Date.now() });
  noteApiCalled();
  return rules;
}

async function outageFromHealthCheck(): Promise<ApiOutage | undefined> {
  noteApiCalled();
  if (!navigator.onLine) return apiOutage.unreachable;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS);
  const response = await fetch(`${apiBaseUrl}/api/health`, { cache: 'no-store', signal: controller.signal }).catch(() => undefined);
  const body: unknown = await response?.json().catch(() => undefined);
  clearTimeout(timer);
  if (response?.ok) noteApiAnswered();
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
    keepAwake();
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
  stopKeepingAwake();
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
    stopKeepingAwake();
    return;
  }
  if (status.outage) void checkHealth();
  keepAwake();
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

export function whileTrackingSlowRequest<T>(request: Promise<T>, startingUpAfterMs: number | undefined): Promise<T> {
  if (startingUpAfterMs === undefined) return request;
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    slowRequests += 1;
    setStatus({ startingUp: true });
  }, startingUpAfterMs);
  return request.finally(() => {
    clearTimeout(timer);
    if (!slow) return;
    slowRequests -= 1;
    setStatus({ startingUp: slowRequests > 0 });
  });
}
