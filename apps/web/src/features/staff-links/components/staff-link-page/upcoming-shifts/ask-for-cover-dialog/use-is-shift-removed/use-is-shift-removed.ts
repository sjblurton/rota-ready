import { useSuspenseQuery } from '@tanstack/react-query';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

type UseIsShiftRemovedArguments = { token: string; shiftId: string | undefined };

export function useIsShiftRemoved({ token, shiftId }: UseIsShiftRemovedArguments) {
  const {
    data: { removedShifts },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  return removedShifts.some(({ id }) => id === shiftId);
}
