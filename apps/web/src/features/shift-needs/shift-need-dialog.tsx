import {
  quarterHourTimes,
  shiftNeedFormSchema,
  type ShiftNeed,
  type ShiftNeedForm,
  type ShiftNeedRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useId, useState, type ChangeEvent } from 'react';
import { FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { EndTimeOptions } from '@/components/end-time-options';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { DepartmentRef } from '@/features/opening-hours/opening-hours-queries';
import { useAddShiftNeed, useEditShiftNeed, useRemoveShiftNeed } from '@/features/shift-needs/shift-need-mutations';
import { rolesQuery } from '@/features/staff-members/role-queries';

const times = quarterHourTimes();

function useShiftNeedText({ venueId }: DepartmentRef, { roleId, startTime, endTime, headcount }: ShiftNeed) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  return {
    roleName: roles.find((role) => role.id === roleId)?.name ?? '',
    times: t('shiftNeeds.card.times', {
      startTime: startTime ?? t('shiftNeeds.card.open'),
      endTime: endTime ?? t('shiftNeeds.card.close'),
    }),
    headcount: t('shiftNeeds.card.headcount', { count: headcount }),
  };
}

function useDepartmentRoles({ venueId, departmentId }: DepartmentRef) {
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  return roles.filter((role) => role.departmentId === departmentId);
}

function useShiftNeedForm(weekday: Weekday, defaultValues: ShiftNeedForm) {
  return useForm<ShiftNeedForm, unknown, ShiftNeedRequest>({
    resolver: zodResolver(shiftNeedFormSchema(weekday)),
    defaultValues,
  });
}

interface AddShiftNeedDialogProps {
  department: DepartmentRef;
  weekday: Weekday;
}

export function AddShiftNeedDialog({ department, weekday }: AddShiftNeedDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          aria-label={t('shiftNeeds.add.label', { weekday: weekdayName })}
        >
          <PlusIcon aria-hidden="true" />
          {t('shiftNeeds.add.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('shiftNeeds.add.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('shiftNeeds.form.description')}</DialogDescription>
        </DialogHeader>
        <AddShiftNeedForm department={department} weekday={weekday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddShiftNeedForm({ department, weekday, onDone }: AddShiftNeedDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const [firstRole] = useDepartmentRoles(department);
  const form = useShiftNeedForm(weekday, {
    roleId: firstRole?.id ?? '',
    startTime: '',
    fromOpening: false,
    endTime: '',
    untilClose: false,
    headcount: 1,
  });
  const add = useAddShiftNeed(department, { onSuccess: onDone });

  if (!firstRole) return <NoRolesInDepartment />;

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit((request) => add.mutate(request))}>
        <ShiftNeedFields department={department} />
        <DialogFooter>
          <CancelButton />
          <Button type="submit" disabled={add.isPending}>
            {t('shiftNeeds.form.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

interface EditShiftNeedDialogProps {
  department: DepartmentRef;
  shiftNeed: ShiftNeed;
}

export function EditShiftNeedDialog({ department, shiftNeed }: EditShiftNeedDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { roleName, times: shownTimes, headcount } = useShiftNeedText(department, shiftNeed);
  const weekdayName = t(`openingHours.weekday.${shiftNeed.weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          aria-label={t('shiftNeeds.edit.label', { role: roleName, times: shownTimes, count: shiftNeed.headcount })}
          className="h-auto w-full min-w-0 flex-col items-stretch gap-0 px-2 py-1 text-left font-normal whitespace-normal"
        >
          <span className="font-medium break-words">{roleName}</span>
          <span className="flex flex-wrap justify-between gap-x-2 text-muted-foreground">
            <span>{shownTimes}</span>
            <span>{headcount}</span>
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('shiftNeeds.edit.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('shiftNeeds.form.description')}</DialogDescription>
        </DialogHeader>
        <EditShiftNeedForm department={department} shiftNeed={shiftNeed} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditShiftNeedForm({ department, shiftNeed, onDone }: EditShiftNeedDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const form = useShiftNeedForm(shiftNeed.weekday, {
    roleId: shiftNeed.roleId,
    startTime: shiftNeed.startTime ?? '',
    fromOpening: shiftNeed.startTime === null,
    endTime: shiftNeed.endTime ?? '',
    untilClose: shiftNeed.endTime === null,
    headcount: shiftNeed.headcount,
  });
  const edit = useEditShiftNeed(department, shiftNeed.id, { onSuccess: onDone });
  const remove = useRemoveShiftNeed(department, shiftNeed.id, { onSuccess: onDone });
  const saving = edit.isPending || remove.isPending;

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit((request) => edit.mutate(request))}>
        <ShiftNeedFields department={department} />
        <DialogFooter className="sm:justify-between">
          <Button type="button" variant="destructive" disabled={saving} onClick={() => remove.mutate(undefined)}>
            {t('shiftNeeds.edit.remove')}
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <CancelButton />
            <Button type="submit" disabled={saving}>
              {t('shiftNeeds.form.save')}
            </Button>
          </div>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

function NoRolesInDepartment() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">{t('shiftNeeds.form.noRoles')}</p>
      <DialogFooter>
        <CancelButton />
      </DialogFooter>
    </div>
  );
}

function CancelButton() {
  const { t } = useTranslation();

  return (
    <DialogClose asChild>
      <Button type="button" variant="outline">
        {t('shiftNeeds.form.cancel')}
      </Button>
    </DialogClose>
  );
}

function ShiftNeedFields({ department }: { department: DepartmentRef }) {
  const { t } = useTranslation();
  const id = useId();
  const roles = useDepartmentRoles(department);
  const { register, formState } = useFormContext<ShiftNeedForm>();
  const { errors } = formState;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!errors.roleId} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-role`}>{t('shiftNeeds.form.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          className="w-full"
          aria-invalid={!!errors.roleId}
          aria-describedby={`${id}-role-cover ${id}-role-error`}
          {...register('roleId')}
        >
          {roles.map((role) => (
            <NativeSelectOption key={role.id} value={role.id}>
              {role.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldDescription id={`${id}-role-cover`}>{t('shiftNeeds.form.roleCover')}</FieldDescription>
        <FieldError id={`${id}-role-error`} errors={[errors.roleId]} />
      </Field>
      <StartFields />
      <EndFields />
      <Field data-invalid={!!errors.headcount}>
        <FieldLabel htmlFor={`${id}-headcount`}>{t('shiftNeeds.form.headcount')}</FieldLabel>
        <Input
          id={`${id}-headcount`}
          type="number"
          inputMode="numeric"
          aria-invalid={!!errors.headcount}
          aria-describedby={`${id}-headcount-error`}
          {...register('headcount')}
        />
        <FieldError id={`${id}-headcount-error`} errors={[errors.headcount]} />
      </Field>
    </div>
  );
}

function StartFields() {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState, getValues, setValue, control, clearErrors } = useFormContext<ShiftNeedForm>();
  const fromOpening = useController({ control, name: 'fromOpening' });
  const error = formState.errors.startTime;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    if (getValues('endTime') === event.target.value) setValue('endTime', '');
  }

  function onFromOpeningChange(checked: boolean | 'indeterminate') {
    clearErrors('startTime');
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
            {...register('startTime', { onChange })}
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

function EndFields() {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<ShiftNeedForm>();
  const startTime = useWatch({ control, name: 'startTime' });
  const fromOpening = useWatch({ control, name: 'fromOpening' });
  const untilClose = useController({ control, name: 'untilClose' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;

  function onUntilCloseChange(checked: boolean | 'indeterminate') {
    clearErrors('endTime');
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
