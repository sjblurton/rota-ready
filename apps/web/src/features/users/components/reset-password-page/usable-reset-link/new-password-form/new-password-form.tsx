import { credentialsSchema } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Input } from '@/components/input/input';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';
import { Card, CardContent, CardHeader } from '@/shadcn/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';

const MINIMUM_PASSWORD_LENGTH = 6;

const passwordOnlySchema = z.object({
  password: credentialsSchema.shape.password.min(MINIMUM_PASSWORD_LENGTH, 'auth.errors.weakPassword'),
});

export function NewPasswordForm({ save }: { save: (password: string) => Promise<string | null> }) {
  const { t } = useTranslation();
  const form = useForm({ resolver: zodResolver(passwordOnlySchema), defaultValues: { password: '' } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ password }: { password: string }) {
    const message = await save(password);
    if (message) {
      form.setError('root', { message });
    }
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col p-6 sm:pt-16">
      <Card>
        <CardHeader>
          <PageCardTitle>{t('auth.resetPassword.title')}</PageCardTitle>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            className="flex flex-col gap-6"
            onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
          >
            <FieldGroup>
              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="password">{t('auth.resetPassword.password')}</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby="password-error"
                  {...form.register('password')}
                />
                <FieldError id="password-error" errors={[errors.password]} />
              </Field>
              <FieldError>{errors.root?.message}</FieldError>
            </FieldGroup>
            <FullSizeButton type="submit" disabled={isSubmitting}>
              {t('auth.resetPassword.submit')}
            </FullSizeButton>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
