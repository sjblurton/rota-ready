import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiGet, apiPost, isApiDown } from './api';

const accessToken = vi.hoisted(() => vi.fn<() => Promise<string>>());

vi.mock('@/lib/supabase/supabase', () => ({ accessToken }));

describe('when the sign-in token never arrives', () => {
  const fetch = vi.fn();
  let failure: unknown;

  beforeEach(() => {
    accessToken.mockReturnValue(new Promise<never>(() => {}));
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

function answerWhoseBodyNeverEnds(_url: string, { signal }: { signal: AbortSignal }) {
  const body = new ReadableStream({
    start(controller) {
      signal.addEventListener('abort', () => controller.error(signal.reason));
    },
  });
  return Promise.resolve(new Response(body));
}

describe('when the caller cancels while the answer is still being read', () => {
  let failure: unknown;

  beforeEach(async () => {
    accessToken.mockResolvedValue('token');
    vi.stubGlobal('fetch', answerWhoseBodyNeverEnds);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    const caller = new AbortController();
    const request = apiGet('/api/venues', z.unknown(), caller.signal).catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 20));
    caller.abort();
    failure = await request;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is not an outage', () => {
    expect(isApiDown(failure)).toBe(false);
  });
});
