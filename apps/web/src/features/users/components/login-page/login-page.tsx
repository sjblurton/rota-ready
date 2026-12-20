import type { Credentials } from '@rota-ready/shared';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { forgetViewedWeeks } from '@/features/rota/utils/last-viewed-week/last-viewed-week';
import { AuthForm } from '@/features/users/components/auth-form/auth-form';
import { CheckYourEmail } from '@/features/users/components/check-your-email/check-your-email';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { supabase } from '@/lib/supabase/supabase';

export function LoginPage({ sessionEnded }: { sessionEnded: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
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
    await navigate({ to: '/' });
    return null;
  }

  if (emailToConfirm) {
    return (
      <CheckYourEmail
        email={emailToConfirm}
        reason="triedToLogIn"
        onUseDifferentEmail={() => setEmailToConfirm(null)}
      />
    );
  }

  return <AuthForm mode="logIn" authenticate={logIn} sessionEnded={sessionEnded} />;
}
