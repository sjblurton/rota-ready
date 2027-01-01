import { apiErrorCode, type StaffMember, type StaffMemberHours } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSetStaffMemberHours } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { hasErrorCode } from '@/lib/api/api';
import { useTellHoursChanged } from './use-tell-hours-changed/use-tell-hours-changed';

type UseSaveHoursArguments = {
  venueId: string;
  staffMember: StaffMember;
  form: UseFormReturn<StaffMemberHours>;
  onDone: () => void;
};

export function useSaveHours({ venueId, staffMember, form, onDone }: UseSaveHoursArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [seen, setSeen] = useState(staffMember);
  const [isNotSaved, setIsNotSaved] = useState(false);
  const tellHoursChanged = useTellHoursChanged(staffMember.id);

  function takeTheirs(theirs: StaffMember) {
    setSeen(theirs);
    form.reset({ targetHours: theirs.targetHours, maximumHours: theirs.maximumHours }, { keepDirtyValues: true });
  }

  async function showTheirs() {
    const staffMembers = await queryClient.query({ ...staffMembersQuery(venueId), staleTime: 0 });
    const now = staffMembers.find(({ id }) => id === staffMember.id);
    if (!now) {
      setIsNotSaved(true);
      return;
    }
    const typed = form.getValues();
    if (now.targetHours === typed.targetHours && now.maximumHours === typed.maximumHours) {
      onDone();
      return;
    }
    tellHoursChanged({ seen, now, onOk: () => takeTheirs(now) });
  }

  const save = useSetStaffMemberHours(
    { venueId, staffMemberId: staffMember.id },
    {
      onSuccess: onDone,
      onError: (error) => {
        if (hasErrorCode(error, apiErrorCode.staff_member_hours_out_of_date)) {
          return showTheirs().catch(() => setIsNotSaved(true));
        }
        setIsNotSaved(true);
        toastApiError(t, error);
      },
    },
  );

  function saveHours(hours: StaffMemberHours) {
    setIsNotSaved(false);
    save.mutate({ ...hours, hoursVersion: seen.hoursVersion });
  }

  return { saveHours, isSaving: save.isPending, isNotSaved };
}
