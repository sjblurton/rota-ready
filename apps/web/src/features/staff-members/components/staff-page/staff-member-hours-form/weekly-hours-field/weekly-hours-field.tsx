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
  if (value === null || (typeof value === 'string' && value.trim() === '')) {
    return null;
  }
  return Number(value);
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
        inputMode="decimal"
        look="short-on-computer"
        aria-invalid={!!error}
        aria-describedby={`${id}-description ${id}-error`}
        {...register(name, { setValueAs: hoursOrNull })}
      />
      <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      <div className="sm:-mb-5 sm:min-h-5">
        <FieldError id={`${id}-error`} errors={[error]} />
      </div>
    </Field>
  );
}
