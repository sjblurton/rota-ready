import { specialDayHoursSchema, type SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { phoneTick } from '@/features/special-days/utils/phone-tick/phone-tick';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';

export function SpecialDayHoursField({ forEveryDepartment }: { forEveryDepartment: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const isPhone = usePhoneLayout();
  const tick = isPhone ? phoneTick : { row: 'normal' as const, control: '', label: 'plain' as const };
  const { control } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: 'hours' });

  return (
    <FieldSet gap={isPhone ? 'tight' : 'small'}>
      <FieldLegend variant="label" look={isPhone ? 'strong' : 'medium'}>
        {forEveryDepartment ? t('specialDays.form.hoursForEveryDepartment') : t('specialDays.form.hours')}
      </FieldLegend>
      <RadioGroup
        value={hours.field.value}
        onValueChange={hours.field.onChange}
        className={isPhone ? 'flex flex-col gap-0' : 'flex flex-col gap-3 sm:flex-row sm:gap-6'}
      >
        {specialDayHoursSchema.options.map((option) => (
          <Field key={option} orientation="horizontal" width="hug" row={tick.row}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className={tick.control} />
            <FieldLabel htmlFor={`${id}-${option}`} look={tick.label}>
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
