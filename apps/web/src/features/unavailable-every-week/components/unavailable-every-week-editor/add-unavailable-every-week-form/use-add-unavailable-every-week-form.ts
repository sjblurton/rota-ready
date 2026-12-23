import {
  unavailableEveryWeekRequestSchema,
  type UnavailableEveryWeekForm,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ChangeEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useAddUnavailableEveryWeek } from '../unavailable-every-week-mutations/unavailable-every-week-mutations';

const blankForm: UnavailableEveryWeekForm = { days: '', time: 'all_day', startsAt: '', endsAt: '' };

function useEveryWeekForm() {
  const form = useForm<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>({
    resolver: zodResolver(unavailableEveryWeekRequestSchema),
    defaultValues: blankForm,
  });
  const time = useWatch({ control: form.control, name: 'time' });
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);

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

  return { form, time, unsavedChangesRef, clearEndsAtNotAfter, clearMidnightNotOffered };
}

export function useAddUnavailableEveryWeekForm(ref: { venueId: string; staffMemberId: string }) {
  const everyWeek = useEveryWeekForm();
  const add = useAddUnavailableEveryWeek(ref, {
    onSuccess: () => everyWeek.form.reset(blankForm, { keepFieldsRef: true }),
  });
  const submit = everyWeek.form.handleSubmit((request) => add.mutate(request));

  return { ...everyWeek, add, submit };
}
