import { staffMemberHoursSchema, type StaffMember, type StaffMemberHours } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useSaveHours } from './use-save-hours/use-save-hours';

type UseStaffMemberHoursFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

export function useStaffMemberHoursForm({ venueId, staffMember, onDone }: UseStaffMemberHoursFormArguments) {
  const form = useForm<StaffMemberHours>({
    resolver: zodResolver(staffMemberHoursSchema),
    defaultValues: { targetHours: staffMember.targetHours, maximumHours: staffMember.maximumHours },
  });
  const { saveHours, isSaving, isNotSaved } = useSaveHours({ venueId, staffMember, form, onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'targetHours');

  return { form, saveHours, isSaving, isNotSaved, unsavedChangesRef };
}
