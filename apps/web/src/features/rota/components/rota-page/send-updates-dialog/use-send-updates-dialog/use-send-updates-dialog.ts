import { rotaNews, useNotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { useSendUpdates } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { useSeenShifts } from '@/features/rota/components/rota-page/use-seen-shifts/use-seen-shifts';
import { useHasUnsentChanges, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export function useSendUpdatesDialog(rotaRef: RotaRef) {
  const hasUnsentChanges = useHasUnsentChanges(rotaRef);
  const { staffNotifiedBy, timeZone, shifts } = useRotaWeek(rotaRef);
  const week = useNotifiedWeek(rotaRef, rotaNews.updated);
  const { seenShifts, seeShownShifts } = useSeenShifts(shifts);
  const { changeOpen, ...dialog } = useNotifyDialog(useSendUpdates, rotaRef, seenShifts);

  function openOrClose(isNextOpen: boolean) {
    changeOpen(isNextOpen);
    if (isNextOpen) {
      seeShownShifts();
    }
  }

  return { ...dialog, openOrClose, hasUnsentChanges, staffNotifiedBy, timeZone, week };
}
