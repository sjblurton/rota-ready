import { apiErrorCode, formatLocalDate, type DiscardPreview } from '@rota-ready/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { weekHeadingId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDiscardSeenChanges, usePreviewDiscard } from './discard-changes-mutations/discard-changes-mutations';
import { discardLines } from './discard-lines/discard-lines';
import { hasErrorCode } from '@/lib/api/api';

interface AskOptions {
  phoneDates?: string;
  beforeAsking?: () => void;
  focusAfter?: () => HTMLElement | null;
}

interface QuestionOptions {
  phoneDates: AskOptions['phoneDates'];
  focusAfter: AskOptions['focusAfter'];
  isAskedAgain: boolean;
}

function useDiscardQuestion(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const { timeZone } = useRotaWeek(rotaRef);
  const { times } = useShiftTimesFormat(timeZone);
  const focusTargets = useRotaFocusTargets();
  const preview = usePreviewDiscard(rotaRef);
  const discard = useDiscardSeenChanges(rotaRef);
  const askings = useRef(0);

  function askAbout(
    { seen, changes, comingBack }: DiscardPreview,
    { phoneDates, focusAfter, isAskedAgain }: QuestionOptions,
  ) {
    askings.current += 1;
    const question = {
      actionKey: `discard-changes:${rotaRef.departmentId}:${rotaRef.weekStart}:${String(askings.current)}`,
      lines: discardLines({ changes, comingBack }, { t, timeZone, times }),
      focusIfOpenerGone: () => focusAfter?.() ?? focusTargets.find(weekHeadingId) ?? null,
    };
    const notice = { ...question, confirmLabel: t('dialog.close'), kind: 'notice' as const, onOk: () => undefined };
    const isNobodyComingBack = comingBack.length === 0;
    if (isNobodyComingBack && changes.length === 0) {
      askToConfirm({
        ...notice,
        title: t('rota.discard.nothingLeft.title'),
        consequence: t('rota.discard.nothingLeft.consequence'),
      });
      return;
    }
    if (isNobodyComingBack && changes.every(({ keptReason }) => keptReason !== null)) {
      askToConfirm({
        ...notice,
        title: t('rota.discard.nothing.title'),
        consequence: t('rota.discard.nothing.consequence'),
      });
      return;
    }
    askToConfirm({
      ...question,
      ...(phoneDates
        ? { title: t('rota.discard.phoneTitle'), subtitle: phoneDates }
        : { title: t('rota.discard.title', { date: formatLocalDate(rotaRef.weekStart, { withYear: true }) }) }),
      consequence: isAskedAgain ? t('rota.discard.changedSince') : t('rota.discard.consequence'),
      confirmLabel: t('rota.discard.confirm'),
      kind: 'destructive',
      onConfirm: () =>
        discard.mutateAsync(seen).catch(async (error: unknown) => {
          if (!hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
            throw error;
          }
          askAbout(await preview.mutateAsync(), { phoneDates, focusAfter, isAskedAgain: true });
        }),
    });
  }

  return { preview, askAbout };
}

export function useDiscardChanges(rotaRef: RotaRef) {
  const { preview, askAbout } = useDiscardQuestion(rotaRef);

  function ask({ phoneDates, beforeAsking, focusAfter }: AskOptions = {}) {
    if (preview.isPending) {
      return;
    }
    preview.mutate(undefined, {
      onSuccess: (listed) => {
        beforeAsking?.();
        if (listed.changes.length > 0 || listed.comingBack.length > 0) {
          askAbout(listed, { phoneDates, focusAfter, isAskedAgain: false });
        }
      },
    });
  }

  return { ask, isAsking: preview.isPending };
}
