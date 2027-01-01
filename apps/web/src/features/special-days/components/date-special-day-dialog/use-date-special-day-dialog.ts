import { specialDayOn, type SpecialDay } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useIsSavingSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { usePhoneLine } from '@/lib/use-phone-line/use-phone-line';

type UseDateSpecialDayDialogArguments = { venueId: string; date: string };

export function useDateSpecialDayDialog({ venueId, date }: UseDateSpecialDayDialogArguments) {
  const line = usePhoneLine(useIsSavingSpecialDay(venueId));
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const [openedFor, setOpenedFor] = useState<SpecialDay>();

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      setOpenedFor(specialDayOn(date, specialDays));
    }
    line.changeOpen(isNextOpen);
  }

  return { ...line, changeOpen, specialDay: openedFor };
}
