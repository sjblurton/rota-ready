import { zodResolver } from '@hookform/resolvers/zod';
import { changeStaffAppRequestSchema, type ChangeStaffAppRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { useChangeStaffApp } from '@/features/venues/queries/venue-mutations/venue-mutations';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

export function useStaffAppForm(venueId: string, onDone: (() => void) | undefined) {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const form = useForm({
    resolver: zodResolver(changeStaffAppRequestSchema),
    values: venue.staffApp,
    resetOptions: { keepDirtyValues: true },
  });
  const change = useChangeStaffApp(venueId, { onSuccess: onDone });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: change.isPending });
  const letters = useWatch({ control: form.control, name: 'letters' });

  function save(request: ChangeStaffAppRequest) {
    change.mutate(request, { onSuccess: () => form.reset(request, { keepValues: true, keepDirtyValues: false }) });
  }

  return {
    form,
    formRef,
    letters: letters.trim(),
    isSaving: change.isPending,
    onSubmit: form.handleSubmit(save),
  };
}
