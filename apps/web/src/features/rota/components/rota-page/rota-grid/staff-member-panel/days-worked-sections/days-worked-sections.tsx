import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { Button } from '@/shadcn/components/ui/button';
import { BigDaysTable } from '../big-days-table/big-days-table';
import { daysWorkedQuery, type DaysWorkedRef } from '@/features/rota/queries/days-worked-queries/days-worked-queries';
import { WeekendsTable } from '../weekends-table/weekends-table';

export function DaysWorkedSections(ref: DaysWorkedRef) {
  const { t } = useTranslation();
  const daysWorked = useQuery(daysWorkedQuery(ref));

  if (daysWorked.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert">{apiErrorMessage(t, daysWorked.error)}</p>
        <Button variant="outline" size="sm" onClick={() => void daysWorked.refetch()}>
          {t('rota.staffPanel.tryAgain')}
        </Button>
      </div>
    );
  }
  if (!daysWorked.data) {
    return <p className="text-sm text-muted-foreground">{t('loading.title')}</p>;
  }
  const { weekends, lastWeekendDays, bigDays } = daysWorked.data;
  return (
    <>
      <WeekendsTable weekends={weekends} lastWeekendDays={lastWeekendDays} />
      <BigDaysTable bigDays={bigDays} />
    </>
  );
}
