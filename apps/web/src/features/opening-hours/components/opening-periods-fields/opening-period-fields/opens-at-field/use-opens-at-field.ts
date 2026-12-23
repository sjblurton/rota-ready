import { useController, useFormContext } from 'react-hook-form';
import type { OpeningPeriodsForm, PeriodFieldProps } from '../../opening-periods-form';

export function useOpensAtField({ name, index }: PeriodFieldProps) {
  const { control, getValues, setValue } = useFormContext<OpeningPeriodsForm>();
  const { field, fieldState } = useController({ control, name: `${name}.${index}.opensAt` });

  function onChange(time: string) {
    field.onChange(time);
    if (getValues(`${name}.${index}.closesAt`) === time) {
      setValue(`${name}.${index}.closesAt`, '');
    }
  }

  return { field: { ...field, onChange }, error: fieldState.error };
}
