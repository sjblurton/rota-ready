import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shadcn/components/ui/card';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { resendConfirmationEmail } from '@/features/users/utils/confirmation-email/confirmation-email';

interface CheckYourEmailProps {
  email: string;
  reason: 'justSignedUp' | 'triedToLogIn';
  onUseDifferentEmail: () => void;
}

export function CheckYourEmail({ email, reason, onUseDifferentEmail }: CheckYourEmailProps) {
  const { t } = useTranslation();
  const [sending, setSending] = useState(false);
  const [sentAgain, setSentAgain] = useState(false);

  async function resend() {
    setSending(true);
    setSentAgain(false);
    const { error } = await resendConfirmationEmail(email);
    setSending(false);
    if (error) {
      formMessageOrToast(t, error.code);
    } else {
      setSentAgain(true);
    }
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col p-6 sm:pt-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">
            <h1>{reason === 'justSignedUp' ? t('auth.checkEmail.title') : t('auth.checkEmail.confirmFirstTitle')}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p>
            {reason === 'justSignedUp'
              ? t('auth.checkEmail.sentTo', { email })
              : t('auth.checkEmail.notConfirmed', { email })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('auth.checkEmail.nextStep')}
            {reason === 'justSignedUp' && ` ${t('auth.checkEmail.alreadyHaveAccount')}`}
          </p>
          {sentAgain && (
            <Alert role="status">
              <AlertDescription>{t('auth.checkEmail.sentAgain')}</AlertDescription>
            </Alert>
          )}
          <Button variant="outline" disabled={sending} onClick={() => void resend()}>
            {t('auth.checkEmail.resend')}
          </Button>
        </CardContent>
        <CardFooter className="justify-center">
          <Button variant="link" onClick={onUseDifferentEmail}>
            {t('auth.checkEmail.useDifferentEmail')}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
