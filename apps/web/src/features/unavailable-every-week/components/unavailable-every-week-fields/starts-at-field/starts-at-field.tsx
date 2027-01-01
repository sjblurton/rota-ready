import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field } from '@/components/field/field';
import { FieldTitle } from '@/shadcn/components/ui/field';
import { useStartsAtField, type StartsAtArguments } from './use-starts-at-field';
import { unavailableTime } from '@rota-ready/shared';

export function StartsAtField({ time, control, onPick }: StartsAtArguments) {
  const { t } = useTranslation();
  const id = useId();
  const { field, error, markOf } = useStartsAtField({ time, control, onPick });
  const label = t(time === unavailableTime.after ? 'unavailableEveryWeek.after' : 'unavailableEveryWeek.from');

  return (
    <Field data-invalid={!!error} width="pair">
      <FieldTitle>{label}</FieldTitle>
      <TimeBox label={label} field={field} markOf={markOf} invalid={!!error} describedBy={`${id}-error`} />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
