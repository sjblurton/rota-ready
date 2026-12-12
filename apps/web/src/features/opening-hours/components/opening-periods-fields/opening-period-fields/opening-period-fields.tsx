import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import type { PeriodFieldProps } from '../opening-periods-form';
import { ClosesAtField } from './closes-at-field/closes-at-field';
import { LongPeriodWarning } from './long-period-warning/long-period-warning';
import { OpensAtField } from './opens-at-field/opens-at-field';

export function OpeningPeriodFields({ name, index, onRemove }: PeriodFieldProps & { onRemove: () => void }) {
  const { t } = useTranslation();
  const number = index + 1;

  return (
    <FieldSet className="gap-3 rounded-md border p-3">
      <FieldLegend variant="label">{t('openingHours.edit.periodLegend', { number })}</FieldLegend>
      <div className="grid items-start gap-3 sm:grid-cols-[auto_1fr_auto]">
        <OpensAtField name={name} index={index} />
        <ClosesAtField name={name} index={index} />
        <Button
          type="button"
          variant="ghost"
          className="justify-self-start sm:mt-6"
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
