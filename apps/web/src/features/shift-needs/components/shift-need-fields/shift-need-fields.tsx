import type { UsualDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field } from '@/components/field/field';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLabel } from '@/components/field-label/field-label';
import { Input } from '@/components/input/input';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { useDepartmentRoles } from '@/features/shift-needs/hooks/use-department-roles/use-department-roles';
import { EndFields } from './end-fields/end-fields';
import { StartFields } from './start-fields/start-fields';
import { useShiftNeedFieldError } from './use-shift-need-field-error';

export type FormWithShiftNeeds = Pick<UsualDayForm, 'shiftNeeds'>;

export type ShiftNeedName = `shiftNeeds.${number}`;

type ShiftNeedFieldsProps = { department: DepartmentRef; name: ShiftNeedName };

export function ShiftNeedFields({ department, name }: ShiftNeedFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const roles = useDepartmentRoles(department);
  const { register } = useFormContext<FormWithShiftNeeds>();
  const roleError = useShiftNeedFieldError(`${name}.roleId`);
  const headcountError = useShiftNeedFieldError(`${name}.headcount`);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!roleError} width="both-columns">
        <FieldLabel htmlFor={`${id}-role`}>{t('shiftNeeds.form.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          look="full"
          aria-invalid={!!roleError}
          aria-describedby={`${id}-role-cover ${id}-role-error`}
          {...register(`${name}.roleId`)}
        >
          {roles.map((role) => (
            <NativeSelectOption key={role.id} value={role.id}>
              {role.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription id={`${id}-role-cover`}>{t('shiftNeeds.form.roleCover')}</FieldDescription>
        <FieldError id={`${id}-role-error`} errors={[roleError]} />
      </Field>
      <StartFields name={name} />
      <EndFields name={name} />
      <Field data-invalid={!!headcountError}>
        <FieldLabel htmlFor={`${id}-headcount`}>{t('shiftNeeds.form.headcount')}</FieldLabel>
        <Input
          id={`${id}-headcount`}
          type="number"
          inputMode="numeric"
          aria-invalid={!!headcountError}
          aria-describedby={`${id}-headcount-error`}
          {...register(`${name}.headcount`)}
        />
        <FieldError id={`${id}-headcount-error`} errors={[headcountError]} />
      </Field>
    </div>
  );
}
