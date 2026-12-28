import { zodResolver } from '@hookform/resolvers/zod';
import { appLettersFor, appNameFor, changeStaffAppRequestSchema, type ChangeStaffAppRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { useChangeStaffApp } from '@/features/venues/queries/venue-mutations/venue-mutations';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

export function useStaffAppForm(venueId: string, onDone: (() => void) | undefined) {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const form = useForm({
    resolver: zodResolver(changeStaffAppRequestSchema.required()),
    values: venue.staffApp,
    resetOptions: { keepDirtyValues: true },
  });
  const change = useChangeStaffApp(venueId, { onSuccess: onDone });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: change.isPending });
  const letters = useWatch({ control: form.control, name: 'letters' });

  const automatic = { letters: appLettersFor(venue.name), name: appNameFor(venue.name) };

  function save(values: Required<ChangeStaffAppRequest>) {
    const { dirtyFields } = form.formState;
    const changed = (['letters', 'name'] as const).filter((field) => dirtyFields[field]);
    change.mutate(Object.fromEntries(changed.map((field) => [field, values[field]])), {
      onSuccess: (saved) => {
        const untouchedSince = changed.filter((field) => form.getValues(field).trim() === values[field]);
        for (const field of untouchedSince) {
          form.resetField(field, { defaultValue: saved.staffApp[field] });
        }
      },
    });
  }

  return {
    form,
    formRef,
    automatic,
    letters: letters.trim() || automatic.letters,
    isSaving: change.isPending,
    onSubmit: form.handleSubmit(save),
  };
}
