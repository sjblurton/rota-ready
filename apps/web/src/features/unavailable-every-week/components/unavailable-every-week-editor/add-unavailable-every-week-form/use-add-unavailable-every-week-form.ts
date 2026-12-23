import {
  blankUnavailableEveryWeekForm,
  useUnavailableEveryWeekForm,
} from '@/features/unavailable-every-week/hooks/use-unavailable-every-week-form/use-unavailable-every-week-form';
import { useAddUnavailableEveryWeek } from '@/features/unavailable-every-week/queries/unavailable-every-week-mutations/unavailable-every-week-mutations';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useAddUnavailableEveryWeekForm(ref: StaffMemberRef) {
  const { form, unsavedChangesRef } = useUnavailableEveryWeekForm();
  const add = useAddUnavailableEveryWeek(ref, {
    onSuccess: () => form.reset(blankUnavailableEveryWeekForm, { keepFieldsRef: true }),
  });
  const submit = form.handleSubmit((request) => add.mutate(request));

  return { form, unsavedChangesRef, add, submit };
}
