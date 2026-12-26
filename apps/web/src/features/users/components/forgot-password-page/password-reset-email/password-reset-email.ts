import type { AuthError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/supabase';

export const RESET_ANSWER_AFTER_MS = 2000;

const GATEWAY_STATUSES = new Set([0, 502, 503, 504]);

function canHappenForAnyAddress({ code, status = 0 }: AuthError) {
  return code === 'over_request_rate_limit' || GATEWAY_STATUSES.has(status);
}

type RequestPasswordResetArguments = {
  email: string;
  showSent: () => void;
  showFailure: (code: string | undefined) => void;
};

export async function requestPasswordReset({ email, showSent, showFailure }: RequestPasswordResetArguments) {
  const request = { hasFailed: false };
  void supabase.auth.resetPasswordForEmail(email).then(({ error }) => {
    if (!error || !canHappenForAnyAddress(error)) {
      return;
    }
    request.hasFailed = true;
    showFailure(error.code);
  });
  await new Promise<void>((resolve) => setTimeout(resolve, RESET_ANSWER_AFTER_MS));
  if (request.hasFailed) {
    return;
  }
  showSent();
}
