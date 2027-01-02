import { apiErrorCode, staffMemberHoursSchema, type StaffMember, type StaffMemberHours } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSaveStaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { hoursPart } from './hours-part/hours-part';

type UseStaffMemberHoursFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

type UseSaveHoursArguments = UseStaffMemberHoursFormArguments & { form: UseFormReturn<StaffMemberHours> };

function useSaveHours({ venueId, staffMember, form, onDone }: UseSaveHoursArguments) {
  const { t } = useTranslation();
  const [isNotSaved, setIsNotSaved] = useState(false);
  const { save, isSaving } = useSaveStaffMemberPart({
    venueId,
    staffMember,
    part: hoursPart,
    form,
    onDone,
    onFailure: (error) => {
      if (!hasErrorCode(error, apiErrorCode.staff_member_out_of_date)) {
        toastApiError(t, error);
      }
      setIsNotSaved(true);
    },
  });

  function saveHours(hours: StaffMemberHours) {
    setIsNotSaved(false);
    save(hours);
  }

  return { saveHours, isSaving, isNotSaved };
}

export function useStaffMemberHoursForm({ venueId, staffMember, onDone }: UseStaffMemberHoursFormArguments) {
  const form = useForm<StaffMemberHours>({
    resolver: zodResolver(staffMemberHoursSchema),
    defaultValues: hoursPart.values(staffMember),
  });
  const { saveHours, isSaving, isNotSaved } = useSaveHours({ venueId, staffMember, form, onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'targetHours');

  return { form, saveHours, isSaving, isNotSaved, unsavedChangesRef };
}
