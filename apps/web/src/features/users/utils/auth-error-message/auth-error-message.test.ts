import { toast } from 'sonner';
import { beforeEach, describe, expect, it } from 'vitest';
import { formMessageOrToast } from './auth-error-message';
import { i18n } from '@/i18n/i18n';

function lastToastTitle() {
  const last = toast.getHistory().at(-1);
  return last && 'title' in last ? last.title : undefined;
}

describe('formMessageOrToast', () => {
  let formMessage: string | null;

  describe.each([
    { scenario: 'a wrong email or password', code: 'invalid_credentials', key: 'auth.errors.invalidCredentials' },
    { scenario: 'a weak password', code: 'weak_password', key: 'auth.errors.weakPassword' },
    { scenario: 'an invalid email address', code: 'email_address_invalid', key: 'auth.errors.invalidEmail' },
  ] as const)('when Supabase reports $scenario', ({ code, key }) => {
    beforeEach(() => {
      formMessage = formMessageOrToast(i18n.t, code);
    });

    it('keeps the error on the form', () => {
      expect(formMessage).toBe(i18n.t(key));
    });
  });

  describe.each([
    { scenario: 'rate limiting', code: 'over_request_rate_limit', key: 'auth.errors.tooManyRequests' },
    { scenario: 'too many emails sent', code: 'over_email_send_rate_limit', key: 'auth.errors.tooManyRequests' },
    { scenario: 'a code we do not know', code: 'unexpected_failure', key: 'errors.generic' },
    { scenario: 'a code that is an object property name', code: 'toString', key: 'errors.generic' },
    { scenario: 'no code, as with a network failure', code: undefined, key: 'errors.generic' },
  ] as const)('when Supabase reports $scenario', ({ code, key }) => {
    beforeEach(() => {
      formMessage = formMessageOrToast(i18n.t, code);
    });

    it('puts nothing on the form', () => {
      expect(formMessage).toBeNull();
    });

    it('says it in a toast', () => {
      expect(lastToastTitle()).toBe(i18n.t(key));
    });
  });
});
