import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { ManagerList } from './manager-list/manager-list';

export function ManagersCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const onPlanWithManagers = planAllows[venue.plan].managersAllowed;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('managers.card.title')}</h2>
        </CardTitle>
        <CardDescription>
          {onPlanWithManagers ? t('managers.card.description') : t('managers.card.notOnPro')}
        </CardDescription>
      </CardHeader>
      {onPlanWithManagers && (
        <CardContent>
          <ManagerList venueId={venueId} />
        </CardContent>
      )}
    </Card>
  );
}
