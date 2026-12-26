import { isAuthSessionMissingError } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { forgetViewedWeeks } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import type { ResetPasswordLink } from '@/features/users/utils/reset-password-link/reset-password-link';
import { supabase } from '@/lib/supabase/supabase';

export function useSaveNewPassword(link: Exclude<ResetPasswordLink, 'expired'>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  function show(resetPassword: ResetPasswordLink) {
    return navigate({ to: '/reset-password', replace: true, state: { resetPassword } });
  }

  async function userOfTheLink() {
    if ('userId' in link) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id !== link.userId) {
        await show('expired');
        return null;
      }
      return link.userId;
    }
    const { data, error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: link.tokenHash });
    if (error?.code === 'otp_expired') {
      await show('expired');
      return null;
    }
    if (error || !data.user) {
      formMessageOrToast(t, error?.code);
      return null;
    }
    await show({ userId: data.user.id });
    return data.user.id;
  }

  return async function saveNewPassword(password: string): Promise<string | null> {
    if (!(await userOfTheLink())) {
      return null;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (isAuthSessionMissingError(error)) {
      await show('expired');
      return null;
    }
    if (error) {
      return formMessageOrToast(t, error.code);
    }
    forgetViewedWeeks();
    queryClient.clear();
    await navigate({ to: '/' });
    return null;
  };
}
