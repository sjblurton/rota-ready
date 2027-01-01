import { DATA_RETENTION_DAYS } from '@rota-ready/shared';
import { startTransition, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorsSection } from './errors-section/errors-section';
import { UsageSection } from './usage-section/usage-section';
import { VenuesSection } from './venues-section/venues-section';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';

export function OperatorPage() {
  const { t } = useTranslation();
  const [chosenVenueId, setChosenVenueId] = useState<string | null>(null);

  function choose(venueId: string | null) {
    startTransition(() => setChosenVenueId(venueId));
  }

  return (
    <main className="mx-auto flex max-w-app flex-col gap-6 p-6 sm:p-10">
      <h1 className="text-2xl font-semibold">{t('operator.title')}</h1>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('operator.errors.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorsSection venueId={chosenVenueId} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('operator.usage.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <UsageSection venueId={chosenVenueId} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('operator.venues.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <VenuesSection chosenVenueId={chosenVenueId} onChoose={choose} />
        </CardContent>
      </Card>
      <footer className="text-sm text-muted-foreground">
        {t('operator.retention', { days: DATA_RETENTION_DAYS })}
      </footer>
    </main>
  );
}
