import { useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { isShiftRemoved } from '@/features/staff-links/utils/is-shift-removed/is-shift-removed';
import type { AskedAbout } from '../ask-for-cover-dialog';

type UseIsShiftRemovedArguments = { token: string; asked: AskedAbout | null };

function useIsShiftRemoved({ token, asked }: UseIsShiftRemovedArguments) {
  const { data: page, dataUpdatedAt } = useSuspenseQuery(staffLinkPageQuery(token));
  return asked !== null && isShiftRemoved({ page, shift: asked.shift, fetchedAt: dataUpdatedAt });
}

function whatTakesFocus({ openedBy, card }: AskedAbout) {
  if (openedBy.isConnected) {
    return openedBy;
  }
  if (card?.isConnected) {
    return card.querySelector('button') ?? card;
  }
  return null;
}

type UseAskForCoverDialogArguments = { token: string; asked: AskedAbout | null; focusIfShiftGone: () => void };

export function useAskForCoverDialog({ token, asked, focusIfShiftGone }: UseAskForCoverDialogArguments) {
  const isRemoved = useIsShiftRemoved({ token, asked });

  function focusAfterClose(event: Event) {
    event.preventDefault();
    const target = asked && whatTakesFocus(asked);
    if (target) {
      target.focus();
      return;
    }
    focusIfShiftGone();
  }

  return { isShiftRemoved: isRemoved, focusAfterClose };
}
