import { toast } from 'sonner';
import { beforeEach, describe, expect, it } from 'vitest';
import { formMessageOrToast } from './auth-error-message';
import { i18n } from '@/i18n/i18n';

function toastTitlesSince(earlierCount: number) {
  return toast
    .getHistory()
    .slice(earlierCount)
    .map((entry) => ('title' in entry ? entry.title : undefined));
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
    let earlierToasts: number;

    beforeEach(() => {
      earlierToasts = toast.getHistory().length;
      formMessage = formMessageOrToast(i18n.t, code);
    });

    it('puts nothing on the form', () => {
      expect(formMessage).toBeNull();
    });

    it('says it in a toast', () => {
      expect(toastTitlesSince(earlierToasts)).toEqual([i18n.t(key)]);
    });
  });
});
