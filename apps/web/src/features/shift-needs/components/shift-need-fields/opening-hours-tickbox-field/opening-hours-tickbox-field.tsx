import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { phoneTick } from '@/features/special-days/utils/phone-tick/phone-tick';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { openingHoursTickboxes, type ShiftNeedEdge } from '../opening-hours-tickboxes';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';

type OpeningHoursTickboxFieldProps = { name: ShiftNeedName; edge: ShiftNeedEdge };

export function OpeningHoursTickboxField({ name, edge }: OpeningHoursTickboxFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const tick = usePhoneLayout() ? phoneTick : { row: 'normal' as const, control: '', label: 'plain' as const };
  const { tickbox, time, label } = openingHoursTickboxes[edge];
  const { control, clearErrors } = useFormContext<FormWithShiftNeeds>();
  const followsOpeningHours = useController({ control, name: `${name}.${tickbox}` });

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors(`${name}.${time}`);
    followsOpeningHours.field.onChange(checked === true);
  }

  return (
    <Field orientation="horizontal" row={tick.row}>
      <Checkbox
        id={id}
        className={tick.control}
        checked={followsOpeningHours.field.value}
        onCheckedChange={onCheckedChange}
      />
      <FieldLabel htmlFor={id} look={tick.label}>
        {t(label)}
      </FieldLabel>
    </Field>
  );
}
