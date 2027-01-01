import { credentialsSchema } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardFooter } from '@/components/card-footer/card-footer';
import { CardHeader } from '@/components/card-header/card-header';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { resendConfirmationEmail } from '@/features/users/utils/confirmation-email/confirmation-email';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

const emailOnlySchema = credentialsSchema.pick({ email: true });

export function ConfirmEmailPage() {
  const { t } = useTranslation();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ email }: { email: string }) {
    const { error } = await resendConfirmationEmail(email);
    if (!error) {
      setSentTo(email);
      return;
    }
    const message = formMessageOrToast(t, error.code);
    if (message) {
      form.setError('root', { message });
    }
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col p-6 sm:pt-16">
      <Card>
        <CardHeader>
          <PageCardTitle>{t('auth.confirmLink.title')}</PageCardTitle>
        </CardHeader>
        <CardContent layout="wide-stack">
          <p className="text-sm text-muted-foreground">{t('auth.confirmLink.description')}</p>
          {sentTo && (
            <Alert role="status">
              <AlertDescription>{t('auth.confirmLink.sent', { email: sentTo })}</AlertDescription>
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
              <FieldError>{errors.root?.message}</FieldError>
            </FieldGroup>
            <FullSizeButton type="submit" disabled={isSubmitting}>
              {t('auth.confirmLink.submit')}
            </FullSizeButton>
          </form>
        </CardContent>
        <CardFooter layout="prompt">
          {t('auth.confirmLink.alreadyConfirmed')}
          <Button variant="link" asChild>
            <Link to="/login">{t('auth.signUp.logInLink')}</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
