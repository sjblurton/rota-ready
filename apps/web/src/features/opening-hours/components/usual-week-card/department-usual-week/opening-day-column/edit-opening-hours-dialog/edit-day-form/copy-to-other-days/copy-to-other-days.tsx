import { WEEKDAYS, type UsualDayForm, type Weekday } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field } from '@/components/field/field';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLabel } from '@/components/field-label/field-label';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';

type CopyToOtherDaysProps = { weekday: Weekday; withShiftNeeds: boolean };

export function CopyToOtherDays({ weekday, withShiftNeeds }: CopyToOtherDaysProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<UsualDayForm>();
  const copyTo = useController({ control, name: 'copyTo' });
  const chosen = copyTo.field.value;

  function toggle(other: Weekday, isChecked: boolean) {
    copyTo.field.onChange(isChecked ? [...chosen, other] : chosen.filter((day) => day !== other));
  }

  return (
    <FieldSet gap="small">
      <FieldLegend variant="label">{t('openingHours.edit.copyTo')}</FieldLegend>
      <FieldDescription>
        {t(
          withShiftNeeds ? 'openingHours.edit.copyToDescriptionWithShiftNeeds' : 'openingHours.edit.copyToDescription',
        )}
      </FieldDescription>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {WEEKDAYS.filter((other) => other !== weekday).map((other) => (
          <Field key={other} orientation="horizontal">
            <Checkbox
              id={`${id}-${other}`}
              checked={chosen.includes(other)}
              onCheckedChange={(checked) => toggle(other, checked === true)}
            />
            <FieldLabel htmlFor={`${id}-${other}`} look="plain">
              {t(`openingHours.weekday.${other}`)}
            </FieldLabel>
          </Field>
        ))}
      </div>
    </FieldSet>
  );
}
