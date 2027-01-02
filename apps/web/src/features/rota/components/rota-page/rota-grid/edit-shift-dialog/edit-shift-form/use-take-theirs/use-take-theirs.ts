import { shiftFormValues, type Shift, type shiftFormSchema, type ShiftRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { shiftRoleOptions } from '@/features/rota/components/rota-page/rota-grid/shift-role-options/shift-role-options';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { shownAfterOk } from './shown-after-ok/shown-after-ok';

type UseTakeTheirsArguments = {
  rotaRef: RotaRef;
  seen: Shift;
  form: UseFormReturn<z.input<ReturnType<typeof shiftFormSchema>>, unknown, ShiftRequest>;
  onTakeTheirs: (theirs: Shift) => void;
};

export function useTakeTheirs({ rotaRef, seen, form, onTakeTheirs }: UseTakeTheirsArguments) {
  const { timeZone, knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));

  return function takeTheirs(theirs: Shift) {
    function rolesOfferedTo(staffMemberId: string) {
      const { roles } = shiftRoleOptions({
        chosenStaffMember: staffMembers.find(({ id }) => id === staffMemberId),
        venueRoles,
        departmentId: rotaRef.departmentId,
        currentRole: { id: theirs.roleId, name: theirs.role },
        isTheShiftsOwnPerson: staffMemberId === theirs.staffMemberId,
      });
      return roles.map(({ id }) => id);
    }
    const theirValues = shiftFormValues({ shift: theirs, timeZone });
    const shown = shownAfterOk({
      seen: shiftFormValues({ shift: seen, timeZone }),
      mine: form.getValues(),
      theirs: theirValues,
      rolesOfferedTo,
    });
    onTakeTheirs(theirs);
    form.reset(theirValues);
    form.reset(shown, { keepDefaultValues: true });
  };
}
