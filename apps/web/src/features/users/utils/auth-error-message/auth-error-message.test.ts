import { beforeEach, describe, expect, it } from 'vitest';
import { authErrorBelongsToForm } from './auth-error-message';

describe('authErrorBelongsToForm', () => {
  let doesBelong: boolean;

  describe.each([
    { scenario: 'a wrong email or password', code: 'invalid_credentials' },
    { scenario: 'a weak password', code: 'weak_password' },
    { scenario: 'the password they already had', code: 'same_password' },
    { scenario: 'an invalid email address', code: 'email_address_invalid' },
  ])('when Supabase reports $scenario', ({ code }) => {
    beforeEach(() => {
      doesBelong = authErrorBelongsToForm(code);
    });

    it('keeps the error on the form', () => {
      expect(doesBelong).toBe(true);
    });
  });

  describe.each([
    { scenario: 'rate limiting', code: 'over_request_rate_limit' },
    { scenario: 'too many emails sent', code: 'over_email_send_rate_limit' },
    { scenario: 'a code we do not know', code: 'unexpected_failure' },
    { scenario: 'a code that is an object property name', code: 'toString' },
    { scenario: 'no code, as with a network failure', code: undefined },
  ])('when Supabase reports $scenario', ({ code }) => {
    beforeEach(() => {
      doesBelong = authErrorBelongsToForm(code);
    });

    it('leaves the error for a toast', () => {
      expect(doesBelong).toBe(false);
    });
  });
});
