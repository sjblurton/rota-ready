import { formatLocalDate, weekDays, type shiftFormSchema } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type ChangeEvent } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export function ShiftPersonAndDayFields({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const { staffMembers } = useRotaWeek(rotaRef);
  const id = useId();
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const { register, formState, clearErrors, getValues, setValue } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const { errors } = formState;

  function clearFormError() {
    clearErrors('root');
  }

  function onStaffMemberChange(event: ChangeEvent<HTMLSelectElement>) {
    clearFormError();
    const chosen = staffMembers.find((staffMember) => staffMember.id === event.target.value);
    const choices = chosen ? shiftRoleChoices(chosen, venueRoles, rotaRef.departmentId) : [];
    const theyWorkTheChosenRole = choices.some(({ id: choice }) => choice === getValues('roleId'));
    if (!theyWorkTheChosenRole) setValue('roleId', choices[0]?.id ?? '');
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!errors.staffMemberId}>
        <FieldLabel htmlFor={`${id}-staffMember`}>{t('rota.staffMember')}</FieldLabel>
        <NativeSelect
          id={`${id}-staffMember`}
          className="w-full"
          aria-invalid={!!errors.staffMemberId}
          aria-describedby={`${id}-staffMember-error`}
          {...register('staffMemberId', { onChange: onStaffMemberChange })}
        >
          <NativeSelectOption value="">{t('rota.shift.chooseStaffMember')}</NativeSelectOption>
          {staffMembers.map((staffMember) => (
            <NativeSelectOption key={staffMember.id} value={staffMember.id}>
              {staffMember.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-staffMember-error`} errors={[errors.staffMemberId]} />
      </Field>
      <Field data-invalid={!!errors.date}>
        <FieldLabel htmlFor={`${id}-date`}>{t('rota.shift.day')}</FieldLabel>
        <NativeSelect
          id={`${id}-date`}
          className="w-full"
          aria-invalid={!!errors.date}
          aria-describedby={`${id}-date-error`}
          {...register('date', { onChange: clearFormError })}
        >
          {weekDays(rotaRef.weekStart).map((day) => (
            <NativeSelectOption key={day} value={day}>
              {formatLocalDate(day)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-date-error`} errors={[errors.date]} />
      </Field>
    </div>
  );
}
