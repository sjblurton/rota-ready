import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import type { OpeningPeriodsLook, PeriodFieldProps } from '../opening-periods-form';
import { ClosesAtField } from './closes-at-field/closes-at-field';
import { LongPeriodWarning } from './long-period-warning/long-period-warning';
import { OpensAtField } from './opens-at-field/opens-at-field';

const looks = {
  compact: {
    fieldSet: 'gap-3 rounded-md border p-3',
    legend: '',
    grid: 'grid items-start gap-3 sm:grid-cols-[auto_1fr_auto]',
    remove: 'justify-self-start sm:mt-6',
    removeVariant: 'ghost',
  },
  card: {
    fieldSet: 'gap-3 rounded-xl border p-3',
    legend: 'sr-only',
    grid: 'grid grid-cols-[repeat(auto-fit,minmax(max(9rem,calc(50%-0.375rem)),1fr))] items-start gap-3',
    remove: 'col-span-full h-11 w-full text-base font-semibold text-destructive',
    removeVariant: 'outline',
  },
} as const;

type OpeningPeriodFieldsProps = PeriodFieldProps & { look: OpeningPeriodsLook; onRemove: () => void };

export function OpeningPeriodFields({ name, index, look, onRemove }: OpeningPeriodFieldsProps) {
  const { t } = useTranslation();
  const number = index + 1;
  const classes = looks[look];

  return (
    <FieldSet className={classes.fieldSet}>
      <FieldLegend variant="label" className={classes.legend}>
        {t('openingHours.edit.periodLegend', { number })}
      </FieldLegend>
      <div className={classes.grid}>
        <OpensAtField name={name} index={index} />
        <ClosesAtField name={name} index={index} />
        <Button
          type="button"
          variant={classes.removeVariant}
          className={classes.remove}
          aria-label={t('openingHours.edit.removePeriodLabel', { number })}
          onClick={onRemove}
        >
          {t('openingHours.edit.removePeriod')}
        </Button>
      </div>
      <LongPeriodWarning name={name} index={index} />
    </FieldSet>
  );
}
