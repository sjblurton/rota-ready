import { quarterHourTimes, type ShiftNeedFieldValues, type UsualDayForm } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type ChangeEvent } from 'react';
import { useController, useFormContext, useFormState, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EndTimeOptions } from '@/components/end-time-options/end-time-options';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

const times = quarterHourTimes();

export type FormWithShiftNeeds = Pick<UsualDayForm, 'shiftNeeds'>;

export type ShiftNeedName = `shiftNeeds.${number}`;

type ShiftNeedFieldName = `${ShiftNeedName}.${keyof ShiftNeedFieldValues}`;

type ShiftNeedEdge = 'start' | 'end';

interface OpeningHoursTickbox {
  tickbox: 'fromOpening' | 'untilClose';
  time: 'startTime' | 'endTime';
  label: 'shiftNeeds.form.fromOpening' | 'shiftNeeds.form.untilClose';
}

const openingHoursTickboxes: Record<ShiftNeedEdge, OpeningHoursTickbox> = {
  start: { tickbox: 'fromOpening', time: 'startTime', label: 'shiftNeeds.form.fromOpening' },
  end: { tickbox: 'untilClose', time: 'endTime', label: 'shiftNeeds.form.untilClose' },
};

export function useDepartmentRoles({ venueId, departmentId }: DepartmentRef) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  return roles.filter((role) => role.departmentId === departmentId);
}

function useShiftNeedFieldError(fieldName: ShiftNeedFieldName) {
  const { control, getFieldState } = useFormContext<FormWithShiftNeeds>();
  const formState = useFormState({ control, name: fieldName });
  return getFieldState(fieldName, formState).error;
}

function useFollowsOpeningHours(name: ShiftNeedName, edge: ShiftNeedEdge) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  return useWatch({ control, name: `${name}.${openingHoursTickboxes[edge].tickbox}` });
}

function useClearEndTimeMatchingStart(name: ShiftNeedName) {
  const { getValues, setValue } = useFormContext<FormWithShiftNeeds>();
  return (event: ChangeEvent<HTMLSelectElement>) => {
    if (getValues(`${name}.endTime`) === event.target.value) setValue(`${name}.endTime`, '');
  };
}

function useChosenStartTime(name: ShiftNeedName) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  const startTime = useWatch({ control, name: `${name}.startTime` });
  return useFollowsOpeningHours(name, 'start') ? '' : startTime;
}

export function ShiftNeedFields({ department, name }: { department: DepartmentRef; name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const roles = useDepartmentRoles(department);
  const { register } = useFormContext<FormWithShiftNeeds>();
  const roleError = useShiftNeedFieldError(`${name}.roleId`);
  const headcountError = useShiftNeedFieldError(`${name}.headcount`);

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

function StartFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { register } = useFormContext<FormWithShiftNeeds>();
  const error = useShiftNeedFieldError(`${name}.startTime`);
  const fromOpening = useFollowsOpeningHours(name, 'start');
  const clearEndTimeMatchingStart = useClearEndTimeMatchingStart(name);

  return (
    <div className="flex flex-col gap-3">
      {!fromOpening && (
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('shiftNeeds.form.startTime')}</FieldLabel>
          <NativeSelect
            id={id}
            className="w-full"
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            {...register(`${name}.startTime`, { onChange: clearEndTimeMatchingStart })}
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
      <OpeningHoursTickboxField name={name} edge="start" />
    </div>
  );
}

function EndFields({ name }: { name: ShiftNeedName }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<FormWithShiftNeeds>();
  const endTime = useController({ control, name: `${name}.endTime` });
  const error = endTime.fieldState.error;
  const untilClose = useFollowsOpeningHours(name, 'end');
  const startTime = useChosenStartTime(name);

  return (
    <div className="flex flex-col gap-3">
      {!untilClose && (
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('shiftNeeds.form.endTime')}</FieldLabel>
          <NativeSelect
            id={id}
            className="w-full"
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            {...endTime.field}
          >
            <NativeSelectOption value="">{t('shiftNeeds.form.chooseTime')}</NativeSelectOption>
            <EndTimeOptions startTime={startTime} />
          </NativeSelect>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      )}
      <OpeningHoursTickboxField name={name} edge="end" />
    </div>
  );
}

function OpeningHoursTickboxField({ name, edge }: { name: ShiftNeedName; edge: ShiftNeedEdge }) {
  const { t } = useTranslation();
  const id = useId();
  const { tickbox, time, label } = openingHoursTickboxes[edge];
  const { control, clearErrors } = useFormContext<FormWithShiftNeeds>();
  const followsOpeningHours = useController({ control, name: `${name}.${tickbox}` });

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors(`${name}.${time}`);
    followsOpeningHours.field.onChange(checked === true);
  }

  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={followsOpeningHours.field.value} onCheckedChange={onCheckedChange} />
      <FieldLabel htmlFor={id} className="font-normal">
        {t(label)}
      </FieldLabel>
    </Field>
  );
}
