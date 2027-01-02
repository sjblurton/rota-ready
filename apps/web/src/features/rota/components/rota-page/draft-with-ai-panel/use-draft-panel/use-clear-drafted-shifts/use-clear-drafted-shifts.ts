import { apiErrorCode } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useTellRotaChanged } from '@/features/rota/components/rota-page/tell-rota-changed/tell-rota-changed';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { hasErrorCode } from '@/lib/api/api';
import { useClearDraftedShiftsMutation } from './clear-drafted-shifts-mutation/clear-drafted-shifts-mutation';

interface UseClearDraftedShiftsOptions {
  beforeClearingShifts: () => (removedCount: number) => boolean;
  focusWhenButtonGoes: () => void;
}

export function useClearDraftedShifts(
  rotaRef: RotaRef,
  { beforeClearingShifts, focusWhenButtonGoes }: UseClearDraftedShiftsOptions,
) {
  const { t } = useTranslation();
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
  const clear = useClearDraftedShiftsMutation(rotaRef);
  const draftedIds = rota.shifts.filter(({ drafted }) => drafted).map(({ id }) => id);
  const tellRotaChanged = useTellRotaChanged(rotaRef, 'remove');

  function focusIfButtonGone() {
    focusWhenButtonGoes();
    return null;
  }

  async function tellIfChanged(error: unknown) {
    if (!hasErrorCode(error, apiErrorCode.shift_out_of_date)) {
      throw error;
    }
    await tellRotaChanged({
      seen: rota.shifts,
      staffWhenSeen: staffMembers,
      focusIfOpenerGone: focusIfButtonGone,
    });
  }

  function ask() {
    const isSameDraftAfterRemoving = beforeClearingShifts();

    async function removeAsked() {
      const cleared = await clear.mutateAsync({ shiftIds: draftedIds, seen: rota.shifts }).catch(tellIfChanged);
      if (cleared && !isSameDraftAfterRemoving(cleared.removedShiftIds.length)) {
        clear.reset();
      }
    }

    askToConfirm({
      actionKey: `clear-drafted-shifts:${rotaRef.departmentId}:${rotaRef.weekStart}`,
      title: t('rota.draft.clear.title', { count: draftedIds.length }),
      consequence: t('rota.draft.clear.consequence', { count: rota.shifts.length - draftedIds.length }),
      confirmLabel: t('rota.draft.clear.confirm', { count: draftedIds.length }),
      kind: 'destructive',
      onConfirm: removeAsked,
      focusIfOpenerGone: focusIfButtonGone,
    });
  }

  return {
    ask,
    canClear: draftedIds.length > 0,
    removedText: clear.data && t('rota.draft.clear.removed', { count: clear.data.removedShiftIds.length }),
    forgetRemoved: clear.reset,
  };
}
