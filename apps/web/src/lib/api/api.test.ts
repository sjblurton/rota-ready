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

function signedOutAndOnline(fetch: typeof neverAnswered) {
  vi.stubGlobal('fetch', vi.fn(fetch));
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('document', { visibilityState: 'hidden' });
  supabase.accessToken = () => Promise.resolve(undefined);
}

function signedInNever() {
  supabase.accessToken = () => new Promise<never>(() => {});
  vi.unstubAllGlobals();
}

describe('when a stream is never answered', () => {
  let failure: unknown;

  beforeEach(() => {
    vi.useFakeTimers();
    signedOutAndOnline(neverAnswered);
    failure = undefined;
    apiPostStream('/api/venues', {}, new AbortController().signal).catch((error: unknown) => {
      failure = error;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    signedInNever();
  });

  describe('when 89,999 milliseconds have passed', () => {
    beforeEach(async () => {
      await vi.advanceTimersByTimeAsync(89_999);
    });

    it('is still waiting', () => {
      expect(failure).toBeUndefined();
    });
  });

  describe('when 90 seconds have passed', () => {
    beforeEach(async () => {
      await vi.advanceTimersByTimeAsync(90_000);
    });

    it('fails as an outage does', () => {
      expect(isApiDown(failure)).toBe(true);
    });
  });
});

describe('when a stream is answered', () => {
  const iterator = Object.getOwnPropertyDescriptor(ReadableStream.prototype, Symbol.asyncIterator);
  let caller: AbortController;
  let sent: AbortSignal | undefined;
  let stopsListening: ReturnType<typeof vi.spyOn>;

  function answered(_url: string, { signal }: { signal: AbortSignal }) {
    sent = signal;
    return Promise.resolve(new Response('one'));
  }

  async function read() {
    const stream = await apiPostStream('/api/venues', {}, caller.signal);
    const first = await stream.next();
    const end = await stream.next();
    return [first.value, end.done];
  }

  beforeEach(() => {
    signedOutAndOnline(answered);
    caller = new AbortController();
    stopsListening = vi.spyOn(caller.signal, 'removeEventListener');
  });

  afterEach(signedInNever);

  describe('when the browser cannot iterate a ReadableStream', () => {
    let chunks: unknown[];

    beforeEach(async () => {
      Reflect.deleteProperty(ReadableStream.prototype, Symbol.asyncIterator);
      chunks = await read();
    });

    afterEach(() => {
      if (iterator) {
        Object.defineProperty(ReadableStream.prototype, Symbol.asyncIterator, iterator);
      }
    });

    it('reads the answer', () => {
      expect(chunks).toEqual(['one', true]);
    });
  });

  describe('when the browser has no AbortSignal.any', () => {
    let chunks: unknown[];

    beforeEach(async () => {
      vi.spyOn(AbortSignal, 'any').mockImplementation(() => {
        throw new TypeError('AbortSignal.any is not a function');
      });
      chunks = await read();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('reads the answer', () => {
      expect(chunks).toEqual(['one', true]);
    });
  });

  describe('when the caller aborts while it is being read', () => {
    beforeEach(async () => {
      await apiPostStream('/api/venues', {}, caller.signal);
      caller.abort();
    });

    it('aborts the request', () => {
      expect(sent?.aborted).toBe(true);
    });
  });

  describe('when the caller had aborted already', () => {
    beforeEach(async () => {
      caller.abort();
      await apiPostStream('/api/venues', {}, caller.signal);
    });

    it('sends an aborted request', () => {
      expect(sent?.aborted).toBe(true);
    });
  });

  describe('when it has been read to the end', () => {
    beforeEach(async () => {
      await read();
    });

    it('stops listening to the caller', () => {
      expect(stopsListening).toHaveBeenCalledWith('abort', expect.any(Function));
    });
  });
});
