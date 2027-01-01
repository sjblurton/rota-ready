import { shiftFormSchema, shiftFormValues, shiftSchema, type Shift, type ShiftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  rotaQuery,
  shiftPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useHoldForShiftForm } from '@/features/rota/hooks/shift-forms/shift-forms';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { apiPatch } from '@/lib/api/api';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useShiftConflict } from '../use-shift-conflict/use-shift-conflict';

function useShiftBeingEdited(rotaRef: RotaRef, shift: Shift) {
  const [seen, setSeen] = useState(shift);
  const { shifts, timeZone, staffMembers } = useRotaWeek(rotaRef);
  const seenStaffMember = staffMembers.find(({ id }) => id === seen.staffMemberId);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const otherShifts = shifts.filter((other) => other.id !== shift.id);
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues({ shift, timeZone }),
  });
  function takeTheirsAroundTyping(theirs: Shift) {
    setSeen(theirs);
    form.reset(shiftFormValues({ shift: theirs, timeZone }), { keepDirtyValues: true });
  }
  return { seen, seenStaffMember, form, timeZone, closeOfShiftDepartment, takeTheirsAroundTyping };
}

function useIsDeleted(rotaRef: RotaRef, shiftId: string) {
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  return rota.shifts.every(({ id }) => id !== shiftId);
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
  keepTyping: ((theirs: Shift) => void) | undefined;
};

function useSaveEditedShift(options: UseSaveEditedShiftArguments) {
  const { rotaRef, seen, form, timeZone, isStillShown, onDone, keepTyping } = options;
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
    keepTyping,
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
  const { form, seen, seenStaffMember, timeZone, closeOfShiftDepartment } = edited;
  const { isDirty } = form.formState;
  const { keepElement, isAttached } = useFormElement();
  function isStillShown() {
    return isAttached() && isOpen();
  }
  const keepTyping = isDirty ? edited.takeTheirsAroundTyping : undefined;
  const { isSaving, onSubmit, saveThen } = useSaveEditedShift({
    ...edited,
    rotaRef,
    isStillShown,
    onDone,
    keepTyping,
  });
  const isDeleted = useIsDeleted(rotaRef, shift.id);
  useHoldForShiftForm({
    departmentId: rotaRef.departmentId,
    weekStart: rotaRef.weekStart,
    staffMember: seenStaffMember,
    edited: { shift: seen, timeZone },
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: isDirty && !isSaving, isSaving: isSaving });

  function attachForm(element: HTMLFormElement | null) {
    const forgetElement = keepElement(element);
    const unregister = unsavedChangesRef(element);
    return () => {
      forgetElement();
      unregister?.();
    };
  }

  function addAnother() {
    if (!onAddAnother) {
      return;
    }
    if (!isDirty) {
      onAddAnother(seen);
      return;
    }
    void form.handleSubmit((request) => saveThen(request, onAddAnother))();
  }

  return {
    form,
    seen,
    closeOfShiftDepartment,
    attachForm,
    isStillShown,
    isSaving,
    isDeleted,
    keepTyping,
    onSubmit,
    addAnother,
  };
}
