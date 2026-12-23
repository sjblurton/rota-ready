import type { UnavailableEveryWeekForm, UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';

type EndsAtFieldProps = {
  time: 'before' | 'between';
  control: Control<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>;
};

export function EndsAtField({ time, control }: EndsAtFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const startsAt = useWatch({ control, name: 'startsAt' });
  const endsAt = useController({ control, name: 'endsAt' });
  const error = endsAt.fieldState.error;
  const label = t(time === 'before' ? 'unavailableEveryWeek.before' : 'unavailableEveryWeek.until');

  function isOffered(option: string) {
    return time === 'between' ? !startsAt || option > startsAt : option !== '00:00';
  }

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{label}</FieldTitle>
      <TimeBox
        label={label}
        field={{ ...endsAt.field, value: endsAt.field.value ?? '' }}
        markOf={(option) => (isOffered(option) ? 'free' : 'blocked')}
        invalid={!!error}
        describedBy={`${id}-error`}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
