import { redirect, type ParsedLocation } from '@tanstack/react-router';
import { isOpenedFromSupabaseRecoveryLink, supabase } from '@/lib/supabase/supabase';

export type ResetPasswordLink = 'expired' | { tokenHash: string } | { userId: string };

declare module '@tanstack/react-router' {
  interface HistoryState {
    resetPassword?: ResetPasswordLink;
  }
}

function showResetPassword(resetPassword: ResetPasswordLink) {
  return redirect({ to: '/reset-password', replace: true, state: { resetPassword } });
}

export async function takeResetLinkOutOfAddress({ location }: { location: ParsedLocation }) {
  const tokenHash = new URLSearchParams(location.hash).get('token_hash');
  if (tokenHash) {
    throw showResetPassword({ tokenHash });
  }
  if (!isOpenedFromSupabaseRecoveryLink || location.state.resetPassword) {
    return;
  }
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    throw showResetPassword({ userId: data.session.user.id });
  }
}
