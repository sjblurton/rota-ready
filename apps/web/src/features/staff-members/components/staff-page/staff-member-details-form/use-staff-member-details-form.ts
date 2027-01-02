import { staffMemberContactSchema, type StaffMember, type StaffMemberContact } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useSaveStaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { detailsPart } from './details-part/details-part';

type UseStaffMemberDetailsFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

export function useStaffMemberDetailsForm({ venueId, staffMember, onDone }: UseStaffMemberDetailsFormArguments) {
  const form = useForm({
    resolver: zodResolver(staffMemberContactSchema),
    defaultValues: detailsPart.values(staffMember),
  });
  const { save, isSaving } = useSaveStaffMemberPart({
    venueId,
    staffMember,
    part: detailsPart,
    form,
    onDone,
    errorForm: form,
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'name');

  function saveDetails(contact: StaffMemberContact) {
    save(contact);
  }

  return { form, saveDetails, isSaving, unsavedChangesRef };
}
