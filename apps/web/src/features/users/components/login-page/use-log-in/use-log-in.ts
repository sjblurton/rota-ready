import type { Credentials } from '@rota-ready/shared';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { forgetViewedWeeks } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { returnPath } from '@/features/users/utils/return-path/return-path';
import { supabase } from '@/lib/supabase/supabase';

function useOpenAfterLogIn(returnTo: string | undefined) {
  const navigate = useNavigate();

  return async function openAfterLogIn() {
    const path = returnPath({ returnTo, origin: location.origin });
    if (path) {
      await navigate({ href: path });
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
