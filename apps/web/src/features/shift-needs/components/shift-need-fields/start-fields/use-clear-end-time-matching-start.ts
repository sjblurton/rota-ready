import { useFormContext } from 'react-hook-form';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';

export function useClearEndTimeMatchingStart(name: ShiftNeedName) {
  const { getValues, setValue } = useFormContext<FormWithShiftNeeds>();
  return (startTime: string) => {
    if (getValues(`${name}.endTime`) === startTime) {
      setValue(`${name}.endTime`, '');
    }
  };
}
