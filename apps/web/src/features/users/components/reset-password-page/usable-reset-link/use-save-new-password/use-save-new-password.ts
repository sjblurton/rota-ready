import { isAuthRetryableFetchError, isAuthSessionMissingError } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { forgetViewedWeeks } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import type { ResetTokenLink } from '@/features/users/utils/reset-password-link/reset-password-link';
import { supabase } from '@/lib/supabase/supabase';

let accepted: { tokenHash: string; userId: string } | null = null;

export function useSaveNewPassword(link: ResetTokenLink) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function showExpired() {
    accepted = null;
    await navigate({ to: '/reset-password', replace: true, state: { resetPassword: 'expired' } });
  }

  async function isStillTheLinksUser(userId: string) {
    const { data, error } = await supabase.auth.getSession();
    if (isAuthRetryableFetchError(error)) {
      formMessageOrToast(t, error.code);
      return false;
    }
    if (data.session?.user.id !== userId) {
      await showExpired();
      return false;
    }
    return true;
  }

  async function acceptLink() {
    if (accepted?.tokenHash === link.tokenHash) {
      return isStillTheLinksUser(accepted.userId);
    }
    const { data, error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: link.tokenHash });
    if (error?.code === 'otp_expired') {
      await showExpired();
      return false;
    }
    if (error || !data.user) {
      formMessageOrToast(t, error?.code);
      return false;
    }
    accepted = { tokenHash: link.tokenHash, userId: data.user.id };
    return true;
  }

  return async function saveNewPassword(password: string): Promise<string | null> {
    if (!(await acceptLink())) {
      return null;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (isAuthSessionMissingError(error)) {
      await showExpired();
      return null;
    }
    if (error && error.code !== 'same_password') {
      return formMessageOrToast(t, error.code);
    }
    accepted = null;
    forgetViewedWeeks();
    queryClient.clear();
    await navigate({ to: '/', replace: true });
    return null;
  };
}
