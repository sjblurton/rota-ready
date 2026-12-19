import { planAllows, type Venue } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

export function ManagerWaitingPage({ venue }: { venue: Venue }) {
  const { t } = useTranslation();
  const onPlanWithManagers = planAllows[venue.plan].managersAllowed;

  return (
    <main className="mx-auto flex max-w-xl flex-col p-6 sm:p-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">
            <h1>{t('managerWaiting.title', { venue: venue.name })}</h1>
          </CardTitle>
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
