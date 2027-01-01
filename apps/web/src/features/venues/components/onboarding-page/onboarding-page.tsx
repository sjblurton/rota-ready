import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardHeader } from '@/components/card-header/card-header';
import { CreateVenueForm } from './create-venue-form/create-venue-form';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';

export function OnboardingPage() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex max-w-xl flex-col p-6 sm:p-10">
      <Card>
        <CardHeader>
          <PageCardTitle>{t('onboarding.title')}</PageCardTitle>
          <CardDescription>{t('onboarding.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <CreateVenueForm />
        </CardContent>
      </Card>
    </main>
  );
}
