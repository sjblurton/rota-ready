import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useClearDraftedShiftsMutation } from './clear-drafted-shifts-mutation/clear-drafted-shifts-mutation';

interface UseClearDraftedShiftsOptions {
  onCleared: () => void;
  focusWhenButtonGoes: () => void;
}

export function useClearDraftedShifts(
  rotaRef: RotaRef,
  { onCleared, focusWhenButtonGoes }: UseClearDraftedShiftsOptions,
) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const clear = useClearDraftedShiftsMutation(rotaRef, onCleared);
  const draftedIds = rota.shifts.filter(({ drafted }) => drafted).map(({ id }) => id);

  function ask() {
    askToConfirm({
      actionKey: `clear-drafted-shifts:${rotaRef.departmentId}:${rotaRef.weekStart}`,
      title: t('rota.draft.clear.title', { count: draftedIds.length }),
      consequence: t('rota.draft.clear.consequence', { count: rota.shifts.length - draftedIds.length }),
      confirmLabel: t('rota.draft.clear.confirm', { count: draftedIds.length }),
      kind: 'destructive',
      onConfirm: () => clear.mutateAsync(draftedIds),
      focusIfOpenerGone: () => {
        focusWhenButtonGoes();
        return null;
      },
    });
  }

  return {
    ask,
    canClear: draftedIds.length > 0,
    removedText: clear.data && t('rota.draft.clear.removed', { count: clear.data.removedShiftIds.length }),
    forgetRemoved: clear.reset,
  };
}
