import {
  formatLocalDate,
  localDateOf,
  shiftDaysSchema,
  type RefusedShiftDay,
  type ShiftRequest,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  addShiftToRota,
  refetchRotaAfterShiftsChange,
  shiftDaysPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { ApiError, apiPost, asFailureAfterEarlierRequest, wasNotSentBecauseOffline } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useRefusedDayText } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/refused-day-text/refused-day-text';

const PREDICTED_REFUSALS_SHOWN_FOR_MS = 12_000;

export type RefusedDay = { date: string; reason: string };

export type ShiftDaysToSend = { shifts: ShiftRequest[]; refusedByTheForm: RefusedDay[]; formAsSent: string };

type SentShiftDays = ShiftDaysToSend & { mayFollowSavedSend: boolean };

type UseSendShiftDaysArguments = {
  rotaRef: RotaRef;
  staffMemberName: string;
  departmentName: string | null;
  timeZone: string;
  formAsShown: string;
  onDone: () => void;
};

function mayHaveBeenSaved(error: unknown) {
  const wasRefused = error instanceof ApiError && error.status < 500;
  return !wasRefused && !wasNotSentBecauseOffline(error);
}

export function useSendShiftDays({
  rotaRef,
  staffMemberName,
  departmentName,
  timeZone,
  formAsShown,
  onDone,
}: UseSendShiftDaysArguments) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const reasons = useRefusedDayText({ staffMemberName, departmentName, timeZone });
  const listed = (items: string[]) => new Intl.ListFormat(i18n.language).format(items);
  const dayOf = (startsAt: string) => localDateOf(new Date(startsAt), timeZone);

  function notAdded(refused: RefusedDay[]) {
    const days = refused
      .toSorted((a, b) => a.date.localeCompare(b.date))
      .map(({ date, reason }) => t('rota.addDays.refusedDay', { day: formatLocalDate(date), reason }));
    return days.length > 0 ? t('rota.addDays.notAdded', { days: days.join('; ') }) : undefined;
  }

  const send = useMutation({
    mutationFn: async ({ shifts, mayFollowSavedSend }: SentShiftDays) => {
      const answer = apiPost(shiftDaysPath(rotaRef), { shifts }, shiftDaysSchema);
      if (!mayFollowSavedSend) {
        return answer;
      }
      return answer.catch((error: unknown) => {
        throw asFailureAfterEarlierRequest(error);
      });
    },
    onSuccess: ({ added, refused }, { refusedByTheForm }) => {
      for (const shift of added) {
        addShiftToRota(queryClient, rotaRef, shift);
      }
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      if (added.length === 0) {
        return;
      }
      const skipped = notAdded([...refusedByTheForm, ...refusedByTheServer(refused)]);
      const days = added
        .map((shift) => dayOf(shift.startsAt))
        .toSorted()
        .map((date) => formatLocalDate(date));
      const isShownUntilClosed = refused.length > 0;
      toast.success(t('rota.addDays.added', { count: added.length, days: listed(days) }), {
        ...(skipped && { description: skipped, duration: PREDICTED_REFUSALS_SHOWN_FOR_MS }),
        ...(isShownUntilClosed && { duration: Infinity, closeButton: true }),
      });
      onDone();
    },
    onError: (error) => {
      if (mayHaveBeenSaved(error)) {
        refetchRotaAfterShiftsChange(queryClient, rotaRef);
        return;
      }
      if (!wasNotSentBecauseOffline(error)) {
        toastApiError(t, error);
      }
    },
  });

  function refusedByTheServer(refused: RefusedShiftDay[]) {
    return refused.map((day) => ({ date: dayOf(day.startsAt), reason: reasons.fromServer(day) }));
  }

  const isAboutTheFormShown = send.variables?.formAsSent === formAsShown;
  const isUnconfirmed = isAboutTheFormShown && send.isError && mayHaveBeenSaved(send.error);

  function failureMessage() {
    if (!isAboutTheFormShown) {
      return null;
    }
    if (send.isError) {
      return wasNotSentBecauseOffline(send.error) ? t('rota.addDays.offline') : null;
    }
    if (!send.isSuccess || send.data.added.length > 0) {
      return null;
    }
    const refused = [...send.variables.refusedByTheForm, ...refusedByTheServer(send.data.refused)];
    return [t('rota.addDays.noneAdded'), notAdded(refused)].filter(Boolean).join(' ');
  }

  const unconfirmedDays = isUnconfirmed
    ? listed(send.variables.shifts.map((shift) => formatLocalDate(dayOf(shift.startsAt))))
    : null;

  return {
    send: (shiftDays: ShiftDaysToSend) => send.mutate({ ...shiftDays, mayFollowSavedSend: isUnconfirmed }),
    sendAgain: () => send.variables && send.mutate({ ...send.variables, mayFollowSavedSend: true }),
    reset: send.reset,
    isPending: send.isPending,
    unconfirmedDays,
    failure: failureMessage(),
  };
}
