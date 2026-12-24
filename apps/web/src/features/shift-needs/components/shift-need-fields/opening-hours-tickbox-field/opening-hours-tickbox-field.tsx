import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { openingHoursTickboxes, type ShiftNeedEdge } from '../opening-hours-tickboxes';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';

type OpeningHoursTickboxFieldProps = { name: ShiftNeedName; edge: ShiftNeedEdge };

export function OpeningHoursTickboxField({ name, edge }: OpeningHoursTickboxFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { tickbox, time, label } = openingHoursTickboxes[edge];
  const { control, clearErrors } = useFormContext<FormWithShiftNeeds>();
  const followsOpeningHours = useController({ control, name: `${name}.${tickbox}` });

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors(`${name}.${time}`);
    followsOpeningHours.field.onChange(checked === true);
  }

  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={followsOpeningHours.field.value} onCheckedChange={onCheckedChange} />
      <FieldLabel htmlFor={id} look="plain">
        {t(label)}
      </FieldLabel>
    </Field>
  );
}
