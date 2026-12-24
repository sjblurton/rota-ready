import { shiftFormSchema, shiftFormValues, shiftSchema, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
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
import { ShiftNotices } from '@/features/rota/components/rota-page/rota-grid/shift-notices/shift-notices';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { apiPatch } from '@/lib/api/api';
import { useShiftConflict } from '../use-shift-conflict/use-shift-conflict';
import { ShiftPersonAndDayFields } from './shift-person-and-day-fields/shift-person-and-day-fields';

interface EditShiftFormProps {
  rotaRef: RotaRef;
  shift: Shift;
  summary: ShiftSummary;
  isOpen: () => boolean;
  onDone: () => void;
  onAddAnother: ((saved: Shift) => void) | undefined;
  isPhone: boolean;
  children: ReactNode;
}

export function EditShiftForm({
  rotaRef,
  shift,
  summary,
  isOpen,
  onDone,
  onAddAnother,
  isPhone,
  children,
}: EditShiftFormProps) {
  const { t } = useTranslation();
  const [seen] = useState(shift);
  const formElement = useRef<HTMLFormElement>(null);
  const { shifts, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const queryClient = useQueryClient();
  const otherShifts = shifts.filter((other) => other.id !== shift.id);
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues({ shift, timeZone }),
  });
  const shownWhenSaved = useRef(false);
  function onSuccess(updated: Shift) {
    shownWhenSaved.current = isStillShown();
    replaceShiftInRota(queryClient, rotaRef, updated);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }
  function isStillShown() {
    return formElement.current !== null && isOpen();
  }
  const { onRefused } = useShiftConflict({
    rotaRef,
    shift: seen,
    action: 'save',
    isOpen: isStillShown,
    onDone,
    onAlreadySaved: onSuccess,
  });
  function saveRefused(error: unknown, request: ShiftRequest) {
    return onRefused(error, request).then((isDealtWith) => {
      if (!isDealtWith) {
        toastApiError(t, error);
      }
    });
  }
  const edit = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPatch(shiftPath(rotaRef, shift.id), { ...request, version: seen.version }, shiftSchema),
    onSuccess,
    onRefusedAsChanged: saveRefused,
  });

  const { isDirty } = form.formState;
  const isSaving = edit.isPending;

  function onSubmit(request: ShiftRequest) {
    edit.mutate(request);
  }

  function addAnother() {
    if (!onAddAnother) {
      return;
    }
    if (!isDirty) {
      onAddAnother(shift);
      return;
    }
    void form.handleSubmit((request) =>
      edit.mutate(request, {
        onSuccess: (saved) => {
          if (shownWhenSaved.current) {
            onAddAnother(saved);
          }
        },
      }),
    )();
  }

  return (
    <FormProvider {...form}>
      <form
        ref={formElement}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <DialogBody>
          {children}
          <FieldGroup>
            {isPhone && <ShiftNotices rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />}
            <ShiftPersonAndDayFields
              rotaRef={rotaRef}
              ignoredShiftId={shift.id}
              closeOfShiftDepartment={closeOfShiftDepartment}
            />
            <ShiftFields
              rotaRef={rotaRef}
              closeOfShiftDepartment={closeOfShiftDepartment}
              currentRole={{ id: shift.roleId, name: shift.role }}
              showUnavailableDay={isPhone}
              noticesShownAbove={isPhone}
              ignoredShiftId={shift.id}
            />
            <FieldError errors={[form.formState.errors.root]} />
          </FieldGroup>
        </DialogBody>
        <DialogFooter>
          {onAddAnother && (
            <Button type="button" variant="outline" disabled={isSaving} onClick={addAnother}>
              {t('rota.editShift.addAnother')}
            </Button>
          )}
          <DeleteShiftDialog
            rotaRef={rotaRef}
            shift={seen}
            summary={summary}
            isOpen={isStillShown}
            isDisabled={isSaving}
            onDone={onDone}
          />
          <DialogClose asChild>
            <DialogCancel>{t('rota.editShift.cancel')}</DialogCancel>
          </DialogClose>
          <Button type="submit" disabled={isSaving}>
            {t('rota.editShift.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
