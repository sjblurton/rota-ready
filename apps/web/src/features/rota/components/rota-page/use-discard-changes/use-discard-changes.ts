import { formatLocalDate, type DiscardPreview } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { weekHeadingId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useDiscardSeenChanges, usePreviewDiscard } from './discard-changes-mutations/discard-changes-mutations';
import { discardLines } from './discard-lines/discard-lines';

interface AskOptions {
  beforeAsking?: () => void;
  focusAfter?: () => HTMLElement | null;
}

function useDiscardQuestion(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const { timeZone } = useRotaWeek(rotaRef);
  const { times } = useShiftTimesFormat(timeZone);
  const focusTargets = useRotaFocusTargets();
  const discard = useDiscardSeenChanges(rotaRef);

  return function askAbout({ seen, changes }: DiscardPreview, focusAfter: AskOptions['focusAfter']) {
    const question = {
      actionKey: `discard-changes:${rotaRef.departmentId}:${rotaRef.weekStart}`,
      lines: discardLines(changes, { t, timeZone, times }),
      focusIfOpenerGone: () => focusAfter?.() ?? focusTargets.find(weekHeadingId) ?? null,
    };
    if (changes.every(({ keptReason }) => keptReason !== null)) {
      askToConfirm({
        ...question,
        title: t('rota.discard.nothing.title'),
        consequence: t('rota.discard.nothing.consequence'),
        confirmLabel: t('dialog.close'),
        kind: 'notice',
        onOk: () => undefined,
      });
      return;
    }
    askToConfirm({
      ...question,
      title: t('rota.discard.title', { date: formatLocalDate(rotaRef.weekStart, { withYear: true }) }),
      consequence: t('rota.discard.consequence'),
      confirmLabel: t('rota.discard.confirm'),
      kind: 'destructive',
      onConfirm: () => discard.mutateAsync(seen),
    });
  };
}

export function useDiscardChanges(rotaRef: RotaRef) {
  const preview = usePreviewDiscard(rotaRef);
  const askAbout = useDiscardQuestion(rotaRef);

  function ask({ beforeAsking, focusAfter }: AskOptions = {}) {
    if (preview.isPending) {
      return;
    }
    preview.mutate(undefined, {
      onSuccess: (listed) => {
        beforeAsking?.();
        if (listed.changes.length > 0) {
          askAbout(listed, focusAfter);
        }
      },
    });
  }

  return { ask, isAsking: preview.isPending };
}
