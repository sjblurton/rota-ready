import { credentialsSchema } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Input } from '@/components/input/input';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Card, CardContent, CardFooter, CardHeader } from '@/shadcn/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { requestPasswordReset } from './password-reset-email/password-reset-email';

const emailOnlySchema = credentialsSchema.pick({ email: true });

export function ForgotPasswordPage({ isAfterExpiredLink = false }: { isAfterExpiredLink?: boolean }) {
  const { t } = useTranslation();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;
  const isExpiredShown = isAfterExpiredLink && !sentTo;

  function onSubmit({ email }: { email: string }) {
    return requestPasswordReset({
      email,
      showSent: () => setSentTo(email),
      showFailure: (code) => {
        setSentTo(null);
        formMessageOrToast(t, code);
      },
    });
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col p-6 sm:pt-16">
      <Card>
        <CardHeader>
          <PageCardTitle>
            {isExpiredShown ? t('auth.resetPassword.expiredTitle') : t('auth.forgotPassword.title')}
          </PageCardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <p className="text-sm text-muted-foreground">
            {isExpiredShown ? t('auth.resetPassword.expiredDescription') : t('auth.forgotPassword.description')}
          </p>
          {sentTo && (
            <Alert role="status">
              <AlertDescription>{t('auth.forgotPassword.sent', { email: sentTo })}</AlertDescription>
            </Alert>
          )}
          <form
            noValidate
            className="flex flex-col gap-6"
            onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
          >
            <FieldGroup>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="email">{t('auth.email')}</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  aria-invalid={!!errors.email}
                  aria-describedby="email-error"
                  {...form.register('email')}
                />
                <FieldError id="email-error" errors={[errors.email]} />
              </Field>
            </FieldGroup>
            <FullSizeButton type="submit" disabled={isSubmitting}>
              {t('auth.forgotPassword.submit')}
            </FullSizeButton>
          </form>
        </CardContent>
        <CardFooter className="justify-center">
          <FullSizeButton asChild variant="link">
            <Link to="/login">{t('auth.forgotPassword.backToLogIn')}</Link>
          </FullSizeButton>
        </CardFooter>
      </Card>
    </main>
  );
}
