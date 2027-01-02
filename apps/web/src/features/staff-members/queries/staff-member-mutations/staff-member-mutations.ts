import {
  apiErrorCode,
  staffMemberSchema,
  usageEventName,
  validationMessage,
  type StaffMember,
  type NewStaffMember,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  staffMemberPath,
  staffMembersPath,
  staffMembersQuery,
  updateStaffMembers,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { apiPatch, apiPost, apiPut, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { recordUsageEvent } from '@/lib/usage/usage';

export type FormWithEmail = Pick<UseFormReturn<{ email: string }>, 'setError'>;

function useShowStaffMemberError(form?: FormWithEmail) {
  const { t } = useTranslation();
  return (error: Error) => {
    if (form && hasErrorCode(error, apiErrorCode.staff_member_email_taken)) {
      form.setError('email', { message: validationMessage.staffMemberEmailTaken });
    } else {
      toastApiError(t, error);
    }
  };
}

type UseAddStaffMemberArguments = { form: FormWithEmail; onSuccess: (added: StaffMember) => void };

function addStaffMemberMutationKey(venueId: string) {
  return ['add-staff-member', venueId];
}

export function useIsAddingStaffMember(venueId: string) {
  return useIsMutating({ mutationKey: addStaffMemberMutationKey(venueId) }) > 0;
}

export function useAddStaffMember(venueId: string, { form, onSuccess }: UseAddStaffMemberArguments) {
  const queryClient = useQueryClient();
  const showError = useShowStaffMemberError(form);
  return useMutation({
    mutationKey: addStaffMemberMutationKey(venueId),
    mutationFn: (newStaffMember: NewStaffMember) =>
      apiPost(staffMembersPath(venueId), newStaffMember, staffMemberSchema),
    onSuccess: (added) => {
      updateStaffMembers(queryClient, venueId, (current) => [...current, added]);
      forgetRotas(queryClient, venueId);
      recordUsageEvent(usageEventName.staff_member_added, venueId);
      onSuccess(added);
    },
    onError: showError,
  });
}

function useReplaceStaffMember(venueId: string) {
  const queryClient = useQueryClient();
  return (edited: StaffMember) =>
    updateStaffMembers(queryClient, venueId, (current) =>
      current.map((existing) => (existing.id === edited.id ? edited : existing)),
    );
}

export const staffMemberPartName = {
  details: 'details',
  roles: 'roles',
  hours: 'hours',
  note: 'note',
} as const;

export type StaffMemberPartName = keyof typeof staffMemberPartName;

const staffMemberParts = {
  [staffMemberPartName.details]: { send: apiPatch, path: '', changesRotas: false },
  [staffMemberPartName.roles]: { send: apiPut, path: '/roles', changesRotas: true },
  [staffMemberPartName.hours]: { send: apiPut, path: '/hours', changesRotas: true },
  [staffMemberPartName.note]: { send: apiPut, path: '/note', changesRotas: false },
} as const;

type UseStaffMemberPartMutationArguments<Body> = StaffMemberRef & {
  part: StaffMemberPartName;
  form: FormWithEmail | undefined;
  onSuccess: (saved: StaffMember) => void;
  onError: (error: Error, sent: Body, showError: (shown: Error) => void) => void | Promise<void>;
};

export function useStaffMemberPartMutation<Body extends object>(options: UseStaffMemberPartMutationArguments<Body>) {
  const { venueId, staffMemberId, part, form, onSuccess, onError } = options;
  const queryClient = useQueryClient();
  const replaceStaffMember = useReplaceStaffMember(venueId);
  const { send, path, changesRotas } = staffMemberParts[part];
  const showStaffMemberError = useShowStaffMemberError(form);

  function showError(error: Error) {
    const isSaidUnderTheButton =
      part === staffMemberPartName.hours && hasErrorCode(error, apiErrorCode.staff_member_out_of_date);
    if (!isSaidUnderTheButton) {
      showStaffMemberError(error);
    }
  }

  return useMutation({
    mutationFn: (body: Body) => send(`${staffMemberPath({ venueId, staffMemberId })}${path}`, body, staffMemberSchema),
    onSuccess: (saved) => {
      replaceStaffMember(saved);
      if (changesRotas) {
        forgetRotas(queryClient, venueId);
      }
      onSuccess(saved);
    },
    onError: (error, sent: Body) => onError(error, sent, showError),
  });
}

export function useFetchTheirStaffMember({ venueId, staffMemberId }: StaffMemberRef, part: StaffMemberPartName) {
  const queryClient = useQueryClient();
  return async () => {
    const [staffMembers] = await Promise.all([
      queryClient.query({ ...staffMembersQuery(venueId), staleTime: 0 }),
      part === staffMemberPartName.roles ? queryClient.query({ ...rolesQuery(venueId), staleTime: 0 }) : null,
    ]);
    const theirs = staffMembers.find(({ id }) => id === staffMemberId);
    if (!theirs) {
      throw new Error('The Staff Member has left the list');
    }
    if (staffMemberParts[part].changesRotas) {
      forgetRotas(queryClient, venueId);
    }
    return theirs;
  };
}

interface UseArchiveStaffMemberOptions {
  onSuccess: (() => void) | undefined;
}

export function useArchiveStaffMember(
  { venueId, staffMemberId }: StaffMemberRef,
  { onSuccess }: UseArchiveStaffMemberOptions,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(`${staffMemberPath({ venueId, staffMemberId })}/archive`, undefined, z.undefined()),
    onSuccess: () => {
      onSuccess?.();
      updateStaffMembers(queryClient, venueId, (current) =>
        current.filter((existing) => existing.id !== staffMemberId),
      );
      forgetRotas(queryClient, venueId);
    },
  });
}
