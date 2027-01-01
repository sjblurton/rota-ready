import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiPost, apiPostStream, isApiDown } from './api';

const supabase = vi.hoisted(() => ({ accessToken: () => new Promise<string | undefined>(() => {}) }));

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => supabase.accessToken() }));

describe('when the sign-in token never arrives', () => {
  const fetch = vi.fn();
  let failure: unknown;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    failure = undefined;
    apiPost('/api/venues', {}, z.unknown()).catch((error: unknown) => {
      failure = error;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is still waiting just before 90 seconds', async () => {
    await vi.advanceTimersByTimeAsync(89_999);

    expect(failure).toBeUndefined();
  });

  describe('when 90 seconds have passed', () => {
    beforeEach(async () => {
      await vi.advanceTimersByTimeAsync(90_000);
    });

    it('fails as an outage does', () => {
      expect(isApiDown(failure)).toBe(true);
    });

    it('sends nothing', () => {
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});

function neverAnswered(_url: string, { signal }: { signal: AbortSignal }) {
  return new Promise<Response>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason as Error));
  });
}

describe('when a stream is never answered', () => {
  let failure: unknown;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(neverAnswered));
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    supabase.accessToken = () => Promise.resolve(undefined);
    failure = undefined;
    apiPostStream('/api/venues', {}, new AbortController().signal).catch((error: unknown) => {
      failure = error;
    });
  });

  afterEach(() => {
    supabase.accessToken = () => new Promise<never>(() => {});
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is still waiting just before 90 seconds', async () => {
    await vi.advanceTimersByTimeAsync(89_999);

    expect(failure).toBeUndefined();
  });

  it('fails as an outage does after 90 seconds', async () => {
    await vi.advanceTimersByTimeAsync(90_000);

    expect(isApiDown(failure)).toBe(true);
  });
});
