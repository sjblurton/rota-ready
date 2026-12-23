import type { ChangeEvent } from 'react';
import { useFormState, useWatch } from 'react-hook-form';
import type { UnavailableEveryWeekFormController } from '@/features/unavailable-every-week/hooks/use-unavailable-every-week-form/use-unavailable-every-week-form';

export function useUnavailableEveryWeekFields(form: UnavailableEveryWeekFormController) {
  const { errors } = useFormState({ control: form.control });
  const time = useWatch({ control: form.control, name: 'time' });

  function clearEndsAtNotAfter(startsAt: string) {
    const endsAt = form.getValues('endsAt');
    if (endsAt && endsAt <= startsAt) {
      form.setValue('endsAt', '');
    }
  }

  function clearMidnightNotOffered(event: ChangeEvent<HTMLSelectElement>) {
    const picked = event.target.value;
    if (picked === 'after' && form.getValues('startsAt') === '00:00') {
      form.setValue('startsAt', '');
    }
    if (picked === 'before' && form.getValues('endsAt') === '00:00') {
      form.setValue('endsAt', '');
    }
  }

  return { errors, time, clearEndsAtNotAfter, clearMidnightNotOffered };
}
