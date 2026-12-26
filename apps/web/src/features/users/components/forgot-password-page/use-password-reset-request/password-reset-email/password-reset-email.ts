import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/supabase';

export const RESET_ANSWER_AFTER_MS = 2000;

const STATUSES_A_SLOW_OR_FAILED_EMAIL_GIVES = new Set([500, 501, 504]);

function canHappenForAnyAddress(error: AuthError) {
  if (error.code === 'over_request_rate_limit') {
    return true;
  }
  return isAuthRetryableFetchError(error) && !STATUSES_A_SLOW_OR_FAILED_EMAIL_GIVES.has(error.status);
}

type RequestPasswordResetArguments = {
  email: string;
  showSent: () => void;
  showFailure: (code: string | undefined) => void;
};

export function passwordResetRequester() {
  let latest = 0;

  async function request({ email, showSent, showFailure }: RequestPasswordResetArguments) {
    latest += 1;
    const mine = latest;
    const answer = { hasFailed: false };
    void supabase.auth.resetPasswordForEmail(email).then(({ error }) => {
      if (!error || !canHappenForAnyAddress(error)) {
        return;
      }
      answer.hasFailed = true;
      if (mine === latest) {
        showFailure(error.code);
      }
    });
    await new Promise<void>((resolve) => setTimeout(resolve, RESET_ANSWER_AFTER_MS));
    if (mine !== latest || answer.hasFailed) {
      return;
    }
    showSent();
  }

  function close() {
    latest += 1;
  }

  return { request, close };
}
