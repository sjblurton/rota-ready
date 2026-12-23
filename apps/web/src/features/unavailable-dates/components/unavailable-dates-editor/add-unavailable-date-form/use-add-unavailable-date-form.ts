import {
  blankUnavailableDateForm,
  useUnavailableDateForm,
} from '@/features/unavailable-dates/hooks/use-unavailable-date-form/use-unavailable-date-form';
import { useAddUnavailableDate } from '@/features/unavailable-dates/queries/unavailable-date-mutations/unavailable-date-mutations';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

export function useAddUnavailableDateForm(ref: StaffMemberRef) {
  const { form, unsavedChangesRef } = useUnavailableDateForm();
  const add = useAddUnavailableDate(ref, {
    onSuccess: () => form.reset(blankUnavailableDateForm, { keepFieldsRef: true }),
  });
  const submit = form.handleSubmit((request) => add.mutate(request));

  useFocusOnMount(form.setFocus, 'firstDate');

  return { form, unsavedChangesRef, add, submit };
}
