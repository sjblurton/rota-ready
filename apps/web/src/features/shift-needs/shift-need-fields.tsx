import { quarterHourTimes, type ShiftNeedFieldValues } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type ChangeEvent } from 'react';
import { useController, useFormContext, useFormState, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EndTimeOptions } from '@/components/end-time-options';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { DepartmentRef } from '@/features/opening-hours/opening-hours-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';

const times = quarterHourTimes();

interface FormWithShiftNeeds {
  shiftNeed: ShiftNeedFieldValues;
  shiftNeeds: ShiftNeedFieldValues[];
}

type ShiftNeedFieldsName = 'shiftNeed' | `shiftNeeds.${number}`;

export function useDepartmentRoles({ venueId, departmentId }: DepartmentRef) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  return roles.filter((role) => role.departmentId === departmentId);
}

export function ShiftNeedFields({ department, name }: { department: DepartmentRef; name: ShiftNeedFieldsName }) {
  const { t } = useTranslation();
  const id = useId();
  const roles = useDepartmentRoles(department);
  const { register, control, getFieldState } = useFormContext<FormWithShiftNeeds>();
  const formState = useFormState({ control, name: [`${name}.roleId`, `${name}.headcount`] });
  const roleError = getFieldState(`${name}.roleId`, formState).error;
  const headcountError = getFieldState(`${name}.headcount`, formState).error;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!roleError} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-role`}>{t('shiftNeeds.form.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          className="w-full"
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

function StartFields({ name }: { name: ShiftNeedFieldsName }) {
  const { t } = useTranslation();
  const id = useId();
  const { register, control, getFieldState, getValues, setValue, clearErrors } = useFormContext<FormWithShiftNeeds>();
  const formState = useFormState({ control, name: `${name}.startTime` });
  const error = getFieldState(`${name}.startTime`, formState).error;
  const fromOpening = useController({ control, name: `${name}.fromOpening` });

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    if (getValues(`${name}.endTime`) === event.target.value) setValue(`${name}.endTime`, '');
  }

  function onFromOpeningChange(checked: boolean | 'indeterminate') {
    clearErrors(`${name}.startTime`);
    fromOpening.field.onChange(checked === true);
  }

  return (
    <div className="flex flex-col gap-3">
      {!fromOpening.field.value && (
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('shiftNeeds.form.startTime')}</FieldLabel>
          <NativeSelect
            id={id}
            className="w-full"
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            {...register(`${name}.startTime`, { onChange })}
          >
            <NativeSelectOption value="">{t('shiftNeeds.form.chooseTime')}</NativeSelectOption>
            {times.map((time) => (
              <NativeSelectOption key={time} value={time}>
                {time}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <Field orientation="horizontal">
        <Checkbox id={`${id}-from-opening`} checked={fromOpening.field.value} onCheckedChange={onFromOpeningChange} />
        <FieldLabel htmlFor={`${id}-from-opening`} className="font-normal">
          {t('shiftNeeds.form.fromOpening')}
        </FieldLabel>
      </Field>
    </div>
  );
}

function EndFields({ name }: { name: ShiftNeedFieldsName }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<FormWithShiftNeeds>();
  const startTime = useWatch({ control, name: `${name}.startTime` });
  const fromOpening = useWatch({ control, name: `${name}.fromOpening` });
  const untilClose = useController({ control, name: `${name}.untilClose` });
  const endTime = useController({ control, name: `${name}.endTime` });
  const error = endTime.fieldState.error;

  function onUntilCloseChange(checked: boolean | 'indeterminate') {
    clearErrors(`${name}.endTime`);
    untilClose.field.onChange(checked === true);
  }

  return (
    <div className="flex flex-col gap-3">
      {!untilClose.field.value && (
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={`${id}-end`}>{t('shiftNeeds.form.endTime')}</FieldLabel>
          <NativeSelect
            id={`${id}-end`}
            className="w-full"
            aria-invalid={!!error}
            aria-describedby={`${id}-end-error`}
            {...endTime.field}
          >
            <NativeSelectOption value="">{t('shiftNeeds.form.chooseTime')}</NativeSelectOption>
            <EndTimeOptions startTime={fromOpening ? '' : startTime} />
          </NativeSelect>
          <FieldError id={`${id}-end-error`} errors={[error]} />
        </Field>
      )}
      <Field orientation="horizontal">
        <Checkbox id={`${id}-until-close`} checked={untilClose.field.value} onCheckedChange={onUntilCloseChange} />
        <FieldLabel htmlFor={`${id}-until-close`} className="font-normal">
          {t('shiftNeeds.form.untilClose')}
        </FieldLabel>
      </Field>
    </div>
  );
}
