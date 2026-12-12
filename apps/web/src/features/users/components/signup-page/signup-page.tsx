import type { Credentials } from '@rota-ready/shared';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { AuthForm } from '@/features/users/components/auth-form/auth-form';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { supabase } from '@/lib/supabase/supabase';

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  async function signUp(credentials: Credentials) {
    const { data, error } = await supabase.auth.signUp(credentials);
    if (error) return formMessageOrToast(t, error.code);
    if (data.session) await navigate({ to: '/' });
    else setAwaitingConfirmation(true);
    return null;
  }

  if (awaitingConfirmation) {
    return (
      <main className="mx-auto max-w-sm p-6 sm:pt-16">
        <Alert role="status">
          <AlertDescription>{t('auth.signUp.checkEmail')}</AlertDescription>
        </Alert>
      </main>
    );
  }

  return (
    <AuthForm mode="signUp" authenticate={signUp} />
  );
}
