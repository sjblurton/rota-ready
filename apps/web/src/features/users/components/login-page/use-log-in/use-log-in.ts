import type { Credentials } from '@rota-ready/shared';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { forgetViewedWeeks } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { supabase } from '@/lib/supabase/supabase';
import { returnPath } from './return-path/return-path';

function useOpenAfterLogIn(returnTo: string | undefined) {
  const navigate = useNavigate();
  const router = useRouter();

  return async function openAfterLogIn() {
    const path = returnPath({ returnTo, origin: location.origin });
    if (path) {
      router.history.push(path);
      return;
    }
    await navigate({ to: '/' });
  };
}

export function useLogIn(returnTo: string | undefined) {
  const { t } = useTranslation();
  const openAfterLogIn = useOpenAfterLogIn(returnTo);
  const [emailToConfirm, setEmailToConfirm] = useState<string | null>(null);

  async function logIn(credentials: Credentials) {
    const { error } = await supabase.auth.signInWithPassword(credentials);
    if (error?.code === 'email_not_confirmed') {
      setEmailToConfirm(credentials.email);
      return null;
    }
    if (error) {
      return formMessageOrToast(t, error.code);
    }
    forgetViewedWeeks();
    await openAfterLogIn();
    return null;
  }

  return { logIn, emailToConfirm, forgetEmailToConfirm: () => setEmailToConfirm(null) };
}
