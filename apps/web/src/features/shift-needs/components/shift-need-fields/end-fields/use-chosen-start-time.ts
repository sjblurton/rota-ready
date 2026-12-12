import { useFormContext, useWatch } from 'react-hook-form';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';
import { useFollowsOpeningHours } from '../use-follows-opening-hours';

export function useChosenStartTime(name: ShiftNeedName) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  const startTime = useWatch({ control, name: `${name}.startTime` });
  return useFollowsOpeningHours(name, 'start') ? '' : startTime;
}
