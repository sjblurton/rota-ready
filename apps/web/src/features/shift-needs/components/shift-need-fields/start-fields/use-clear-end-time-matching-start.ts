import type { ChangeEvent } from 'react';
import { useFormContext } from 'react-hook-form';
import type { FormWithShiftNeeds, ShiftNeedName } from '../shift-need-fields';

export function useClearEndTimeMatchingStart(name: ShiftNeedName) {
  const { getValues, setValue } = useFormContext<FormWithShiftNeeds>();
  return (event: ChangeEvent<HTMLSelectElement>) => {
    if (getValues(`${name}.endTime`) === event.target.value) {
      setValue(`${name}.endTime`, '');
    }
  };
}
