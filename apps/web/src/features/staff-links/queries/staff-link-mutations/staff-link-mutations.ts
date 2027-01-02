import {
  apiErrorCode,
  MAX_SHIFTS_CONFIRMED_AT_ONCE,
  confirmedShiftsSchema,
  staffLinkSchema,
  staffLinkShiftSchema,
  type CoverAnswer,
  type StaffLinkShift,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  seenShiftsPath,
  markStaffLinkShiftsSeen,
  markStaffLinkShiftStarted,
  replaceStaffLinkShift,
  setStaffLink,
  refetchStaffLinkPage,
  refetchStaffLinkPageInTime,
  resetStaffLinkPage,
  staffLinkPageQuery,
  coverRequestPath,
  staffLinkPath,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { toast } from 'sonner';
import { apiPost, apiPut, hasErrorCode, isApiDown } from '@/lib/api/api';
import { isShiftRemoved } from '@/features/staff-links/utils/is-shift-removed/is-shift-removed';
import { inBatches } from './in-batches/in-batches';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { type StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useRegenerateStaffLink({ venueId, staffMemberId }: StaffMemberRef) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(`${staffLinkPath({ venueId, staffMemberId })}/regenerate`, undefined, staffLinkSchema),
    onSuccess: (staffLink) => setStaffLink(queryClient, { venueId, staffMemberId, staffLink }),
  });
}

function answerShiftMutationKey(token: string) {
  return ['staff-links', token, 'answer'];
}

export function useIsAnsweringShift(token: string) {
  return useIsMutating({ mutationKey: answerShiftMutationKey(token) }) > 0;
}

async function isStaffLinkGone(queryClient: QueryClient, token: string) {
  try {
    await refetchStaffLinkPage(queryClient, token);
    return false;
  } catch (error) {
    return hasErrorCode(error, apiErrorCode.not_found);
  }
}

interface UseSetCoverRequestOptions {
  onSuccess?: () => void;
  onAnswered?: () => void;
  saysShiftRemovedItself?: boolean;
  onShiftRemoved?: () => void;
}

export function useSetCoverRequest(
  token: string,
  shift: StaffLinkShift,
  { onSuccess, onAnswered, onShiftRemoved, saysShiftRemovedItself = false }: UseSetCoverRequestOptions = {},
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  async function explainNotFound(notFound: Error) {
    if (await isStaffLinkGone(queryClient, token)) {
      return;
    }
    const { queryKey } = staffLinkPageQuery(token);
    const page = queryClient.getQueryData(queryKey);
    const fetchedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
    const isRemoved = page && isShiftRemoved({ page, shift, fetchedAt });
    if (!isRemoved) {
      toastApiError(t, notFound);
      return;
    }
    onShiftRemoved?.();
    if (!saysShiftRemovedItself) {
      toast(t('errors.shiftRemoved'));
    }
  }

  return useMutation({
    mutationKey: answerShiftMutationKey(token),
    mutationFn: (answer: CoverAnswer) =>
      apiPut(
        coverRequestPath({ token, shiftId: shift.id }),
        { ...answer, shown: { startsAt: shift.startsAt, endsAt: shift.endsAt, untilClose: shift.untilClose } },
        staffLinkShiftSchema,
      ),
    onSuccess: async (updated) => {
      await replaceStaffLinkShift(queryClient, token, updated);
      onAnswered?.();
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
      if (hasErrorCode(error, apiErrorCode.not_found)) {
        await explainNotFound(error);
        return;
      }
      toastApiError(t, error);
      if (!hasErrorCode(error, apiErrorCode.shift_started)) {
        return;
      }

      await markStaffLinkShiftStarted(queryClient, { token, shiftId: shift.id });
      onAnswered?.();
      onSuccess?.();
    },
  });
}

function seenAllMutationKey(token: string) {
  return ['staff-links', token, 'seen-all'];
}

export function useMarkShiftsSeen(token: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: seenAllMutationKey(token),
    mutationFn: async (shifts: StaffLinkShift[]) => {
      const seenShiftIds: string[] = [];
      for (const batch of inBatches(shifts, MAX_SHIFTS_CONFIRMED_AT_ONCE)) {
        try {
          const { confirmedShiftIds } = await apiPost(
            seenShiftsPath(token),
            {
              shifts: batch.map(({ id, startsAt, endsAt, untilClose }) => ({
                shiftId: id,
                shown: { startsAt, endsAt, untilClose },
              })),
            },
            confirmedShiftsSchema,
          );
          seenShiftIds.push(...confirmedShiftIds);
        } catch (error) {
          await markStaffLinkShiftsSeen(queryClient, token, seenShiftIds);
          throw error;
        }
      }
      const refreshed = await refetchStaffLinkPageInTime(queryClient, token);
      if (!refreshed) {
        await markStaffLinkShiftsSeen(queryClient, token, seenShiftIds);
      }
      return { seenShiftIds, refreshed };
    },
    onError: async (error) => {
      if (hasErrorCode(error, apiErrorCode.not_found) && (await isStaffLinkGone(queryClient, token))) {
        return;
      }
      toastApiError(t, error);
    },
  });
}

export function useIsMarkingSeen(token: string) {
  return useIsMutating({ mutationKey: seenAllMutationKey(token) }) > 0;
}
