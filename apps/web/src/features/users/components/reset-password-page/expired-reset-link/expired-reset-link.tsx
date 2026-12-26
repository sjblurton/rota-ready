import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';
import { RequestResetForm } from '@/features/users/components/request-reset-form/request-reset-form';
import { Card, CardContent, CardFooter, CardHeader } from '@/shadcn/components/ui/card';

export function ExpiredResetLink() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex max-w-sm flex-col p-6 sm:pt-16">
      <Card>
        <CardHeader>
          <PageCardTitle>{t('auth.resetPassword.expiredTitle')}</PageCardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <p className="text-sm text-muted-foreground">{t('auth.resetPassword.expiredDescription')}</p>
          <RequestResetForm />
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
