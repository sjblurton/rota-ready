import { useTranslation } from 'react-i18next';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { Button } from '@/shadcn/components/ui/button';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';
import type { OpeningPeriodsLook, PeriodFieldProps } from '../opening-periods-form';
import { ClosesAtField } from './closes-at-field/closes-at-field';
import { LongPeriodWarning } from './long-period-warning/long-period-warning';
import { OpensAtField } from './opens-at-field/opens-at-field';

const looks = {
  compact: {
    frame: 'box',
    legend: 'medium',
    grid: 'grid items-start gap-3 sm:grid-cols-[auto_1fr_auto]',
    remove: 'justify-self-start sm:mt-6',
  },
  card: {
    frame: 'card',
    legend: 'hidden',
    grid: 'grid grid-cols-[repeat(auto-fit,minmax(max(9rem,calc(50%-0.375rem)),1fr))] items-start gap-3',
    remove: 'col-span-full h-11 w-full text-base font-semibold',
  },
} as const;

type OpeningPeriodFieldsProps = PeriodFieldProps & { look: OpeningPeriodsLook; onRemove: () => void };

export function OpeningPeriodFields({ name, index, look, onRemove }: OpeningPeriodFieldsProps) {
  const { t } = useTranslation();
  const number = index + 1;
  const classes = looks[look];
  const periodRemoveText = t('openingHours.edit.removePeriod');
  const periodRemoveProps = {
    type: 'button',
    className: classes.remove,
    'aria-label': t('openingHours.edit.removePeriodLabel', { number }),
    onClick: onRemove,
  } as const;

  return (
    <FieldSet gap="small" frame={classes.frame}>
      <FieldLegend variant="label" look={classes.legend}>
        {t('openingHours.edit.periodLegend', { number })}
      </FieldLegend>
      <div className={classes.grid}>
        <OpensAtField name={name} index={index} />
        <ClosesAtField name={name} index={index} />
        {look === 'card' ? (
          <DestructiveButton {...periodRemoveProps}>{periodRemoveText}</DestructiveButton>
        ) : (
          <Button {...periodRemoveProps} variant="ghost">
            {periodRemoveText}
          </Button>
        )}
      </div>
      <LongPeriodWarning name={name} index={index} />
    </FieldSet>
  );
}
