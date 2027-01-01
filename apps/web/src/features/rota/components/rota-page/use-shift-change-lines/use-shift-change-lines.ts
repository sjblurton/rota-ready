import { formatLocalDate, shiftFormValues, type Shift, type StaffMember } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import {
  changedShiftFields,
  onlyTheEndOfAnUntilCloseShiftDiffers,
  type ChangedShiftField,
} from './shift-changes/shift-changes';

type ChangeLinesArguments = { seen: Shift; now: Shift };

function hasMoved(shifts: ChangeLinesArguments) {
  return changedShiftFields(shifts).includes('times');
}

export function useShiftChangeLines(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { timeZone } = useRotaWeek(rotaRef);
  const shiftTimes = useShiftTimesFormat(timeZone);

  function nameOf({ staffMemberId }: Shift, staffWhenSeen: StaffMember[] = []) {
    const loadedNow = queryClient.getQueryData(staffMembersQuery(rotaRef.venueId).queryKey) ?? [];
    const staffMember = [...staffWhenSeen, ...loadedNow].find(({ id }) => id === staffMemberId);
    return staffMember?.name ?? t('rota.shiftChanged.unknownStaffMember');
  }

  function whenOf(shift: Shift) {
    return `${formatLocalDate(shiftFormValues({ shift, timeZone }).date)}, ${shiftTimes.times(shift)}`;
  }

  function changeLines(shifts: ChangeLinesArguments, staffWhenSeen: StaffMember[] = []) {
    const isEndShown = onlyTheEndOfAnUntilCloseShiftDiffers(shifts);
    const textOf: Record<ChangedShiftField, (shift: Shift, staff?: StaffMember[]) => string> = {
      staffMember: nameOf,
      times: (shift) => whenOf(isEndShown ? { ...shift, untilClose: false } : shift),
      role: (shift) => shift.role,
      notes: (shift) => shift.notes || t('rota.shiftChanged.noNotes'),
    };
    return changedShiftFields(shifts).map((field) =>
      t('rota.shiftChanged.line', {
        field: t(`rota.shiftChanged.field.${field}`),
        now: textOf[field](shifts.now),
        was: textOf[field](shifts.seen, staffWhenSeen),
      }),
    );
  }

  return { nameOf, whenOf, changeLines, hasMoved };
}
