import type { UnavailableDateRequest } from '@rota-ready/shared';
import { useAddUnavailableDate } from '@/features/unavailable-dates/queries/unavailable-date-mutations/unavailable-date-mutations';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

export function useAddUnavailableDatePage(ref: StaffMemberRef) {
  const dialog = useGuardedDialog();
  const add = useAddUnavailableDate(ref);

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
    save: (request: UnavailableDateRequest) => add.mutate(request, { onSuccess: dialog.close }),
    isSaving: add.isPending,
    clashingShifts: add.data?.clashingShifts,
  };
}
