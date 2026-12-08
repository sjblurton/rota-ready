import type { Credentials } from '@rota-ready/shared';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AuthForm } from '@/features/users/auth-form';
import { formMessageOrToast } from '@/features/users/auth-error-message';
import { supabase } from '@/lib/supabase';

export function LoginPage({ sessionEnded }: { sessionEnded: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  async function logIn(credentials: Credentials) {
    const { error } = await supabase.auth.signInWithPassword(credentials);
    if (error) return formMessageOrToast(t, error.code);
    await navigate({ to: '/' });
    return null;
  }

  return (
    <AuthForm mode="logIn" authenticate={logIn} sessionEnded={sessionEnded} />
  );
}
