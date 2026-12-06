import {
  formatLocalDate,
  shiftFormSchema,
  shiftFormValues,
  shiftSchema,
  weekDays,
  type Shift,
  type ShiftRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState, type ChangeEvent } from 'react';
import { FormProvider, useForm, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { DeleteShiftDialog, type ShiftSummary } from '@/features/rota/delete-shift-dialog';
import { cn } from '@/lib/utils';
import { TriangleAlert } from 'lucide-react';
import { useRestVariant } from '@/features/rota/rest-badge-prototype';
import {
  ShiftRestDescriptions,
  ShiftRestWarningNotes,
  shiftButtonId,
  useShiftRestWarnings,
} from '@/features/rota/rest-warnings';
import {
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  shiftPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/rota-queries';
import { useCloseOfRotaDepartment } from '@/features/rota/shift-department-close';
import { ShiftFields } from '@/features/rota/shift-fields';
import { shiftRoleChoices } from '@/features/rota/shift-roles';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { useShiftMutation } from '@/features/rota/shift-mutation';
import { apiPatch } from '@/lib/api';

interface EditShiftDialogProps {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
}

export function EditShiftDialog({ rotaRef, shift, times }: EditShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const restWarnings = useShiftRestWarnings(rotaRef, shift.id);
  const variant = useRestVariant();
  const warned = restWarnings.sentences.length > 0;
  const summary: ShiftSummary = {
    name: staffMembers.find((staffMember) => staffMember.id === shift.staffMemberId)?.name,
    day: formatLocalDate(shiftFormValues(shift, timeZone).date),
    times,
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            'h-auto px-1 py-0.5 font-normal',
            warned && variant === 'B' && 'text-warning-foreground',
            warned && variant === 'C' && 'border border-warning-border bg-warning text-warning-foreground hover:bg-warning/80',
          )}
          aria-label={t('rota.editShift.label', summary)}
          id={shiftButtonId(shift.id)}
          aria-describedby={restWarnings.describedBy}
        >
          {warned && variant === 'B' && <TriangleAlert aria-hidden="true" />}
          {times}
        </Button>
      </DialogTrigger>
      <ShiftRestDescriptions sentences={restWarnings.sentences} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rota.editShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.editShift.description', summary)}</DialogDescription>
        </DialogHeader>
        <ShiftRestWarningNotes sentences={restWarnings.sentences} />
        <EditShiftForm
          rotaRef={rotaRef}
          shift={shift}
          summary={summary}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function EditShiftForm({
  rotaRef,
  shift,
  summary,
  onDone,
}: Omit<EditShiftDialogProps, 'times'> & {
  summary: ShiftSummary;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { shifts, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const queryClient = useQueryClient();
  const otherShifts = shifts.filter((other) => other.id !== shift.id);
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues(shift, timeZone),
  });
  const edit = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPatch(shiftPath(rotaRef, shift.id), request, shiftSchema),
    onSuccess: (updated) => {
      replaceShiftInRota(queryClient, rotaRef, updated);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      onDone();
    },
  });

  function onSubmit(request: ShiftRequest) {
    edit.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup>
          <ShiftPersonAndDayFields rotaRef={rotaRef} />
          <ShiftFields
            rotaRef={rotaRef}
            closeOfShiftDepartment={closeOfShiftDepartment}
            currentRole={{ id: shift.roleId, name: shift.role }}
          />
          <FieldError errors={[form.formState.errors.root]} />
        </FieldGroup>
        <DialogFooter>
          <DeleteShiftDialog
            rotaRef={rotaRef}
            shiftId={shift.id}
            summary={summary}
          />
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t('rota.editShift.cancel')}
            </Button>
          </DialogClose>
          <Button type="submit" disabled={edit.isPending}>
            {t('rota.editShift.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

function ShiftPersonAndDayFields({ rotaRef }: { rotaRef: RotaRef }) {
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
