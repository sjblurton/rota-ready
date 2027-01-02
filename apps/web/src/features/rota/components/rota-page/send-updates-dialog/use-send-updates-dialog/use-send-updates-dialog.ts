import { rotaNews, useNotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useSendUpdates } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { useSeenShifts } from '@/features/rota/components/rota-page/use-seen-shifts/use-seen-shifts';
import { useHasUnsentChanges, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export function useSendUpdatesDialog(rotaRef: RotaRef) {
  const isManager = useIsManagerOf(rotaRef.venueId);
  const hasUnsentChanges = useHasUnsentChanges(rotaRef);
  const { staffNotifiedBy, timeZone, shifts, knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const week = useNotifiedWeek(rotaRef, rotaNews.updated);
  const { seen, seeShownShifts } = useSeenShifts({ shifts, staffMembers });
  const { changeOpen, ...dialog } = useNotifyDialog(useSendUpdates, rotaRef, seen);

  function openOrClose(isNextOpen: boolean) {
    changeOpen(isNextOpen);
    if (isNextOpen) {
      seeShownShifts();
    }
  }

  return { ...dialog, openOrClose, hasUnsentChanges, staffNotifiedBy, timeZone, week, isManager };
}
