import type { StaffMemberHours } from '@rota-ready/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';

interface WeeklyHoursFieldProps {
  name: keyof StaffMemberHours;
  label: string;
  description: string;
}

function hoursOrNull(value: unknown) {
  return value === '' || value === null ? null : Number(value);
}

export function WeeklyHoursField({ name, label, description }: WeeklyHoursFieldProps) {
  const id = useId();
  const { register, formState } = useFormContext<StaffMemberHours>();
  const error = formState.errors[name];

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={0.25}
        step={0.25}
        look="short-on-computer"
        aria-invalid={!!error}
        aria-describedby={`${id}-description ${id}-error`}
        {...register(name, { setValueAs: hoursOrNull })}
      />
      <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
