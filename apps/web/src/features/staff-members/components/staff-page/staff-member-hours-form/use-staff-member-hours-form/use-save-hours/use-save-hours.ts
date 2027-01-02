import {
  apiErrorCode,
  type StaffMember,
  type StaffMemberHours,
  type StaffMemberHoursRequest,
} from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { useSetStaffMemberHours } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { hasErrorCode } from '@/lib/api/api';

const hoursFields = [
  { field: 'targetHours', label: 'staff.hours.changed.target' },
  { field: 'maximumHours', label: 'staff.hours.changed.maximum' },
] as const;

type TellHoursChangedArguments = { seen: StaffMemberHours; now: StaffMemberHours; onOk: () => void };

function useTellHoursChanged(staffMemberId: string) {
  const { t } = useTranslation();

  return ({ seen, now, onOk }: TellHoursChangedArguments) => {
    const shown = (hours: number | null) => (hours === null ? t('staff.hours.changed.none') : String(hours));
    const changes = hoursFields
      .filter(({ field }) => seen[field] !== now[field])
      .map(({ field, label }) =>
        t('staff.hours.changed.line', { field: t(label), now: shown(now[field]), was: shown(seen[field]) }),
      );

    askToConfirm({
      actionKey: `hours-changed:${staffMemberId}`,
      title: t('staff.hours.changed.title'),
      consequence: t('staff.hours.changed.description'),
      lines: changes,
      confirmLabel: t('staff.hours.changed.ok'),
      kind: 'notice',
      onOk,
    });
  };
}

type UseSaveHoursArguments = {
  venueId: string;
  staffMember: StaffMember;
  form: UseFormReturn<StaffMemberHours>;
  onDone: () => void;
};

function useSeenHours({ venueId, staffMember, form, onDone }: UseSaveHoursArguments) {
  const queryClient = useQueryClient();
  const [seen, setSeen] = useState(staffMember);
  const tellHoursChanged = useTellHoursChanged(staffMember.id);

  function holdSaved(saved: StaffMember) {
    setSeen(saved);
    form.reset({ targetHours: saved.targetHours, maximumHours: saved.maximumHours }, { keepDirtyValues: true });
  }

  async function showTheirs(saveOver: (version: number) => void) {
    const staffMembers = await queryClient.query({ ...staffMembersQuery(venueId), staleTime: 0 });
    const now = staffMembers.find(({ id }) => id === staffMember.id);
    if (!now) {
      throw new Error('The Staff Member has left the list');
    }
    const typed = form.getValues();
    if (now.targetHours === typed.targetHours && now.maximumHours === typed.maximumHours) {
      forgetRotas(queryClient, venueId);
      holdSaved(now);
      onDone();
      return;
    }
    if (hoursFields.every(({ field }) => seen[field] === now[field])) {
      saveOver(now.version);
      return;
    }
    tellHoursChanged({ seen, now, onOk: () => holdSaved(now) });
  }

  return { version: seen.version, holdSaved, showTheirs };
}

export function useSaveHours(options: UseSaveHoursArguments) {
  const { venueId, staffMember, onDone } = options;
  const [isNotSaved, setIsNotSaved] = useState(false);
  const { version, holdSaved, showTheirs } = useSeenHours(options);
  const save = useSetStaffMemberHours(
    { venueId, staffMemberId: staffMember.id },
    {
      onSuccess: (saved) => {
        holdSaved(saved);
        onDone();
      },
      onError: (error, sent) => {
        if (hasErrorCode(error, apiErrorCode.staff_member_out_of_date)) {
          return showTheirs((theirVersion) => saveOverOnce(sent, theirVersion)).catch(() => setIsNotSaved(true));
        }
        setIsNotSaved(true);
      },
    },
  );

  function saveOverOnce(sent: StaffMemberHoursRequest, theirVersion: number) {
    if (sent.version !== version) {
      setIsNotSaved(true);
      return;
    }
    save.mutate({ ...sent, version: theirVersion });
  }

  function saveHours(hours: StaffMemberHours) {
    setIsNotSaved(false);
    save.mutate({ ...hours, version });
  }

  return { saveHours, isSaving: save.isPending, isNotSaved };
}
