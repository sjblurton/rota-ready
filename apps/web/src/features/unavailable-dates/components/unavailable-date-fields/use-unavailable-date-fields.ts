import { useFormState, useWatch } from 'react-hook-form';
import type { UnavailableDateFormController } from '@/features/unavailable-dates/hooks/use-unavailable-date-form/use-unavailable-date-form';

export function useUnavailableDateFields(form: UnavailableDateFormController) {
  const { errors } = useFormState({ control: form.control });
  const firstDate = useWatch({ control: form.control, name: 'firstDate' });

  function clearLastDateBefore(pickedFirstDate: string) {
    const lastDate = form.getValues('lastDate');
    if (lastDate && lastDate < pickedFirstDate) {
      form.setValue('lastDate', '');
    }
  }

  return { errors, firstDate, clearLastDateBefore };
}
