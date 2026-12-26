import { credentialsSchema } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Input } from '@/components/input/input';
import { formMessageOrToast } from '@/features/users/utils/auth-error-message/auth-error-message';
import { requestPasswordReset } from '@/features/users/utils/password-reset-email/password-reset-email';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';

const emailOnlySchema = credentialsSchema.pick({ email: true });

export function RequestResetForm() {
  const { t } = useTranslation();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ email }: { email: string }) {
    setSentTo(null);
    const error = await requestPasswordReset(email);
    if (error) {
      formMessageOrToast(t, error.code);
    } else {
      setSentTo(email);
    }
  }

  return (
    <>
      {sentTo && (
        <Alert role="status">
          <AlertDescription>{t('auth.forgotPassword.sent', { email: sentTo })}</AlertDescription>
        </Alert>
      )}
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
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
    </>
  );
}
