import type { UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useAddUnavailableEveryWeek } from '@/features/unavailable-every-week/queries/unavailable-every-week-mutations/unavailable-every-week-mutations';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

export function useAddUnavailableEveryWeekPage(ref: StaffMemberRef) {
  const dialog = useGuardedDialog();
  const add = useAddUnavailableEveryWeek(ref);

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
    save: (request: UnavailableEveryWeekRequest) => add.mutate(request, { onSuccess: dialog.close }),
    isSaving: add.isPending,
    clashingShifts: add.data?.clashingShifts,
  };
}
