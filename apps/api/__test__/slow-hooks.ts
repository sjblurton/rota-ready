import { vi } from 'vitest';

const SLOW_HOOK_TIMEOUT_MS = 120_000;

export function allowSlowHooks() {
  vi.setConfig({ hookTimeout: SLOW_HOOK_TIMEOUT_MS });
}
