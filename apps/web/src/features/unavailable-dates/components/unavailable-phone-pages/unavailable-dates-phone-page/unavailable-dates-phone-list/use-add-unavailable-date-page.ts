import { useAddUnavailableDate } from '@/features/unavailable-dates/queries/unavailable-date-mutations/unavailable-date-mutations';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';
import { useOneAtATime } from '@/lib/use-one-at-a-time/use-one-at-a-time';

export function useAddUnavailableDatePage(ref: StaffMemberRef) {
  const dialog = useGuardedDialog();
  const add = useAddUnavailableDate(ref, { onSuccess: dialog.close });
  const addOnce = useOneAtATime(add.mutateAsync);

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      add.reset();
    }
    dialog.changeOpen(isNextOpen);
  }

  return {
    isOpen: dialog.isOpen,
    changeOpen,
    leaveGuard: dialog.leaveGuard,
    save: addOnce,
    isSaving: add.isPending,
    clashingShifts: add.data?.clashingShifts,
  };
}
