import { shiftFormSchema, shiftSchema, type ShiftRequest, type StaffMember } from '@rota-ready/shared';
import { useShiftFormSchema } from '@/features/rota/components/rota-page/rota-grid/use-shift-form-schema/use-shift-form-schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import type { z } from 'zod';
import {
  addShiftToRota,
  refetchRotaAfterShiftsChange,
  shiftsPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import {
  useCloseOfNewShiftDepartment,
  type CloseOfShiftDepartment,
} from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';
import { useHoldForShiftForm } from '@/features/rota/hooks/shift-forms/shift-forms';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { apiPost } from '@/lib/api/api';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useRefusedDayText } from './refused-day-text/refused-day-text';
import type { ShiftDay } from './shift-day-plan/shift-day-plan';
import { useSendShiftDays } from './use-send-shift-days/use-send-shift-days';
import { useShiftDayPlanner } from './use-shift-day-planner';

type NewShiftInput = z.input<ReturnType<typeof shiftFormSchema>>;

function canTakeShift(day: ShiftDay) {
  return day.isPicked && !day.refusal;
}

function toShiftRequest(request: ShiftRequest, { startsAt, endsAt }: NonNullable<ShiftDay['times']>): ShiftRequest {
  const { staffMemberId, roleId, notes } = request;
  const shared = { staffMemberId, roleId, notes, startsAt: startsAt.toISOString() };
  return request.untilClose
    ? { ...shared, untilClose: true }
    : { ...shared, untilClose: false, endsAt: endsAt.toISOString() };
}

type UseNewShiftFormArguments = {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  pickedDays: string[];
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

function useNewShiftForm({ rotaRef, staffMember, day, pickedDays, closeOfShiftDepartment }: UseNewShiftFormArguments) {
  const { shifts } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const [firstChoice] = shiftRoleChoices(staffMember, venueRoles, rotaRef.departmentId);
  const planFor = useShiftDayPlanner({ rotaRef, staffMemberId: staffMember.id, pickedDays, closeOfShiftDepartment });
  const schemaOfForm = useShiftFormSchema(rotaRef.venueId);
  const validate = zodResolver(schemaOfForm(closeOfShiftDepartment, shifts));

  const resolver: Resolver<NewShiftInput, unknown, ShiftRequest> = (values, context, options) => {
    if (pickedDays.length <= 1) {
      return validate(values, context, options);
    }
    const plan = planFor({ ...values, untilClose: values.untilClose === true, roleId: values.roleId ?? '' });
    return validate({ ...values, date: plan.find(canTakeShift)?.date ?? values.date }, context, options);
  };

  const form = useForm<NewShiftInput, unknown, ShiftRequest>({
    resolver,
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
  const [startTime, endTime, untilClose, roleId] = useWatch({
    control: form.control,
    name: ['startTime', 'endTime', 'untilClose', 'roleId'],
  });
  const chosen = { startTime, endTime, untilClose: untilClose === true, roleId: roleId ?? '' };
  const departmentClose = closeOfShiftDepartment({ staffMemberId: staffMember.id, roleId: roleId || null });
  const notes = useWatch({ control: form.control, name: 'notes' });
  const formAsShown = JSON.stringify([pickedDays, chosen, notes]);
  return { form, formAsShown, plan: planFor(chosen), isUntilClose: chosen.untilClose, departmentClose };
}

type ShiftForm = Parameters<typeof useShiftMutation>[0]['form'];

type UseSendNewShiftArguments = {
  rotaRef: RotaRef;
  form: ShiftForm;
  timeZone: string;
  onDone: () => void;
};

function useSendNewShift({ rotaRef, form, timeZone, onDone }: UseSendNewShiftArguments) {
  const queryClient = useQueryClient();
  const add = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPost(shiftsPath(rotaRef), request, shiftSchema),
    onSuccess: (shift) => {
      addShiftToRota(queryClient, rotaRef, shift);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      onDone();
    },
  });

  return { isPending: add.isPending, send: add.mutate };
}

type UseAddShiftFormArguments = {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  onDone: () => void;
};

export function useAddShiftForm({ rotaRef, staffMember, day, onDone }: UseAddShiftFormArguments) {
  const [pickedDays, setPickedDays] = useState([day]);
  const latestPickedDays = useRef(pickedDays);
  const { knownStaffMembers: staffMembers, timeZone } = useRotaWeek(rotaRef);
  useHoldForShiftForm({ departmentId: rotaRef.departmentId, weekStart: rotaRef.weekStart, staffMember });
  const closeOfShiftDepartment = useCloseOfNewShiftDepartment(rotaRef, staffMembers);
  const { form, formAsShown, plan, isUntilClose, departmentClose } = useNewShiftForm({
    rotaRef,
    staffMember,
    day,
    pickedDays,
    closeOfShiftDepartment,
  });
  const names = {
    staffMemberName: staffMember.name,
    departmentName: departmentClose.departmentNameIfSeveral,
    timeZone,
  };
  const reasons = useRefusedDayText(names);
  const single = useSendNewShift({ rotaRef, form, timeZone, onDone });
  const several = useSendShiftDays({ rotaRef, ...names, formAsShown, onDone });
  const isPending = single.isPending || several.isPending;
  const hasPickedOtherDays = pickedDays.length !== 1 || pickedDays[0] !== day;
  const unsavedChangesRef = useUnsavedChangesRef({
    hasChanges: (form.formState.isDirty || hasPickedOtherDays) && !isPending,
    isSaving: isPending,
  });
  const addable = plan.filter(canTakeShift);
  const isSeveralDays = pickedDays.length > 1;

  function toggleDay(date: string) {
    const next = pickedDays.includes(date)
      ? pickedDays.filter((picked) => picked !== date)
      : [...pickedDays, date].toSorted();
    latestPickedDays.current = next;
    flushSync(() => setPickedDays(next));
    form.clearErrors('root');
    form.clearErrors(['date', 'untilClose']);
    const [first] = next;
    if (first) {
      form.setValue('date', first);
    }
    if (form.getFieldState('endTime').error) {
      void form.trigger('endTime');
    }
  }

  function onSubmit(request: ShiftRequest) {
    if (!isSeveralDays) {
      several.reset();
      single.send(request);
      return;
    }
    several.send({
      formAsSent: formAsShown,
      shifts: addable.flatMap(({ times }) => (times ? [toShiftRequest(request, times)] : [])),
      refusedByTheForm: plan
        .filter((each) => each.isPicked && each.refusal)
        .map((each) => ({ date: each.date, reason: reasons.predicted(each) })),
    });
  }

  return {
    ...names,
    form,
    closeOfShiftDepartment,
    unsavedChangesRef,
    pickedDays: { dates: pickedDays, isSeveralNow: () => latestPickedDays.current.length > 1 },
    plan,
    isUntilClose,
    toggleDay,
    isSeveralDays,
    shiftsToAdd: isSeveralDays ? addable.length : 1,
    canSubmit: !isPending && pickedDays.length > 0 && !(isSeveralDays && addable.length === 0),
    isLocked: several.isPending,
    unconfirmedDays: several.unconfirmedDays,
    sendAgain: several.sendAgain,
    failure: several.failure,
    onSubmit,
  };
}
