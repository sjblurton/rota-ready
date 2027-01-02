import { rotaNews, useNotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { usePublishRota } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { usePublishBlock } from '@/features/rota/components/rota-page/use-publish-block/use-publish-block';
import { useRotaRefreshOnOpen } from '@/features/rota/components/rota-page/use-rota-refresh-on-open/use-rota-refresh-on-open';
import { useSeenShifts } from '@/features/rota/components/rota-page/use-seen-shifts/use-seen-shifts';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export function usePublishRotaDialog(rotaRef: RotaRef) {
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { isBlocked, noteKey } = usePublishBlock(rotaRef);
  const { status, staffNotifiedBy, timeZone, shifts, knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const week = useNotifiedWeek(rotaRef, rotaNews.published);
  const { seen, seeShownShifts } = useSeenShifts({ shifts, staffMembers });
  const { changeOpen, ...dialog } = useNotifyDialog(usePublishRota, rotaRef, seen);
  const { refreshOnOpen, rotaIsFresh } = useRotaRefreshOnOpen(rotaRef);

  function openOrClose(isNextOpen: boolean) {
    changeOpen(isNextOpen);
    if (isNextOpen) {
      seeShownShifts();
    }
    if (!dialog.isPending) {
      refreshOnOpen(isNextOpen);
    }
  }

  return {
    ...dialog,
    openOrClose,
    isBlocked,
    noteKey,
    rotaIsFresh,
    status,
    staffNotifiedBy,
    timeZone,
    week,
    isManager,
  };
}
