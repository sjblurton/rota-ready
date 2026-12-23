import { useController, useFormContext } from 'react-hook-form';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';
import { useFollowsOpeningHours } from '../use-follows-opening-hours';
import { useChosenStartTime } from './use-chosen-start-time';

export function useEndField(name: ShiftNeedName) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  const { field, fieldState } = useController({ control, name: `${name}.endTime` });
  const isUntilClose = useFollowsOpeningHours(name, 'end');
  const startTime = useChosenStartTime(name);
  return { isUntilClose, startTime, field, error: fieldState.error };
}
