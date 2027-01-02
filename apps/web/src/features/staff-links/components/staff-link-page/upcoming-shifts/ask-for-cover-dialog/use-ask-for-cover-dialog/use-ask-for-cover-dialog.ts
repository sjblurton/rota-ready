import { useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { isShiftRemoved } from '@/features/staff-links/utils/is-shift-removed/is-shift-removed';
import type { AskedAbout } from '../ask-for-cover-dialog';

type UseIsShiftRemovedArguments = { token: string; shiftId: string | undefined };

function useIsShiftRemoved({ token, shiftId }: UseIsShiftRemovedArguments) {
  const { data: page } = useSuspenseQuery(staffLinkPageQuery(token));
  return isShiftRemoved(page, shiftId);
}

type UseAskForCoverDialogArguments = { token: string; asked: AskedAbout | null; focusIfShiftRemoved: () => void };

export function useAskForCoverDialog({ token, asked, focusIfShiftRemoved }: UseAskForCoverDialogArguments) {
  const isRemoved = useIsShiftRemoved({ token, shiftId: asked?.shift.id });

  function focusAfterClose(event: Event) {
    event.preventDefault();
    if (asked?.openedBy.isConnected) {
      asked.openedBy.focus();
      return;
    }
    if (isRemoved) {
      focusIfShiftRemoved();
    }
  }

  return { isShiftRemoved: isRemoved, focusAfterClose };
}
