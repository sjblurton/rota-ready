import { shiftFormValues, type Shift } from '@rota-ready/shared';
import { useShiftFormSchema } from '@/features/rota/components/rota-page/rota-grid/use-shift-form-schema/use-shift-form-schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useHoldForShiftForm } from '@/features/rota/hooks/shift-forms/shift-forms';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useIsDeleted } from '../use-is-deleted/use-is-deleted';
import { useTakeTheirs } from './use-take-theirs/use-take-theirs';
import { useSaveEditedShift } from './use-save-edited-shift/use-save-edited-shift';

type UseShiftBeingEditedArguments = { rotaRef: RotaRef; seen: Shift };

function useShiftBeingEdited({ rotaRef, seen }: UseShiftBeingEditedArguments) {
  const { shifts, timeZone, knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const seenStaffMember = staffMembers.find(({ id }) => id === seen.staffMemberId);
  const closeOfShiftDepartment = useCloseOfRotaDepartment(rotaRef);
  const otherShifts = shifts.filter((other) => other.id !== seen.id);
  const schemaOfForm = useShiftFormSchema(rotaRef.venueId);
  const form = useForm({
    resolver: zodResolver(schemaOfForm(closeOfShiftDepartment, otherShifts)),
    defaultValues: shiftFormValues({ shift: seen, timeZone }),
  });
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

type UseEditShiftFormArguments = {
  rotaRef: RotaRef;
  seen: Shift;
  onTakeTheirs: (theirs: Shift) => void;
  isOpen: () => boolean;
  onDone: () => void;
  onAddAnother: ((saved: Shift) => void) | undefined;
};

export function useEditShiftForm(options: UseEditShiftFormArguments) {
  const { rotaRef, onTakeTheirs, isOpen, onDone, onAddAnother } = options;
  const edited = useShiftBeingEdited(options);
  const { form, seen, seenStaffMember, timeZone, closeOfShiftDepartment } = edited;
  const { isDirty } = form.formState;
  const { keepElement, isAttached } = useFormElement();
  function isStillShown() {
    return isAttached() && isOpen();
  }
  const takeTheirs = useTakeTheirs({ rotaRef, seen, form, onTakeTheirs });
  const keepTyping = isDirty ? takeTheirs : undefined;
  const { isSaving, onSubmit, saveThen } = useSaveEditedShift({
    ...edited,
    rotaRef,
    isStillShown,
    onDone,
    keepTyping,
  });
  const isDeleted = useIsDeleted(rotaRef, seen.id);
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
