import {
  apiErrorCode,
  staffMemberSchema,
  usageEventName,
  validationMessage,
  type StaffMember,
  type NewStaffMember,
  type StaffMemberContact,
  type StaffMemberHoursRequest,
  type StaffMemberNote,
  type StaffMemberRoles,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  staffMemberPath,
  staffMembersPath,
  updateStaffMembers,
  type StaffMemberRef,
} from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiPatch, apiPost, apiPut, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { recordUsageEvent } from '@/lib/usage/usage';

type FormWithEmail = Pick<UseFormReturn<{ email: string }>, 'setError'>;

interface UseStaffMemberFormMutationOptions {
  form: FormWithEmail;
  onSuccess: () => void;
}

function useShowStaffMemberError(form: FormWithEmail) {
  const { t } = useTranslation();
  return (error: Error) => {
    if (hasErrorCode(error, apiErrorCode.staff_member_email_taken)) {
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

export function useEditStaffMemberContact(
  { venueId, staffMemberId }: StaffMemberRef,
  { form, onSuccess }: UseStaffMemberFormMutationOptions,
) {
  const replaceStaffMember = useReplaceStaffMember(venueId);
  const showError = useShowStaffMemberError(form);
  return useMutation({
    mutationFn: (contact: StaffMemberContact) =>
      apiPatch(staffMemberPath({ venueId, staffMemberId }), contact, staffMemberSchema),
    onSuccess: (edited) => {
      replaceStaffMember(edited);
      onSuccess();
    },
    onError: showError,
  });
}

const staffMemberPart = { roles: 'roles', hours: 'hours', note: 'note' } as const;

type StaffMemberPart = (typeof staffMemberPart)[keyof typeof staffMemberPart];

type UsePutStaffMemberPartArguments<Part> = {
  venueId: string;
  staffMemberId: string;
  part: StaffMemberPart;
  onSuccess: (edited: StaffMember) => void;
  onError?: (error: Error, sent: Part) => void | Promise<void>;
};

function usePutStaffMemberPart<Part>(options: UsePutStaffMemberPartArguments<Part>) {
  const { venueId, staffMemberId, part, onSuccess, onError } = options;
  const { t } = useTranslation();
  const replaceStaffMember = useReplaceStaffMember(venueId);
  return useMutation({
    mutationFn: (body: Part) =>
      apiPut(`${staffMemberPath({ venueId, staffMemberId })}/${part}`, body, staffMemberSchema),
    onSuccess: (edited) => {
      replaceStaffMember(edited);
      onSuccess(edited);
    },
    onError: (error, sent) => {
      if (onError) {
        return onError(error, sent);
      }
      toastApiError(t, error);
    },
  });
}

export function useSetStaffMemberRoles({ venueId, staffMemberId }: StaffMemberRef, options: { onSuccess: () => void }) {
  const queryClient = useQueryClient();
  return usePutStaffMemberPart<StaffMemberRoles>({
    venueId,
    staffMemberId,
    part: staffMemberPart.roles,
    onSuccess: () => {
      forgetRotas(queryClient, venueId);
      options.onSuccess();
    },
  });
}

type UseSetStaffMemberHoursArguments = {
  onSuccess: (saved: StaffMember) => void;
  onError: (error: Error, sent: StaffMemberHoursRequest) => void | Promise<void>;
};

export function useSetStaffMemberHours(
  { venueId, staffMemberId }: StaffMemberRef,
  { onSuccess, onError }: UseSetStaffMemberHoursArguments,
) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return usePutStaffMemberPart<StaffMemberHoursRequest>({
    venueId,
    staffMemberId,
    part: staffMemberPart.hours,
    onSuccess: (saved) => {
      forgetRotas(queryClient, venueId);
      onSuccess(saved);
    },
    onError: (error, sent) => {
      if (!hasErrorCode(error, apiErrorCode.staff_member_out_of_date)) {
        toastApiError(t, error);
      }
      return onError(error, sent);
    },
  });
}

export function useSetStaffMemberNote({ venueId, staffMemberId }: StaffMemberRef, options: { onSuccess: () => void }) {
  return usePutStaffMemberPart<StaffMemberNote>({
    venueId,
    staffMemberId,
    part: staffMemberPart.note,
    onSuccess: options.onSuccess,
  });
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
