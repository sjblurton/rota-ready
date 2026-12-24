import { specialDayHoursSchema, type SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { phoneTick } from '@/features/special-days/utils/phone-tick/phone-tick';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';

export function SpecialDayHoursField({ forEveryDepartment }: { forEveryDepartment: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const isPhone = usePhoneLayout();
  const tick = isPhone ? phoneTick : { field: '', control: '', label: 'font-normal' };
  const { control } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: 'hours' });

  return (
    <FieldSet className={isPhone ? 'gap-1' : 'gap-3'}>
      <FieldLegend variant="label" className={isPhone ? 'font-semibold data-[variant=label]:text-base' : ''}>
        {forEveryDepartment ? t('specialDays.form.hoursForEveryDepartment') : t('specialDays.form.hours')}
      </FieldLegend>
      <RadioGroup
        value={hours.field.value}
        onValueChange={hours.field.onChange}
        className={isPhone ? 'flex flex-col gap-0' : 'flex flex-col gap-3 sm:flex-row sm:gap-6'}
      >
        {specialDayHoursSchema.options.map((option) => (
          <Field key={option} orientation="horizontal" className={`w-auto ${tick.field}`}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className={tick.control} />
            <FieldLabel htmlFor={`${id}-${option}`} className={tick.label}>
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
