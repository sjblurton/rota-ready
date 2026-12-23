import { useController, useFormContext, useWatch } from 'react-hook-form';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';

export function useClosesAtField({ name, index }: PeriodFieldProps) {
  const { control } = useFormContext<OpeningPeriodsForm>();
  const opensAt = useWatch({ control, name: `${name}.${index}.opensAt` });
  const { field, fieldState } = useController({ control, name: `${name}.${index}.closesAt` });
  return { opensAt, field, error: fieldState.error };
}
