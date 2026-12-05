import {
  formatLocalDate,
  shiftFormSchema,
  shiftFormValues,
  shiftSchema,
  type Shift,
  type ShiftRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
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
import { FieldError, FieldGroup } from '@/components/ui/field';
import { DeleteShiftDialog, type ShiftSummary } from '@/features/rota/delete-shift-dialog';
import {
  refetchRota,
  replaceShiftInRota,
  shiftPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/rota-queries';
import { useCloseOfRotaDepartment } from '@/features/rota/shift-department-close';
import { ShiftFields } from '@/features/rota/shift-fields';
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
          className="h-auto px-1 py-0.5 font-normal"
          aria-label={t('rota.editShift.label', summary)}
        >
          {times}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rota.editShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.editShift.description', summary)}</DialogDescription>
        </DialogHeader>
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
  const { shifts, staffMembers, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const queryClient = useQueryClient();
  const otherShifts = shifts.filter((other) => other.id !== shift.id);
  const usualRoleId = staffMembers.find(({ id }) => id === shift.staffMemberId)?.usualRole.id;
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues(shift, timeZone, usualRoleId),
  });
  const edit = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPatch(shiftPath(rotaRef, shift.id), request, shiftSchema),
    onSuccess: (updated) => {
      replaceShiftInRota(queryClient, rotaRef, updated);
      refetchRota(queryClient, rotaRef);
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
          <ShiftFields
            rotaRef={rotaRef}
            staffMembers={staffMembers}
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
