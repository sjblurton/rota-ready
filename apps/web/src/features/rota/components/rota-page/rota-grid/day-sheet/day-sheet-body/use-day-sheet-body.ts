import type { RefObject } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useDayPeople } from '../use-day-people/use-day-people';
import { useDaySheetDialogs } from './use-day-sheet-dialogs';

type UseDaySheetBodyArguments = {
  rotaRef: RotaRef;
  today: string;
  date: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
};

export function useDaySheetBody({ rotaRef, today, date, headingRef }: UseDaySheetBodyArguments) {
  const people = useDayPeople({ rotaRef, today, date });
  const dialogs = useDaySheetDialogs({ rotaRef, date, headingRef });
  const isManager = useIsManagerOf(rotaRef.venueId);

  return { ...people, dialogs, offersSpecialDay: !isManager };
}
