import {
  apiErrorCode,
  formatDate,
  validationMessage,
  type Shift,
  type shiftFormSchema,
  type ShiftRequest,
} from '@rota-ready/shared';
import { useMutation } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { ApiError, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

type ShiftForm = UseFormReturn<z.input<ReturnType<typeof shiftFormSchema>>, unknown, ShiftRequest>;

interface UseShiftMutationOptions {
  form: ShiftForm;
  send: (request: ShiftRequest) => Promise<Shift>;
  onSuccess: (shift: Shift) => void;
  isStillShown: () => boolean;
  onRefusedAsChanged?: (error: unknown, request: ShiftRequest) => Promise<void>;
  timeZone: string;
}

export function useShiftMutation({
  form,
  send,
  onSuccess,
  isStillShown,
  onRefusedAsChanged,
  timeZone,
}: UseShiftMutationOptions) {
  const { t } = useTranslation();
  const shiftTimes = useShiftTimesFormat(timeZone);
  return useMutation({
    mutationFn: send,
    onSuccess,
    onError: (error, request) => {
      const isRefusedAsChanged =
        hasErrorCode(error, apiErrorCode.shift_out_of_date) || hasErrorCode(error, apiErrorCode.not_found);
      if (onRefusedAsChanged && isRefusedAsChanged) {
        return onRefusedAsChanged(error, request);
      }
      if (!isStillShown()) {
        toastApiError(t, error);
        return;
      }
      if (error instanceof ApiError && error.otherDepartmentShift) {
        const clash = error.otherDepartmentShift;
        const clashDay = formatDate(new Date(clash.startsAt), { timeZone });
        form.setError('root', {
          message: t('validation.shiftOverlapsOtherDepartment', {
            department: clash.department,
            day: clashDay,
            times: shiftTimes.times(clash),
          }),
        });
      } else if (hasErrorCode(error, apiErrorCode.shift_overlaps)) {
        form.setError('root', { message: validationMessage.shiftOverlaps });
      } else if (hasErrorCode(error, apiErrorCode.shift_no_close)) {
        form.setError('untilClose', { message: validationMessage.shiftNoClose });
      } else {
        toastApiError(t, error);
      }
    },
  });
}
