import {
  apiErrorCode,
  confirmedShiftsSchema,
  staffLinkSchema,
  staffLinkShiftSchema,
  type ShiftAnswer,
  type StaffLinkShift,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  confirmShiftsPath,
  replaceStaffLinkShift,
  setStaffLink,
  refetchStaffLinkPage,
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

interface UseRespondToShiftOptions {
  onSuccess?: () => void;
}

export function useRespondToShift(token: string, shift: StaffLinkShift, { onSuccess }: UseRespondToShiftOptions = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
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
          void resetStaffLinkPage(queryClient, token);
          if (!isApiDown(refetchError)) toast.error(t('errors.shiftChangedReload'));
        }
        onSuccess?.();
        return;
      }
      toastApiError(t, error);
      if (hasErrorCode(error, apiErrorCode.shift_started)) {
        replaceStaffLinkShift(queryClient, token, { ...shift, started: true });
        onSuccess?.();
      }
    },
  });
}

export function useConfirmShownShifts(token: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shifts: StaffLinkShift[]) =>
      apiPost(
        confirmShiftsPath(token),
        {
          shifts: shifts.map(({ id, startsAt, endsAt, untilClose }) => ({
            shiftId: id,
            shown: { startsAt, endsAt, untilClose },
          })),
        },
        confirmedShiftsSchema,
      ),
    onSuccess: async () => {
      try {
        await refetchStaffLinkPage(queryClient, token);
      } catch (refetchError) {
        void resetStaffLinkPage(queryClient, token);
        if (!isApiDown(refetchError)) toast.error(t('errors.shiftChangedReload'));
      }
    },
    onError: (error) => {
      toastApiError(t, error);
    },
  });
}
