import type { Credentials } from '@rota-ready/shared';
import { supabase } from '@/lib/supabase/supabase';

function confirmationLinkLandsOn() {
  return `${window.location.origin}/confirm-email`;
}

export function signUpWithConfirmation(credentials: Credentials) {
  return supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: confirmationLinkLandsOn() } });
}

export function resendConfirmationEmail(email: string) {
  return supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: confirmationLinkLandsOn() } });
}
