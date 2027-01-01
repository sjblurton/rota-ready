import { credentialsSchema, type Credentials } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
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
import { PasswordInput } from '@/features/users/components/password-input/password-input';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

interface AuthFormProps {
  mode: 'logIn' | 'signUp';
  authenticate: (credentials: Credentials) => Promise<string | null>;
  sessionEnded?: boolean;
}

export function AuthForm({ mode, authenticate, sessionEnded = false }: AuthFormProps) {
  const { t } = useTranslation();
  const copy = (
    {
      logIn: {
        title: t('auth.logIn.title'),
        submit: t('auth.logIn.submit'),
        passwordPurpose: 'sign-in',
        switchPrompt: t('auth.logIn.noAccount'),
        switchLink: t('auth.logIn.signUpLink'),
        switchTo: '/signup',
      },
      signUp: {
        title: t('auth.signUp.title'),
        submit: t('auth.signUp.submit'),
        passwordPurpose: 'new-password',
        switchPrompt: t('auth.signUp.haveAccount'),
        switchLink: t('auth.signUp.logInLink'),
        switchTo: '/login',
      },
    } as const
  )[mode];
  const form = useForm({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(credentials: Credentials) {
    const message = await authenticate(credentials);
    if (message) {
      form.setError('root', { message });
    }
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col p-6 sm:pt-16">
      <Card>
        <CardHeader>
          <PageCardTitle>{copy.title}</PageCardTitle>
        </CardHeader>
        <CardContent layout="wide-stack">
          {sessionEnded && (
            <Alert role="status">
              <AlertDescription>{t('errors.unauthorized')}</AlertDescription>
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
              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="password">{t('auth.password')}</FieldLabel>
                <PasswordInput
                  field={form.register('password')}
                  purpose={copy.passwordPurpose}
                  invalid={!!errors.password}
                />
                <FieldError id="password-error" errors={[errors.password]} />
              </Field>
              <FieldError>{errors.root?.message}</FieldError>
            </FieldGroup>
            <FullSizeButton type="submit" disabled={isSubmitting}>
              {copy.submit}
            </FullSizeButton>
            {mode === 'logIn' && (
              <FullSizeButton asChild variant="link" className="self-center max-lg:px-0">
                <Link to="/forgot-password">{t('auth.logIn.forgotPassword')}</Link>
              </FullSizeButton>
            )}
            {mode === 'signUp' && (
              <p className="text-center text-sm text-muted-foreground">
                <Link to="/privacy" className="underline underline-offset-4">
                  {t('privacy.signUpLink')}
                </Link>
              </p>
            )}
          </form>
        </CardContent>
        <CardFooter layout="wrapping-prompt">
          {copy.switchPrompt}
          <Button variant="link" asChild>
            <Link to={copy.switchTo}>{copy.switchLink}</Link>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
