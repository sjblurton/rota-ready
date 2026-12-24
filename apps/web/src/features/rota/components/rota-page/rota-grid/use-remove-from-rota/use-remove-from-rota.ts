import { rotaStatus, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useRemoveRow } from './remove-row-mutation/remove-row-mutation';

export function useRemoveFromRota(
  rotaRef: RotaRef,
  staffMember: StaffMember,
  beforeRemoving?: () => HTMLElement | null,
) {
  const { t } = useTranslation();
  const { status, shifts } = useRotaWeek(rotaRef);
  const { remove, isRemoving } = useRemoveRow(rotaRef, staffMember.id);
  const shiftCount = shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id).length;

  function sayNotRemoved(error: unknown) {
    toastApiError(t, error);
  }

  function removeAtOnce() {
    beforeRemoving?.();
    void remove.mutateAsync().catch(sayNotRemoved);
  }

  function ask() {
    let nextFocus: HTMLElement | null = null;
    askToConfirm({
      actionKey: `remove-from-rota:${rotaRef.weekStart}:${staffMember.id}`,
      title: t('rota.removeRow.title', { name: staffMember.name, count: shiftCount }),
      consequence:
        status === rotaStatus.published
          ? t('rota.removeRow.descriptionPublished', { count: shiftCount })
          : t('rota.removeRow.description', { count: shiftCount }),
      confirmLabel: t('rota.removeRow.confirm'),
      kind: 'destructive',
      onConfirm: () => {
        nextFocus = beforeRemoving?.() ?? null;
        return remove.mutateAsync();
      },
      focusIfOpenerGone: () => nextFocus,
    });
  }

  if (shiftCount === 0) {
    return { onClick: removeAtOnce, isPending: isRemoving, popup: undefined };
  }

  return { onClick: ask, isPending: false, popup: 'dialog' as const };
}
