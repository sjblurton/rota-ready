import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useVenueHasShiftNeeds } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

export function useOpeningHoursPhonePage(venueId: string) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hasShiftNeeds = useVenueHasShiftNeeds(venueId);
  const [chosenId, choose] = useState<string>();
  const shown = departments.find(({ id }) => id === chosenId) ?? departments[0];
  return { departments, shown, hasShiftNeeds, choose };
}
