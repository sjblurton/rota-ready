import type { Credentials } from '@rota-ready/shared';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthForm } from '@/features/users/components/auth-form/auth-form';
import { CheckYourEmail } from '@/features/users/components/check-your-email/check-your-email';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { signUpWithConfirmation } from '@/features/users/utils/confirmation-email/confirmation-email';

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [emailToConfirm, setEmailToConfirm] = useState<string | null>(null);

  async function signUp(credentials: Credentials) {
    const { data, error } = await signUpWithConfirmation(credentials);
    if (error) {
      return formMessageOrToast(t, error.code);
    }
    if (data.session) {
      await navigate({ to: '/' });
    } else {
      setEmailToConfirm(credentials.email);
    }
    return null;
  }

  if (emailToConfirm) {
    return (
      <CheckYourEmail
        email={emailToConfirm}
        reason="justSignedUp"
        onUseDifferentEmail={() => setEmailToConfirm(null)}
      />
    );
  }

  return <AuthForm mode="signUp" authenticate={signUp} />;
}
