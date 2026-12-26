import type { AuthError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/supabase';

export const RESET_ANSWER_AFTER_MS = 2000;

function canHappenForAnyAddress({ code, status }: AuthError) {
  return code === 'over_request_rate_limit' || status === 0;
}

export async function requestPasswordReset(email: string): Promise<AuthError | null> {
  const sending = supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` });
  const answerTime = new Promise<void>((resolve) => setTimeout(resolve, RESET_ANSWER_AFTER_MS));
  const sent = await Promise.race([sending, answerTime]);
  await answerTime;
  const error = sent?.error;
  return error && canHappenForAnyAddress(error) ? error : null;
}
