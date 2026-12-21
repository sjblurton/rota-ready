import { shiftFormSchema, shiftFormValues, shiftSchema, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogFooter } from '@/shadcn/components/ui/dialog';
import { FieldGroup } from '@/shadcn/components/ui/field';
import {
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  shiftPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import {
  DeleteShiftDialog,
  type ShiftSummary,
} from '@/features/rota/components/rota-page/rota-grid/edit-shift-dialog/delete-shift-dialog/delete-shift-dialog';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { ShiftFields } from '@/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { apiPatch } from '@/lib/api/api';
import { ShiftChangedDialog } from '../shift-changed-dialog/shift-changed-dialog';
import { useShiftConflict } from '../use-shift-conflict/use-shift-conflict';
import { ShiftPersonAndDayFields } from './shift-person-and-day-fields/shift-person-and-day-fields';

interface EditShiftFormProps {
  rotaRef: RotaRef;
  shift: Shift;
  summary: ShiftSummary;
  onDone: () => void;
  onAddAnother: ((saved: Shift) => void) | undefined;
  showUnavailable: boolean;
}

export function EditShiftForm({ rotaRef, shift, summary, onDone, onAddAnother, showUnavailable }: EditShiftFormProps) {
  const { t } = useTranslation();
  const [seen] = useState(shift);
  const [isAddingAnother, setIsAddingAnother] = useState(false);
  const { shifts, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const queryClient = useQueryClient();
  const otherShifts = shifts.filter((other) => other.id !== shift.id);
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues({ shift, timeZone }),
  });
  const { conflict, onRefused, keepTheirs, clear } = useShiftConflict({ rotaRef, shift: seen, onDone });
  function onSuccess(updated: Shift) {
    replaceShiftInRota(queryClient, rotaRef, updated);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }
  const edit = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPatch(shiftPath(rotaRef, shift.id), { ...request, version: seen.version }, shiftSchema),
    onSuccess,
    onRefusedAsChanged: onRefused,
  });
  const saveOverChanges = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPatch(shiftPath(rotaRef, shift.id), { ...request, saveOverChanges: true }, shiftSchema),
    onSuccess,
    onRefusedAsChanged: onRefused,
  });

  const { isDirty } = form.formState;
  const isSaving = edit.isPending || saveOverChanges.isPending;

  function onSubmit(request: ShiftRequest) {
    setIsAddingAnother(false);
    edit.mutate(request);
  }

  function saveMine() {
    clear();
    const afterSaving = isAddingAnother && onAddAnother ? { onSuccess: onAddAnother } : undefined;
    void form.handleSubmit((request) => saveOverChanges.mutate(request, afterSaving))();
  }

  function addAnother() {
    if (!onAddAnother) {
      return;
    }
    if (!isDirty) {
      onAddAnother(shift);
      return;
    }
    setIsAddingAnother(true);
    void form.handleSubmit((request) => edit.mutate(request, { onSuccess: onAddAnother }))();
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <FieldGroup>
          <ShiftPersonAndDayFields rotaRef={rotaRef} />
          <ShiftFields
            rotaRef={rotaRef}
            closeOfShiftDepartment={closeOfShiftDepartment}
            currentRole={{ id: shift.roleId, name: shift.role }}
            showUnavailableDay={showUnavailable}
          />
          <FieldError errors={[form.formState.errors.root]} />
        </FieldGroup>
        <DialogFooter className="sm:flex-wrap">
          {onAddAnother && (
            <Button type="button" variant="outline" disabled={isSaving} onClick={addAnother}>
              {t('rota.editShift.addAnother')}
            </Button>
          )}
          <DeleteShiftDialog rotaRef={rotaRef} shift={seen} summary={summary} onDone={onDone} />
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t('rota.editShift.cancel')}
            </Button>
          </DialogClose>
          <Button type="submit" disabled={isSaving}>
            {t('rota.editShift.submit')}
          </Button>
        </DialogFooter>
      </form>
      {conflict && (
        <ShiftChangedDialog
          rotaRef={rotaRef}
          conflict={conflict}
          action="save"
          onKeepTheirs={keepTheirs}
          onSaveMine={saveMine}
        />
      )}
    </FormProvider>
  );
}
