import { addDays, formatYearlyDate } from '@rota-ready/shared';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsDepartmentNamed } from '@/features/rota/hooks/use-is-department-named/use-is-department-named';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { Button } from '@/shadcn/components/ui/button';
import { comparisonQuery } from '../comparison-queries/comparison-queries';
import { ComparisonPeople } from './comparison-people/comparison-people';

const LAST_DAY_OF_WEEK = 6;

export function ComparisonView({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const comparison = useQuery(comparisonQuery(rotaRef));
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const firstWeek = comparison.data?.weeks[0]?.weekStart;
  const dates = firstWeek
    ? t('rota.compare.range', {
        first: formatYearlyDate(firstWeek),
        last: formatYearlyDate(addDays(rotaRef.weekStart, LAST_DAY_OF_WEEK)),
      })
    : null;
  const department = departments.find(({ id }) => id === rotaRef.departmentId);
  const isDepartmentNamed = useIsDepartmentNamed(rotaRef.venueId);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {comparison.data
            ? t('rota.compare.title', { count: comparison.data.weeks.length })
            : t('rota.compare.button')}
        </DialogTitle>
        <DialogDescription>
          {isDepartmentNamed && dates
            ? t('rota.compare.departmentRange', { department: department?.name, dates })
            : dates}
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        {comparison.isError && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert">{apiErrorMessage(t, comparison.error)}</p>
            <Button variant="outline" size="sm" onClick={() => void comparison.refetch()}>
              {t('rota.compare.tryAgain')}
            </Button>
          </div>
        )}
        {comparison.isPending && <p className="text-muted-foreground">{t('loading.title')}</p>}
        {comparison.data && (
          <ComparisonPeople rotaRef={rotaRef} comparison={comparison.data} isDepartmentNamed={isDepartmentNamed} />
        )}
      </DialogBody>
    </>
  );
}
