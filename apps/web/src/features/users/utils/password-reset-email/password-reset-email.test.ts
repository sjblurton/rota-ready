import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestPasswordReset, RESET_ANSWER_AFTER_MS } from './password-reset-email';

function authResponse(status: number, body: object) {
  return () => Promise.resolve(Response.json(body, { status }));
}

const failure = (status: number, code: string) =>
  authResponse(status, { code, error_code: code, msg: 'Something from Supabase' });

describe('requestPasswordReset', () => {
  let answer: unknown;
  let isAnswered: boolean;

  function ask(respond: () => Promise<Response>) {
    vi.stubGlobal('fetch', vi.fn(respond));
    isAnswered = false;
    void requestPasswordReset('ana@example.com').then((error) => {
      answer = error && (error.code ?? error.status);
      isAnswered = true;
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('location', { origin: 'https://rotaready.dev' });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe.each([
    { scenario: 'the email is sent', respond: authResponse(200, {}) },
    { scenario: 'this address asked a moment ago', respond: failure(429, 'over_email_send_rate_limit') },
    { scenario: 'the email could not be sent', respond: failure(500, 'unexpected_failure') },
    { scenario: 'the sender may not email this address', respond: failure(400, 'email_address_not_authorized') },
    { scenario: 'Supabase never answers', respond: () => new Promise<Response>(() => {}) },
  ])('when $scenario', ({ respond }) => {
    beforeEach(async () => {
      ask(respond);
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS - 1);
    });

    it('has not answered before the fixed time', () => {
      expect(isAnswered).toBe(false);
    });

    it('answers at the fixed time with no error', async () => {
      await vi.advanceTimersByTimeAsync(1);
      expect({ isAnswered, answer }).toEqual({ isAnswered: true, answer: null });
    });
  });

  describe.each([
    {
      scenario: 'one caller asks too often',
      respond: failure(429, 'over_request_rate_limit'),
      shown: 'over_request_rate_limit',
    },
    {
      scenario: 'the browser cannot reach Supabase',
      respond: () => Promise.reject(new TypeError('offline')),
      shown: 0,
    },
  ])('when $scenario', ({ respond, shown }) => {
    beforeEach(async () => {
      ask(respond);
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS);
    });

    it('answers with that error', () => {
      expect(answer).toBe(shown);
    });
  });
});
