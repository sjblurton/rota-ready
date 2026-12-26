import { shiftFormSchema, shiftSchema, type ShiftRequest, type StaffMember } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  addShiftToRota,
  refetchRotaAfterShiftsChange,
  shiftsPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useFormElement } from '@/features/rota/components/rota-page/rota-grid/form-element/form-element';
import { useCloseOfNewShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { apiPost } from '@/lib/api/api';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

function useNewShiftForm(rotaRef: RotaRef, staffMember: StaffMember, day: string) {
  const { shifts, staffMembers, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfNewShiftDepartment(rotaRef, staffMembers);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const [firstChoice] = shiftRoleChoices(staffMember, venueRoles, rotaRef.departmentId);
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, shifts)),
    defaultValues: {
      staffMemberId: staffMember.id,
      date: day,
      startTime: '',
      endTime: '',
      untilClose: false,
      roleId: firstChoice?.id ?? '',
      notes: '',
    },
  });
  return { form, closeOfShiftDepartment, timeZone };
}

type ShiftForm = Parameters<typeof useShiftMutation>[0]['form'];

type UseSendNewShiftArguments = {
  rotaRef: RotaRef;
  form: ShiftForm;
  timeZone: string;
  isStillShown: () => boolean;
  onDone: () => void;
};

function useSendNewShift({ rotaRef, form, timeZone, isStillShown, onDone }: UseSendNewShiftArguments) {
  const queryClient = useQueryClient();
  const add = useShiftMutation({
    form,
    timeZone,
    isStillShown,
    send: (request) => apiPost(shiftsPath(rotaRef), request, shiftSchema),
    onSuccess: (shift) => {
      addShiftToRota(queryClient, rotaRef, shift);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    },
  });

  function onSubmit(request: ShiftRequest) {
    add.mutate(request, { onSuccess: onDone });
  }

  return { isPending: add.isPending, onSubmit };
}

type UseAddShiftFormArguments = {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  onDone: () => void;
};

export function useAddShiftForm({ rotaRef, staffMember, day, onDone }: UseAddShiftFormArguments) {
  const { form, closeOfShiftDepartment, timeZone } = useNewShiftForm(rotaRef, staffMember, day);
  const { isDirty } = form.formState;
  const { keepElement, isAttached } = useFormElement();
  const sendArguments = { rotaRef, form, timeZone, isStillShown: isAttached, onDone };
  const { isPending, onSubmit } = useSendNewShift(sendArguments);
  const unsavedChangesRef = useUnsavedChangesRef(isDirty && !isPending);

  function attachForm(element: HTMLFormElement | null) {
    const forgetElement = keepElement(element);
    const unregister = unsavedChangesRef(element);
    return () => {
      forgetElement();
      unregister?.();
    };
  }

  return { form, closeOfShiftDepartment, attachForm, isPending, onSubmit };
}
