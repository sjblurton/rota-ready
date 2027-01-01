import { shiftFormSchema, shiftFormValues, shiftSchema, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  shiftPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { holdForShiftForm } from '@/features/rota/queries/shift-forms-queries/shift-forms-queries';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { apiPatch } from '@/lib/api/api';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useShiftConflict } from '../use-shift-conflict/use-shift-conflict';

function useShiftBeingEdited(rotaRef: RotaRef, shift: Shift) {
  const [seen] = useState(shift);
  const { shifts, timeZone, staffMembers } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const otherShifts = shifts.filter((other) => other.id !== shift.id);
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues({ shift, timeZone }),
  });
  const seenStaffMember = staffMembers.find(({ id }) => id === seen.staffMemberId);
  return { seen, seenStaffMember, form, timeZone, closeOfShiftDepartment };
}

function useFormElement() {
  const formElement = useRef<HTMLFormElement>(null);

  function keepElement(element: HTMLFormElement | null) {
    formElement.current = element;
    return () => {
      formElement.current = null;
    };
  }

  function isAttached() {
    return formElement.current !== null;
  }

  return { keepElement, isAttached };
}

type UseSaveEditedShiftArguments = ReturnType<typeof useShiftBeingEdited> & {
  rotaRef: RotaRef;
  isStillShown: () => boolean;
  onDone: () => void;
};

function useSaveEditedShift({ rotaRef, seen, form, timeZone, isStillShown, onDone }: UseSaveEditedShiftArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const shownWhenSaved = useRef(false);
  function onSuccess(updated: Shift) {
    shownWhenSaved.current = isStillShown();
    replaceShiftInRota(queryClient, rotaRef, updated);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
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
    send: (request) => apiPatch(shiftPath(rotaRef, seen.id), { ...request, version: seen.version }, shiftSchema),
    onSuccess,
    onRefusedAsChanged: saveRefused,
  });

  function onSubmit(request: ShiftRequest) {
    edit.mutate(request);
  }

  function saveThen(request: ShiftRequest, afterwards: (saved: Shift) => void) {
    edit.mutate(request, {
      onSuccess: (saved) => {
        if (shownWhenSaved.current) {
          afterwards(saved);
        }
      },
    });
  }

  return { isSaving: edit.isPending, onSubmit, saveThen };
}

type UseEditShiftFormArguments = {
  rotaRef: RotaRef;
  shift: Shift;
  isOpen: () => boolean;
  onDone: () => void;
  onAddAnother: ((saved: Shift) => void) | undefined;
};

export function useEditShiftForm({ rotaRef, shift, isOpen, onDone, onAddAnother }: UseEditShiftFormArguments) {
  const edited = useShiftBeingEdited(rotaRef, shift);
  const { form, seen, seenStaffMember, closeOfShiftDepartment } = edited;
  const { isDirty } = form.formState;
  const { keepElement, isAttached } = useFormElement();
  const queryClient = useQueryClient();
  function isStillShown() {
    return isAttached() && isOpen();
  }
  const { isSaving, onSubmit, saveThen } = useSaveEditedShift({ ...edited, rotaRef, isStillShown, onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: isDirty && !isSaving, isSaving: isSaving });

  function attachForm(element: HTMLFormElement | null) {
    const forgetElement = keepElement(element);
    const { departmentId, weekStart } = rotaRef;
    const letGo = holdForShiftForm(queryClient, {
      departmentId,
      weekStart,
      staffMember: seenStaffMember,
      edited: { shift: seen, timeZone: edited.timeZone },
    });
    const unregister = unsavedChangesRef(element);
    return () => {
      forgetElement();
      letGo();
      unregister?.();
    };
  }

  function addAnother() {
    if (!onAddAnother) {
      return;
    }
    if (!isDirty) {
      onAddAnother(shift);
      return;
    }
    void form.handleSubmit((request) => saveThen(request, onAddAnother))();
  }

  return { form, seen, closeOfShiftDepartment, attachForm, isStillShown, isSaving, onSubmit, addAnother };
}
