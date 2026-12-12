import { staffMemberHoursSchema, type StaffMember, type StaffMemberHours } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { FormProvider, useForm, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { useSetStaffMemberHours } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

interface StaffMemberHoursFormProps {
  venueId: string;
  staffMember: StaffMember;
  onDone: () => void;
}

function hoursOrNull(value: unknown) {
  return value === '' || value === null ? null : Number(value);
}

export function StaffMemberHoursForm({ venueId, staffMember, onDone }: StaffMemberHoursFormProps) {
  const { t } = useTranslation();
  const form = useForm<StaffMemberHours>({
    resolver: zodResolver(staffMemberHoursSchema),
    defaultValues: { targetHours: staffMember.targetHours, maximumHours: staffMember.maximumHours },
  });
  const save = useSetStaffMemberHours(venueId, staffMember.id, { onSuccess: onDone });

  useFocusOnMount(form.setFocus, 'targetHours');

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit((hours) => save.mutate(hours))(event)}
      >
        <FieldGroup>
          <p className="text-sm text-muted-foreground">{t('staff.hours.explainer')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <WeeklyHoursField
              name="targetHours"
              label={t('staff.hours.target')}
              description={t('staff.hours.targetDescription')}
            />
            <WeeklyHoursField
              name="maximumHours"
              label={t('staff.hours.maximum')}
              description={t('staff.hours.maximumDescription')}
            />
          </div>
        </FieldGroup>
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>
            {t('staff.hours.submit')}
          </Button>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('staff.sections.cancel')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

interface WeeklyHoursFieldProps {
  name: keyof StaffMemberHours;
  label: string;
  description: string;
}

function WeeklyHoursField({ name, label, description }: WeeklyHoursFieldProps) {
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
        className="sm:w-32"
        aria-invalid={!!error}
        aria-describedby={`${id}-description ${id}-error`}
        {...register(name, { setValueAs: hoursOrNull })}
      />
      <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
