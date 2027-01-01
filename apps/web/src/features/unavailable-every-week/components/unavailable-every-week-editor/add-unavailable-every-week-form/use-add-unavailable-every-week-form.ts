import {
  blankUnavailableEveryWeekForm,
  useUnavailableEveryWeekForm,
} from '@/features/unavailable-every-week/hooks/use-unavailable-every-week-form/use-unavailable-every-week-form';
import { useAddUnavailableEveryWeek } from '@/features/unavailable-every-week/queries/unavailable-every-week-mutations/unavailable-every-week-mutations';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { useOneAtATime } from '@/lib/use-one-at-a-time/use-one-at-a-time';

export function useAddUnavailableEveryWeekForm(ref: StaffMemberRef) {
  const { form, unsavedChangesRef } = useUnavailableEveryWeekForm();
  const add = useAddUnavailableEveryWeek(ref, {
    onSuccess: () => form.reset(blankUnavailableEveryWeekForm, { keepFieldsRef: true }),
  });
  const addOnce = useOneAtATime(add.mutateAsync);
  const submit = form.handleSubmit(addOnce);

  return { form, unsavedChangesRef, add, submit };
}
