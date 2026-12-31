import type { Shift } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { rotaNews, useNotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { usePublishRota } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { usePublishBlock } from '@/features/rota/components/rota-page/use-publish-block/use-publish-block';
import { useRotaRefreshOnOpen } from '@/features/rota/components/rota-page/use-rota-refresh-on-open/use-rota-refresh-on-open';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

function useSeenRota(shownShifts: Shift[]) {
  const [seenShifts, setSeenShifts] = useState<Shift[]>([]);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const seenRota = { shifts: seenShifts, see: setSeenShifts, focusAfter: () => confirmButtonRef.current };
  return { seenRota, confirmButtonRef, seeShownShifts: () => setSeenShifts(shownShifts) };
}

export function usePublishRotaDialog(rotaRef: RotaRef) {
  const { isBlocked, noteKey } = usePublishBlock(rotaRef);
  const { status, staffNotifiedBy, timeZone, shifts } = useRotaWeek(rotaRef);
  const week = useNotifiedWeek(rotaRef, rotaNews.published);
  const { seenRota, confirmButtonRef, seeShownShifts } = useSeenRota(shifts);
  const { changeOpen, ...dialog } = useNotifyDialog(usePublishRota, rotaRef, seenRota);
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
    confirmButtonRef,
    isBlocked,
    noteKey,
    rotaIsFresh,
    status,
    staffNotifiedBy,
    timeZone,
    week,
  };
}
