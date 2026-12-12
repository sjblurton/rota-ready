import type { ShiftNeedFieldValues } from '@rota-ready/shared';
import { useFormContext, useFormState } from 'react-hook-form';
import type { FormWithShiftNeeds, ShiftNeedName } from './shift-need-fields';

type ShiftNeedFieldName = `${ShiftNeedName}.${keyof ShiftNeedFieldValues}`;

export function useShiftNeedFieldError(fieldName: ShiftNeedFieldName) {
  const { control, getFieldState } = useFormContext<FormWithShiftNeeds>();
  const formState = useFormState({ control, name: fieldName });
  return getFieldState(fieldName, formState).error;
}
