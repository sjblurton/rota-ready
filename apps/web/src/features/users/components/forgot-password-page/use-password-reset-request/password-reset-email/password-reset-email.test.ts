import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { passwordResetRequester, RESET_ANSWER_AFTER_MS } from './password-reset-email';

function authResponse(status: number, body: object) {
  return () => Promise.resolve(Response.json(body, { status }));
}

const failure = (status: number, code: string) =>
  authResponse(status, { code, error_code: code, msg: 'Something from Supabase' });

function after(milliseconds: number, respond: () => Promise<Response>) {
  return () => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)).then(respond);
}

const offline = () => Promise.reject(new TypeError('offline'));

describe('passwordResetRequester', () => {
  let shown: unknown[];
  let requester: ReturnType<typeof passwordResetRequester>;

  function ask(respond: () => Promise<Response>, email = 'ana@example.com') {
    vi.stubGlobal('fetch', vi.fn(respond));
    void requester.request({
      email,
      showSent: () => {
        shown.push(`sent to ${email}`);
      },
      showFailure: (code = 'no code') => {
        shown.push(code);
      },
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    shown = [];
    requester = passwordResetRequester();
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
    { scenario: 'Supabase answers 501', respond: authResponse(501, {}) },
    { scenario: 'Supabase gives up on a slow email with a 504', respond: authResponse(504, {}) },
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
      expect(shown).toEqual(['sent to ana@example.com']);
    });
  });

  describe.each([
    { scenario: 'one caller asks too often', respond: failure(429, 'over_request_rate_limit') },
    { scenario: 'the browser cannot reach Supabase', respond: offline },
    { scenario: 'the gateway answers 502', respond: authResponse(502, {}) },
    { scenario: 'the gateway answers 503', respond: authResponse(503, {}) },
    { scenario: 'Cloudflare answers 520', respond: authResponse(520, {}) },
    { scenario: 'Cloudflare answers 522', respond: authResponse(522, {}) },
    { scenario: 'Cloudflare answers 530', respond: authResponse(530, {}) },
    { scenario: 'the key is refused before Auth', respond: authResponse(401, { message: 'Invalid API key' }) },
    { scenario: 'the project is paused', respond: authResponse(540, {}) },
    {
      scenario: 'a page that is not Auth answers',
      respond: () => Promise.resolve(new Response('<html>', { status: 540 })),
    },
  ])('when $scenario', ({ respond }) => {
    beforeEach(async () => {
      ask(respond);
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS);
    });

    it('shows the failure and never says it was sent', () => {
      expect(shown).toHaveLength(1);
      expect(shown).not.toContain('sent to ana@example.com');
    });
  });

  describe('when the request fails after the fixed time', () => {
    beforeEach(async () => {
      ask(after(RESET_ANSWER_AFTER_MS * 3, offline));
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS * 30);
    });

    it('shows the failure after saying it was sent', () => {
      expect(shown).toEqual(['sent to ana@example.com', 'no code']);
    });
  });

  describe('when an earlier request fails after a later one', () => {
    beforeEach(async () => {
      ask(after(RESET_ANSWER_AFTER_MS * 3, offline), 'first@example.com');
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS);
      ask(authResponse(200, {}), 'second@example.com');
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS * 30);
    });

    it('leaves the later request on show', () => {
      expect(shown).toEqual(['sent to first@example.com', 'sent to second@example.com']);
    });
  });

  describe.each([
    { scenario: 'before the fixed time', leftAfter: 0, seen: [] },
    { scenario: 'before a late failure', leftAfter: RESET_ANSWER_AFTER_MS, seen: ['sent to ana@example.com'] },
  ])('when the page is left $scenario', ({ leftAfter, seen }) => {
    beforeEach(async () => {
      ask(after(RESET_ANSWER_AFTER_MS * 3, offline));
      await vi.advanceTimersByTimeAsync(leftAfter);
      requester.close();
      await vi.advanceTimersByTimeAsync(RESET_ANSWER_AFTER_MS * 30);
    });

    it('shows nothing more', () => {
      expect(shown).toEqual(seen);
    });
  });
});
