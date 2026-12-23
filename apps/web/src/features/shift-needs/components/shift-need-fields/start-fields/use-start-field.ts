import { useController, useFormContext } from 'react-hook-form';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';
import { useFollowsOpeningHours } from '../use-follows-opening-hours';
import { useClearEndTimeMatchingStart } from './use-clear-end-time-matching-start';

export function useStartField(name: ShiftNeedName) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  const { field, fieldState } = useController({ control, name: `${name}.startTime` });
  const isFromOpening = useFollowsOpeningHours(name, 'start');
  const clearEndTimeMatchingStart = useClearEndTimeMatchingStart(name);

  function onChange(time: string) {
    field.onChange(time);
    clearEndTimeMatchingStart(time);
  }

  return { isFromOpening, field: { ...field, onChange }, error: fieldState.error };
}
