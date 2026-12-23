import type { UnavailableEveryWeekForm, UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { TimeBox } from '@/components/time-box/time-box';
import { Field, FieldTitle } from '@/shadcn/components/ui/field';

type StartsAtFieldProps = {
  time: 'after' | 'between';
  control: Control<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>;
  onPick: (startsAt: string) => void;
};

export function StartsAtField({ time, control, onPick }: StartsAtFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const startsAt = useController({ control, name: 'startsAt' });
  const error = startsAt.fieldState.error;
  const label = t(time === 'after' ? 'unavailableEveryWeek.after' : 'unavailableEveryWeek.from');

  function onChange(picked: string) {
    startsAt.field.onChange(picked);
    onPick(picked);
  }

  return (
    <Field data-invalid={!!error}>
      <FieldTitle>{label}</FieldTitle>
      <TimeBox
        label={label}
        field={{ ...startsAt.field, value: startsAt.field.value ?? '', onChange }}
        markOf={(option) => (time === 'after' && option === '00:00' ? 'blocked' : 'free')}
        invalid={!!error}
        describedBy={`${id}-error`}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
