import { planAllows, type Venue } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardHeader } from '@/components/card-header/card-header';
import { PageCardTitle } from '@/components/page-card-title/page-card-title';

export function ManagerWaitingPage({ venue }: { venue: Venue }) {
  const { t } = useTranslation();
  const { data: departments } = useQuery(refreshingDepartmentsQuery(venue.id));
  if (departments?.length) {
    return <Navigate to="/venues/$venueId/rota" params={{ venueId: venue.id }} replace />;
  }
  const onPlanWithManagers = planAllows[venue.plan].managersAllowed;

  return (
    <main className="mx-auto flex max-w-xl flex-col p-6 sm:p-10">
      <Card>
        <CardHeader>
          <PageCardTitle>{t('managerWaiting.title', { venue: venue.name })}</PageCardTitle>
          <CardDescription>
            {onPlanWithManagers ? t('managerWaiting.noAccess') : t('managerWaiting.notOnPro', { venue: venue.name })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>
            {onPlanWithManagers
              ? t('managerWaiting.askForAccess')
              : t('managerWaiting.askForPro', { venue: venue.name })}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
