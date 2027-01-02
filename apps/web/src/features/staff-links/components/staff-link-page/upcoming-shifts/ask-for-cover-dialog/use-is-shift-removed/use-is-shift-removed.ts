import { useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { isShiftRemoved } from '@/features/staff-links/utils/is-shift-removed/is-shift-removed';

type UseIsShiftRemovedArguments = { token: string; shiftId: string | undefined };

export function useIsShiftRemoved({ token, shiftId }: UseIsShiftRemovedArguments) {
  const { data: page } = useSuspenseQuery(staffLinkPageQuery(token));
  return isShiftRemoved(page, shiftId);
}
