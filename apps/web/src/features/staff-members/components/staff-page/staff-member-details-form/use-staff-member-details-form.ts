import {
  apiErrorCode,
  staffMemberContactSchema,
  validationMessage,
  type StaffMember,
  type StaffMemberContact,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSaveStaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { detailsPart } from './details-part/details-part';

type UseStaffMemberDetailsFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

export function useStaffMemberDetailsForm({ venueId, staffMember, onDone }: UseStaffMemberDetailsFormArguments) {
  const { t } = useTranslation();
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
    onFailure: (error) => {
      if (hasErrorCode(error, apiErrorCode.staff_member_email_taken)) {
        form.setError('email', { message: validationMessage.staffMemberEmailTaken });
        return;
      }
      toastApiError(t, error);
    },
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'name');

  function saveDetails(contact: StaffMemberContact) {
    save(contact);
  }

  return { form, saveDetails, isSaving, unsavedChangesRef };
}
