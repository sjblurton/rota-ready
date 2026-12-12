import { useFormContext, useWatch } from 'react-hook-form';
import { openingHoursTickboxes, type ShiftNeedEdge } from './opening-hours-tickboxes';
import type { FormWithShiftNeeds, ShiftNeedName } from './shift-need-fields';

export function useFollowsOpeningHours(name: ShiftNeedName, edge: ShiftNeedEdge) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  return useWatch({ control, name: `${name}.${openingHoursTickboxes[edge].tickbox}` });
}
