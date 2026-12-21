import {
  apiErrorCode,
  confirmedShiftsSchema,
  staffLinkSchema,
  staffLinkShiftSchema,
  type ShiftAnswer,
  type StaffLinkShift,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  confirmShiftsPath,
  markStaffLinkShiftsConfirmed,
  replaceStaffLinkShift,
  setStaffLink,
  refetchStaffLinkPage,
  refetchStaffLinkPageInTime,
  resetStaffLinkPage,
  shiftResponsePath,
  staffLinkPath,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { toast } from 'sonner';
import { apiPost, apiPut, hasErrorCode, isApiDown } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { type StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

interface UseRegenerateStaffLinkOptions {
  onSuccess: () => void;
}

export function useRegenerateStaffLink(
  { venueId, staffMemberId }: StaffMemberRef,
  { onSuccess }: UseRegenerateStaffLinkOptions,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(`${staffLinkPath({ venueId, staffMemberId })}/regenerate`, undefined, staffLinkSchema),
    onSuccess: (staffLink) => {
      onSuccess();
      setStaffLink(queryClient, { venueId, staffMemberId, staffLink });
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}

function answerShiftMutationKey(token: string) {
  return ['staff-links', token, 'answer'];
}

export function useIsAnsweringShift(token: string) {
  return useIsMutating({ mutationKey: answerShiftMutationKey(token) }) > 0;
}

interface UseRespondToShiftOptions {
  onSuccess?: () => void;
}

export function useRespondToShift(token: string, shift: StaffLinkShift, { onSuccess }: UseRespondToShiftOptions = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: answerShiftMutationKey(token),
    mutationFn: (answer: ShiftAnswer) =>
      apiPut(
        shiftResponsePath({ token, shiftId: shift.id }),
        { ...answer, shown: { startsAt: shift.startsAt, endsAt: shift.endsAt, untilClose: shift.untilClose } },
        staffLinkShiftSchema,
      ),
    onSuccess: (updated) => {
      replaceStaffLinkShift(queryClient, token, updated);
      onSuccess?.();
    },
    onError: async (error) => {
      if (hasErrorCode(error, apiErrorCode.shift_changed)) {
        try {
          await refetchStaffLinkPage(queryClient, token);
          toast(t('errors.shiftChanged'));
        } catch (refetchError) {
          if (isApiDown(refetchError)) {
            toast.error(t('errors.shiftChangedNotSaved'));
            return;
          }
          void resetStaffLinkPage(queryClient, token);
          toast.error(t('errors.shiftChangedReload'));
        }
        onSuccess?.();
        return;
      }
      toastApiError(t, error);
      if (!hasErrorCode(error, apiErrorCode.shift_started)) {
        return;
      }

      replaceStaffLinkShift(queryClient, token, { ...shift, started: true });
      onSuccess?.();
    },
  });
}

function confirmAllMutationKey(token: string) {
  return ['staff-links', token, 'confirm-all'];
}

export function useConfirmShownShifts(token: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: confirmAllMutationKey(token),
    mutationFn: async (shifts: StaffLinkShift[]) => {
      const { confirmedShiftIds } = await apiPost(
        confirmShiftsPath(token),
        {
          shifts: shifts.map(({ id, startsAt, endsAt, untilClose }) => ({
            shiftId: id,
            shown: { startsAt, endsAt, untilClose },
          })),
        },
        confirmedShiftsSchema,
      );
      const refreshed = await refetchStaffLinkPageInTime(queryClient, token);
      if (!refreshed) {
        markStaffLinkShiftsConfirmed(queryClient, token, confirmedShiftIds);
      }
      return { confirmedShiftIds, refreshed };
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}

export function useIsConfirmingAll(token: string) {
  return useIsMutating({ mutationKey: confirmAllMutationKey(token) }) > 0;
}
