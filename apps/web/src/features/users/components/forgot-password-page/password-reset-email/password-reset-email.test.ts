import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestPasswordReset, RESET_ANSWER_AFTER_MS } from './password-reset-email';

function authResponse(status: number, body: object) {
  return () => Promise.resolve(Response.json(body, { status }));
}

const failure = (status: number, code: string) =>
  authResponse(status, { code, error_code: code, msg: 'Something from Supabase' });

function after(milliseconds: number, respond: () => Promise<Response>) {
  return () => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)).then(respond);
}

const offline = () => Promise.reject(new TypeError('offline'));

describe('requestPasswordReset', () => {
  let shown: unknown[];

  function ask(respond: () => Promise<Response>) {
    vi.stubGlobal('fetch', vi.fn(respond));
    shown = [];
    void requestPasswordReset({
      email: 'ana@example.com',
      showSent: () => {
        shown.push('sent');
      },
      showFailure: (code = 'no code') => {
        shown.push(code);
      },
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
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
    { scenario: 'Supabase has not answered yet', respond: () => new Promise<Response>(() => {}) },
  ])('when $scenario', ({ respond }) => {
    beforeEach(async () => {
      ask(respond);
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS - 1);
    });

    it('shows nothing before the fixed time', () => {
      expect(shown).toEqual([]);
    });

    it('says it was sent at the fixed time', async () => {
      await vi.advanceTimersByTimeAsync(1);
      expect(shown).toEqual(['sent']);
    });
  });

  describe.each([
    { scenario: 'one caller asks too often', respond: failure(429, 'over_request_rate_limit') },
    { scenario: 'the browser cannot reach Supabase', respond: offline },
    { scenario: 'the gateway answers 502', respond: authResponse(502, {}) },
    { scenario: 'the gateway answers 503', respond: authResponse(503, {}) },
    { scenario: 'the gateway answers 504', respond: authResponse(504, {}) },
  ])('when $scenario', ({ respond }) => {
    beforeEach(async () => {
      ask(respond);
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS);
    });

    it('shows the failure and never says it was sent', () => {
      expect(shown).toHaveLength(1);
      expect(shown).not.toContain('sent');
    });
  });

  describe('when the request fails after the fixed time', () => {
    beforeEach(async () => {
      ask(after(RESET_ANSWER_AFTER_MS * 3, offline));
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS * 30);
    });

    it('shows the failure after saying it was sent', () => {
      expect(shown).toEqual(['sent', 'no code']);
    });
  });
});
