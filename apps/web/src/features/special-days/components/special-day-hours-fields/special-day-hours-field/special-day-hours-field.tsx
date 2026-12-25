import { specialDayHoursSchema, type SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { radioQuestionLooks } from '@/features/special-days/utils/radio-question-looks/radio-question-looks';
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
  const looks = isPhone ? radioQuestionLooks.phone : radioQuestionLooks.computer;
  const { control } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: 'hours' });

  return (
    <FieldSet gap={looks.gap}>
      <FieldLegend variant="label" look={looks.legend}>
        {forEveryDepartment ? t('specialDays.form.hoursForEveryDepartment') : t('specialDays.form.hours')}
      </FieldLegend>
      <RadioGroup value={hours.field.value} onValueChange={hours.field.onChange} className={looks.options}>
        {specialDayHoursSchema.options.map((option) => (
          <Field key={option} orientation="horizontal" width="hug" row={looks.tick.row}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className={looks.tick.control} />
            <FieldLabel htmlFor={`${id}-${option}`} look={looks.tick.label}>
              {t(`specialDays.form.${option}`)}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
