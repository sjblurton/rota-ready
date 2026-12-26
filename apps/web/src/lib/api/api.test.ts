import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiPost, isApiDown } from './api';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => new Promise<never>(() => {}) }));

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
