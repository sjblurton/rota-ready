import { specialDayHoursSchema, type SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';

export function SpecialDayHoursField({ forEveryDepartment }: { forEveryDepartment: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: 'hours' });

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">
        {forEveryDepartment ? t('specialDays.form.hoursForEveryDepartment') : t('specialDays.form.hours')}
      </FieldLegend>
      <RadioGroup
        value={hours.field.value}
        onValueChange={hours.field.onChange}
        className="flex flex-col gap-3 sm:flex-row sm:gap-6"
      >
        {specialDayHoursSchema.options.map((option) => (
          <Field key={option} orientation="horizontal" className="w-auto">
            <RadioGroupItem id={`${id}-${option}`} value={option} />
            <FieldLabel htmlFor={`${id}-${option}`} className="font-normal">
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
