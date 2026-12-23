import { endTimeOptions } from '@rota-ready/shared';
import { TriangleAlertIcon } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { lengthLabel } from '@/lib/length-label/length-label';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';
import { LONG_PERIOD_MINUTES } from '../long-period-minutes';

export function LongPeriodWarning({ name, index }: PeriodFieldProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const [opensAt, closesAt] = useWatch({
    control,
    name: [`${name}.${index}.opensAt`, `${name}.${index}.closesAt`],
  });
  const close = endTimeOptions(opensAt).find((option) => option.time === closesAt);
  if (!close?.lengthMinutes || close.lengthMinutes <= LONG_PERIOD_MINUTES) {
    return null;
  }

  const values = { length: lengthLabel(t, close.lengthMinutes), time: close.time };

  return (
    <Alert role="status">
      <TriangleAlertIcon />
      <AlertDescription>
        {close.nextDay
          ? t('openingHours.edit.longPeriod.nextDay', values)
          : t('openingHours.edit.longPeriod.sameDay', values)}
      </AlertDescription>
    </Alert>
  );
}
