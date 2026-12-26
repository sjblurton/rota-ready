import { needsEndsAt, needsStartsAt, UNAVAILABLE_DAYS, UNAVAILABLE_TIMES } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { UnavailableEveryWeekFormController } from '@/features/unavailable-every-week/hooks/use-unavailable-every-week-form/use-unavailable-every-week-form';
import { EndsAtField } from './ends-at-field/ends-at-field';
import { StartsAtField } from './starts-at-field/starts-at-field';
import { useUnavailableEveryWeekFields } from './use-unavailable-every-week-fields';

export function UnavailableEveryWeekFields({ form }: { form: UnavailableEveryWeekFormController }) {
  const { t } = useTranslation();
  const id = useId();
  const { errors, time, clearEndsAtNotAfter, clearMidnightNotOffered } = useUnavailableEveryWeekFields(form);

  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <Field data-invalid={!!errors.days}>
        <FieldLabel htmlFor={`${id}-days`}>{t('unavailableEveryWeek.days')}</FieldLabel>
        <NativeSelect
          id={`${id}-days`}
          look="full"
          aria-invalid={!!errors.days}
          aria-describedby={`${id}-days-error`}
          {...form.register('days')}
        >
          <NativeSelectOption value="">{t('unavailableEveryWeek.chooseDays')}</NativeSelectOption>
          {UNAVAILABLE_DAYS.map((days) => (
            <NativeSelectOption key={days} value={days}>
              {t(`unavailableEveryWeek.daysOption.${days}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-days-error`} errors={[errors.days]} />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-time`}>{t('unavailableEveryWeek.time')}</FieldLabel>
        <NativeSelect id={`${id}-time`} look="full" {...form.register('time', { onChange: clearMidnightNotOffered })}>
          {UNAVAILABLE_TIMES.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {t(`unavailableEveryWeek.timeOption.${option}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-4 sm:col-span-2">
        {needsStartsAt(time) && <StartsAtField time={time} control={form.control} onPick={clearEndsAtNotAfter} />}
        {needsEndsAt(time) && <EndsAtField time={time} control={form.control} />}
      </div>
    </div>
  );
}
